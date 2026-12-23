import type { Transaction } from "@mirabase/database"
import type { Engine } from "../engine.js"
import type { ProcessingRunId } from "../processing-contracts.js"
import { commitFencedJob } from "../jobs/fencing.js"
import { purgeEntryClosure } from "../lifecycle/purge.js"
import { PURGE_LOCK_WAIT_MS } from "../lifecycle/purge-relational.js"
import { deleteEntryCueEmbeddings } from "../memory/applicability-cue-embeddings.js"
import type { LineageDb } from "../processing/lineage-types.js"
import { scheduleProjectionRestore } from "../search-projection/refresh.js"
import type { JobRow } from "./job-row.js"
import { suspendDistillationForEntry } from "./stage-distill.js"
import { SUMMARY_META_PREFIX } from "./stage-summarize.js"

/**
 * Deletion gate inside the fenced commit of the processing chain (parse / index / publish / relate / snapshot). When it
 * returns true the caller returns at once: the job is still recorded as done and the commit writes nothing (defense in
 * depth, like `deleted = FALSE` in classify / distill).
 *
 * Without the gate, a commit still in flight after cleanup or purge would reinsert chunks, vectors and text, publish
 * would mark a purged version published again, and relate would let a deleted entry supersede a live one.
 *
 * The test is that derived data has been or is being cleared, not `deleted` alone. After a soft delete and before
 * cleanup runs (`cleanup_pending`) the commit proceeds: undoing the delete then keeps derived data and reruns nothing
 * (`restoreEntryInTransaction`), so a voided commit would leave the version at processing / indexed forever. Data
 * committed this way is removed by cleanup, whose first statement updates this row; the row lock here serializes the
 * two. A purge cannot be undone, so the gate closes as soon as the tombstone exists.
 *
 * The lock is `FOR NO KEY UPDATE`, not `FOR SHARE`: publish (switching the current version) and parse (the terminal
 * state for text with nothing for retrieval) UPDATE this row later in the same transaction, and upgrading a shared lock
 * would deadlock (40P01) with another stage passing the gate at the same time. Taking the lock the UPDATE needs makes
 * later stages queue at the gate; it still excludes cleanup's UPDATE and does not block the `FOR KEY SHARE` that
 * child-table foreign-key checks take.
 *
 * An entry in the trash is locked after its cleanup too, although nothing is written: a restore queues the version again,
 * and its job is dropped while this one still counts as active (`jobs_active_stage_uq`). Without the lock a restore
 * between this check and the end of the job left the version without a job. A purge cannot be restored, so its tombstone
 * is not locked.
 * A version already rewritten to `deleted` by purge, with its entry row gone, is voided the same way.
 */
export async function entryRetiredForProcessing(tx: Transaction, job: JobRow, runId?: ProcessingRunId): Promise<boolean> {
  const locked = await tx.query<{ readonly live: boolean | null }>(
    `SELECT (e.deleted = FALSE OR e.deletion_status = 'cleanup_pending')
            AND NOT EXISTS (SELECT 1 FROM versions v WHERE v.id = $3 AND v.status = 'deleted') AS live
       FROM entries e
      WHERE e.id = $1 AND e.tenant = $2
        AND (e.deleted = FALSE OR e.deletion_mode IS DISTINCT FROM 'purge')
      FOR NO KEY UPDATE OF e`,
    [job.entry_id, job.tenant, job.version_id],
  )
  if (locked.rows[0]?.live === true) return false
  // This processing run (`beginStageRun`) is void: record it as cancelled so no lineage record stays running forever.
  if (runId !== undefined) {
    await tx.query(
      `UPDATE processing_runs
          SET status = 'cancelled', error_code = 'ENTRY_RETIRED', finished_at = now()
        WHERE id = $1 AND status = 'running'`,
      [runId],
    )
  }
  return true
}

/**
 * Returns the ids of entries that become available for retrieval again as a result; the caller must restore their
 * projection intents.
 */
async function deleteDerived(db: LineageDb, entryId: string): Promise<readonly string[]> {
  await db.query(
    "DELETE FROM chunks WHERE entry_id = $1",
    [entryId],
  )
  await db.query(
    "DELETE FROM documents WHERE version_id IN (SELECT id FROM versions WHERE entry_id = $1)",
    [entryId],
  )
  await db.query("DELETE FROM doc_embeddings WHERE entry_id = $1", [entryId])
  await deleteEntryCueEmbeddings(db, entryId)
  // Text derived from the content is derived data too and must not stay on a tombstone: the summary, the text
  // fingerprints of summary and classification, and the classification tags (`relation_reason` is a sentence written by
  // the model). All three can be rebuilt: a restore goes through reprocess → publish, which schedules summary and
  // classification again. The user's own organization (folders, tags, reading progress) is not derived; it is kept for
  // restore and removed by purge. The classified marker is matched by entry suffix across prompt versions, the same
  // test as `lifecycle/purge-relational.ts`.
  await db.query("UPDATE entries SET summary = NULL WHERE id = $1", [entryId])
  await db.query("DELETE FROM event_tags WHERE entry_id = $1", [entryId])
  await db.query(
    `DELETE FROM meta
      WHERE key = $1
         OR (key LIKE 'classified:v%' AND right(key, char_length($2) + 1) = ':' || $2)`,
    [`${SUMMARY_META_PREFIX}${entryId}`, entryId],
  )
  // Entries this one had superseded become recallable again — the newer
  // content that replaced them is gone.
  const restored = await db.query<{ readonly id: string }>(
    "UPDATE entries SET superseded_by = NULL, updated_at = now() WHERE superseded_by = $1 RETURNING id",
    [entryId],
  )
  return restored.rows.map((row) => row.id)
}

/**
 * Cleanup after a soft delete: removes derived data (chunks, text, vectors) and leaves the original untouched.
 * Originals in the object store are treated like local L0 and kept until purge.
 *
 * Do not delete the original here: a restore from trash reruns parse → index → publish from the original
 * (`restoreEntryInTransaction`). Originals are reclaimed by purge (`runPurge` or the tenant lifecycle purge), both of
 * which call `releasePurgedOriginals` through `purgeEntryClosure`.
 */
export async function runCleanup(engine: Engine, job: JobRow): Promise<void> {
  await commitFencedJob(engine.db, job, (tx) => cleanupInTransaction(tx, engine, job))
}

/**
 * The cleanup commit. Under the entry row lock it first checks that the entry is still a tombstone: a restore can
 * remove the tombstone after this cleanup was queued, and cleaning then would empty the text, chunks and index of a
 * live entry. If it is no longer a tombstone nothing is done and the job is recorded as done.
 */
export async function cleanupInTransaction(tx: Transaction, engine: Engine, job: JobRow): Promise<void> {
  const target = await tx.query<{ readonly deleted: boolean }>(
    "SELECT deleted FROM entries WHERE id = $1 AND tenant = $2 FOR UPDATE",
    [job.entry_id, job.tenant],
  )
  if (target.rows[0]?.deleted !== true) return
  await tx.query("UPDATE entries SET deletion_status = 'cleanup_running' WHERE id = $1", [job.entry_id])
  const restored = await deleteDerived(tx, job.entry_id)
  // Memory facts distilled from the text are suspended, not rebuilt: they are marked deleted so no reader uses them, and
  // kept with their ledger row and provenance, so a restore (reprocess → publish of the same version) brings them back
  // by id without a model call. Purge erases them.
  await suspendDistillationForEntry(tx, engine, { tenant: job.tenant, entryId: job.entry_id })
  // Entries it had superseded are available for retrieval again and their projection must return.
  // `scheduleProjectionRemoval` left delete intents in the ledger when it removed them, and reconciliation's expected
  // state looks only at upsert rows, so nothing else would notice they are missing.
  await scheduleProjectionRestore(tx, engine, { tenant: job.tenant, entryIds: restored })
  await tx.query(
    "UPDATE entries SET deletion_status = 'cleanup_completed', updated_at = now() WHERE id = $1",
    [job.entry_id],
  )
}

export async function runPurge(engine: Engine, job: JobRow): Promise<void> {
  // Purges of one tenant are serialized. A background job waits on the lock and, on timeout, returns to the queue
  // without consuming attempts (`PURGE_LOCK_WAIT_MS`). Request paths pass no wait and get a 409 on conflict, except the
  // forget of an account memory, which waits briefly (`COMMITTED_FORGET_PURGE_LOCK_WAIT_MS`).
  await purgeEntryClosure(engine, job.tenant, job.entry_id, { lockWaitMs: PURGE_LOCK_WAIT_MS })
  await commitFencedJob(engine.db, job, () => Promise.resolve())
}
