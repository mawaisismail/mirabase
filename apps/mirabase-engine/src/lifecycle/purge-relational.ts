import type { Transaction } from "@mirabase/database"

import { errorColumnsSql } from "../processing-contracts/error-code.js"
import { eraseFactDerivatives } from "../memory/fact-derivatives.js"
import { acquireAdvisoryXactLock, tryAcquireAdvisoryXactLock } from "../db/advisory-lock.js"
import type { Engine } from "../engine.js"
import { withEngineTenant } from "../engine.js"
import { EngineError } from "../engine-error.js"
import { ContendedRetryError } from "../processing-contracts/contended-retry.js"
import { UNDERSTANDING_KEY_PREFIX } from "../organization/understanding.js"
import { DISTILL_WINDOW_REPLIES_PREFIX, SUMMARY_META_PREFIX } from "../processing-contracts/derived-keys.js"
import { hashParts } from "../processing-contracts/hashing.js"
import { scheduleProjectionRestore } from "../search-projection/refresh.js"
import { guardTenantLifecycleWrite } from "../db/tenant-lifecycle-fence.js"
import { purgeReleaseIdPrefix, type PurgeIdentity } from "./purge-candidates.js"
import { recordReleasedBlobs } from "../branches/store.js"
import { retireAccountMemoryForEntry } from "../memory-store/deletion.js"
import { eraseEntrySuppressions } from "../memory/suppression-scopes.js"
import { deleteEntryInTransaction } from "../entries/entries.js"
import { eraseChangePathsOfEntry, eraseMemoryIdsOfChanges, recordMemoryEvents, recordsMemoryEvents } from "../change-feed/feed.js"
import { eraseFreshTextOfEntry } from "../fresh-text/buffer.js"
import { erasePathsOfEntry } from "../paths/store.js"
import { eraseSnapshotFilesOfEntry } from "../snapshots/store.js"
import { forgetAnswerReplays } from "../requests/idempotency.js"
import { eraseMergeConflictsOfEntry } from "../tree-jobs/store.js"
import { invalidateSpaceExportsOfEntry } from "../tree-jobs/export-store.js"
import { developerApiEnabled } from "../developer-api/config.js"
import { eraseProposalsOfEntry } from "../dreaming/proposals.js"
import { eraseKnowledgeOfEntry } from "./knowledge-erase.js"
import { dropEntryProvenance, dropMemoryProvenance } from "../memory/provenance.js"
import { dropEntryTransitions } from "../memory/transitions.js"
import { deleteEntryCueEmbeddings } from "../memory/applicability-cue-embeddings.js"

type ArtifactRow = {
  readonly id: string
  readonly source_table: string
  readonly source_id: string
  readonly content_hash: string
}

type HashEdgeRow = {
  readonly input_hash: string
  readonly output_hash: string
  readonly relation: string
}

function sourceIds(artifacts: readonly ArtifactRow[], table: string): readonly string[] {
  return artifacts.filter((artifact) => artifact.source_table === table).map((artifact) => artifact.source_id)
}

async function loadClosure(tx: Transaction, entryId: string): Promise<readonly ArtifactRow[]> {
  const result = await tx.query<ArtifactRow>(
    `WITH RECURSIVE closure(id) AS (
       SELECT id FROM artifacts WHERE entry_id = $1
       UNION
       SELECT edge.output_artifact_id
         FROM artifact_derivations edge
         JOIN closure prior ON prior.id = edge.input_artifact_id
     )
     SELECT artifact.id, artifact.source_table, artifact.source_id, artifact.content_hash
       FROM artifacts artifact
       JOIN closure ON closure.id = artifact.id
      ORDER BY artifact.id`,
    [entryId],
  )
  return result.rows
}

async function recordHashLineage(
  tx: Transaction,
  purge: PurgeIdentity,
  artifacts: readonly ArtifactRow[],
): Promise<void> {
  const ids = artifacts.map((artifact) => artifact.id)
  const edges = ids.length === 0
    ? { rows: [] as HashEdgeRow[] }
    : await tx.query<HashEdgeRow>(
      `SELECT DISTINCT input.content_hash AS input_hash,
                       output.content_hash AS output_hash,
                       edge.relation
         FROM artifact_derivations edge
         JOIN artifacts input ON input.id = edge.input_artifact_id
         JOIN artifacts output ON output.id = edge.output_artifact_id
        WHERE edge.input_artifact_id = ANY($1::text[])`,
      [ids],
    )
  for (const edge of edges.rows) {
    await tx.query(
      `INSERT INTO purged_derivation_hashes (
         purge_id, input_hash, output_hash, relation
       ) VALUES ($1, $2, $3, $4)
       ON CONFLICT DO NOTHING`,
      [purge.id, edge.input_hash, edge.output_hash, edge.relation],
    )
  }
  for (const artifact of artifacts) {
    await tx.query(
      `INSERT INTO artifact_invalidations (id, artifact_id, reason_code)
       VALUES ($1, $2, 'entry_purged')
       ON CONFLICT (id) DO NOTHING`,
      [`inv_${hashParts([purge.id, artifact.id]).slice(0, 32)}`, artifact.id],
    )
  }
}

type DeleteEntryOptions = { readonly developerApi: boolean }

/**
 * Splits the facts that cite the purged entry. A fact is erased when this entry is all it rests on. It is kept, minus
 * this entry, when another entry that is not itself purged supports it with a quote of its own: a purge removes one
 * source, and a memory disappears only when no source is left (a soft delete of one source never destroyed such a
 * fact either). A fact derived from the entry through lineage is always erased, as is a source without a quote: only a
 * quote shows that the other entry states the fact independently. Both branches are limited to the purge's tenant (the
 * lineage ids are only ever this tenant's; before x1 that branch relied on row-level security alone).
 */
/**
 * Memory events (`change-feed/feed.ts`): the memories erased with the entry are forgotten, and their ids leave the
 * events already written (a distilled memory's id can hold a slug of its statement). The kinds are read before the rows
 * go, only when memory events are on.
 */
async function forgetErasedMemories(tx: Transaction, tenant: string, factIds: readonly string[]): Promise<void> {
  if (factIds.length === 0) return
  if (recordsMemoryEvents(tx)) {
    const kinds = (await tx.query<{ readonly id: string; readonly kind: string }>(
      "SELECT id, kind FROM facts WHERE tenant = $1 AND id = ANY($2::text[])", [tenant, [...factIds]],
    )).rows
    recordMemoryEvents(tx, factIds, "memory_forgotten", new Map(kinds.map((row) => [row.id, row.kind])), { erased: true })
  }
  await eraseMemoryIdsOfChanges(tx, tenant, factIds)
}

async function factsOfPurgedEntry(
  tx: Transaction,
  purge: PurgeIdentity,
  lineageFactIds: readonly string[],
): Promise<{ readonly erased: readonly string[]; readonly kept: readonly string[] }> {
  const rows = await tx.query<{ readonly id: string; readonly shared: boolean }>(
    `SELECT f.id,
            (NOT (f.id = ANY($2::text[])) AND EXISTS (
              SELECT 1
                FROM jsonb_array_elements(
                  CASE WHEN jsonb_typeof(f.sources) = 'array' THEN f.sources ELSE '[]'::jsonb END
                ) other
                JOIN entries holder
                  ON holder.tenant = f.tenant AND holder.id = COALESCE(other->>'rawEventId', other->>'entry_id')
               WHERE jsonb_typeof(other) = 'object' AND holder.id <> $3
                 AND btrim(COALESCE(other->>'quote', '')) <> ''
                 AND NOT (holder.deleted AND holder.deletion_mode IS NOT DISTINCT FROM 'purge')
            )) AS shared
       FROM facts f
      WHERE f.tenant = $1
        AND (
          f.id = ANY($2::text[])
          OR EXISTS (
            SELECT 1
              FROM jsonb_array_elements(
                CASE WHEN jsonb_typeof(f.sources) = 'array' THEN f.sources ELSE '[]'::jsonb END
              ) source
             WHERE source->>'rawEventId' = $3 OR source->>'entry_id' = $3
          )
        )
      ORDER BY f.id
        FOR UPDATE OF f`,
    [purge.tenant, [...lineageFactIds], purge.entryId],
  )
  return {
    erased: rows.rows.filter((row) => !row.shared).map((row) => row.id),
    kept: rows.rows.filter((row) => row.shared).map((row) => row.id),
  }
}

async function deleteEntryScopedRows(
  tx: Transaction,
  purge: PurgeIdentity,
  artifacts: readonly ArtifactRow[],
  options: DeleteEntryOptions,
): Promise<void> {
  const artifactIds = artifacts.map((artifact) => artifact.id)
  const factIds = sourceIds(artifacts, "facts")
  const traceIds = sourceIds(artifacts, "recall_traces")
  const highlightIds = sourceIds(artifacts, "highlights")
  const chunkIds = sourceIds(artifacts, "chunks")
  const embeddingIds = sourceIds(artifacts, "embeddings")
  const documentIds = sourceIds(artifacts, "documents")
  const captureIds = sourceIds(artifacts, "captures")

  await tx.query(
    `DELETE FROM processing_cache
      WHERE entry_id = $1 OR artifact_id = ANY($2::text[])`,
    [purge.entryId, artifactIds],
  )
  await tx.query(
    "DELETE FROM processing_dependencies WHERE artifact_id = ANY($1::text[])",
    [artifactIds],
  )
  const facts = await factsOfPurgedEntry(tx, purge, factIds)
  // The change feed exists on the open API line only; the App line's purge sends the statements it always did.
  if (options.developerApi) await forgetErasedMemories(tx, purge.tenant, facts.erased)
  // Task states everywhere; on the open API line also links, dreaming marks, served counters, dormancy vetoes and the
  // digests on dreaming actions (the App line never writes those tables, so its purge sends the statement it always did).
  if (options.developerApi) await eraseFactDerivatives(tx, purge.tenant, facts.erased)
  else await tx.query("DELETE FROM task_states WHERE tenant = $1 AND fact_id = ANY($2::text[])", [purge.tenant, facts.erased])
  // Observations hold verbatim quotes. `entries` rows are rewritten into tombstones, not deleted, so the foreign-key
  // cascade never fires and the delete must be explicit. Claims cascade from the facts deleted below, and
  // claim_evidence cascades from either side.
  await tx.query("DELETE FROM observations WHERE tenant = $1 AND entry_id = $2", [
    purge.tenant,
    purge.entryId,
  ])
  // The content of a reflect candidate is derived from claim statements. If the row stayed, the derived text would
  // outlive its evidence. Candidates can be rebuilt from surviving claims.
  await tx.query(
    `DELETE FROM reflect_candidates
      WHERE tenant = $1
        AND EXISTS (
          SELECT 1
            FROM jsonb_array_elements(
              CASE WHEN jsonb_typeof(citations) = 'array' THEN citations ELSE '[]'::jsonb END
            ) citation
           WHERE citation->>'rawEventId' = $2
        )`,
    [purge.tenant, purge.entryId],
  )
  // An entity name is personal content. Once its mentions are gone with the observations, an entity with no mentions is
  // just a name and is deleted; assertions cascade from the entity. Entities still mentioned by other entries are kept.
  await tx.query(
    `DELETE FROM canonical_entities ce
      WHERE ce.tenant = $1
        AND NOT EXISTS (
          SELECT 1 FROM entity_mentions mention
           WHERE mention.tenant = $1 AND mention.entity_id = ce.id
        )`,
    [purge.tenant],
  )
  await tx.query("DELETE FROM facts WHERE id = ANY($1::text[])", [facts.erased])
  // A fact that other entries also support stays, without this entry: its quotes from the purged text are removed from
  // the source cache (observations and evidence of this entry were deleted above), and so are its provenance rows.
  await tx.query(
    `UPDATE facts
        SET sources = COALESCE((
              SELECT jsonb_agg(source.item ORDER BY source.position)
                FROM jsonb_array_elements(facts.sources) WITH ORDINALITY AS source (item, position)
               WHERE NOT (jsonb_typeof(source.item) = 'object'
                 AND COALESCE(source.item->>'rawEventId', source.item->>'entry_id', '') = $3)
            ), '[]'::jsonb)
      WHERE tenant = $1 AND id = ANY($2::text[])`,
    [purge.tenant, facts.kept, purge.entryId],
  )
  await dropMemoryProvenance(tx, purge.tenant, facts.erased)
  await dropEntryProvenance(tx, purge.tenant, purge.entryId)
  // Earlier wordings of the facts this entry distilled (`memory/transitions.ts`); only the developer API line writes them.
  if (options.developerApi) await dropEntryTransitions(tx, purge.tenant, purge.entryId)
  // Typed knowledge of the entry (core migration `knowledge-ontology`). Deleting the entry's local entities cascades to
  // their names, keys, mentions, the owner's identity assertions that name them, the claims about them and their
  // evidence; claims and mappings are deleted by entry as well, so nothing keyed by the purged entry survives a missing
  // cascade. Per-Space token counters are not keyed by an entry and stay. Not gated on the developer API: rows written
  // while it was on must still go when a purge runs after it was turned off (one statement on the App line, no rows).
  await tx.query(
    `WITH tasks AS (DELETE FROM ontology_tasks WHERE tenant = $1 AND entry_id = $2),
          mappings AS (DELETE FROM knowledge_table_mappings WHERE tenant = $1 AND entry_id = $2),
          evidence AS (DELETE FROM knowledge_claim_evidence WHERE tenant = $1 AND entry_id = $2),
          claims AS (DELETE FROM knowledge_claims WHERE tenant = $1 AND entry_id = $2)
     DELETE FROM knowledge_entities WHERE tenant = $1 AND entry_id = $2`,
    [purge.tenant, purge.entryId],
  )
  await tx.query(
    `DELETE FROM recall_traces
      WHERE id = ANY($2::text[])
         OR (
           tenant = $1
           AND EXISTS (
             SELECT 1
               FROM jsonb_array_elements(
                 CASE WHEN jsonb_typeof(citations) = 'array' THEN citations ELSE '[]'::jsonb END
               ) citation
           WHERE citation->>'entry_id' = $3 OR citation->>'rawEventId' = $3
           )
         )
         OR (tenant = $1 AND (
           jsonb_path_exists(COALESCE(retrieval::jsonb, '{}'::jsonb),
             '$.evidence_ledger.qualifying[*] ? (@.entryId == $entry)', jsonb_build_object('entry', $3::text))
           OR jsonb_path_exists(COALESCE(retrieval::jsonb, '{}'::jsonb),
             '$.evidence_ledger.excluded[*] ? (@.entryId == $entry)', jsonb_build_object('entry', $3::text))
         ))`,
    [purge.tenant, traceIds, purge.entryId],
  )
  await tx.query(
    "DELETE FROM highlights WHERE (tenant = $1 AND entry_id = $2) OR id = ANY($3::text[])",
    [purge.tenant, purge.entryId, highlightIds],
  )
  await tx.query(
    "DELETE FROM event_tags WHERE tenant = $1 AND (entry_id = $2 OR entry_id = ANY($3::text[]))",
    [purge.tenant, purge.entryId, sourceIds(artifacts, "event_tags")],
  )
  await tx.query("DELETE FROM embeddings WHERE chunk_id = ANY($1::text[])", [embeddingIds])
  // Vectors held for the index stage (`version_embedding_handoff`, migration 0126). Purge keeps the `versions` rows
  // (status `deleted`), so the table's cascade never fires. Deleted unconditionally and by version only, without
  // reading rows first, so it does not contend with the index stage for row lock order on this table.
  await tx.query(
    "DELETE FROM version_embedding_handoff WHERE version_id IN (SELECT id FROM versions WHERE entry_id = $1)",
    [purge.entryId],
  )
  await tx.query(
    "DELETE FROM chunks WHERE entry_id = $1 OR id = ANY($2::text[])",
    [purge.entryId, chunkIds],
  )
  await tx.query("DELETE FROM doc_embeddings WHERE entry_id = $1", [purge.entryId])
  // Purge keeps the version rows, so the cascade of `memory_cue_embeddings` does not fire either.
  await deleteEntryCueEmbeddings(tx, purge.entryId)
  await tx.query(
    `DELETE FROM documents
      WHERE version_id IN (SELECT id FROM versions WHERE entry_id = $1)
         OR id = ANY($2::text[])`,
    [purge.entryId, documentIds],
  )
  const captures = await tx.query<{ readonly object_ref: string | null }>(
    `DELETE FROM captures
      WHERE version_id IN (SELECT id FROM versions WHERE entry_id = $1)
         OR id = ANY($2::text[])
      RETURNING object_ref`,
    [purge.entryId, captureIds],
  )
  // Nothing else names these objects once the captures are gone, so they are recorded in the same transaction. The
  // purge deletes them after the commit (`releasePurgedOriginals`).
  const objectRefs = new Set(captures.rows.flatMap((row) => row.object_ref === null ? [] : [row.object_ref]))
  await recordReleasedBlobs(
    tx, purge.tenant, [...objectRefs].map((objectRef) => ({ l0_path: null, object_ref: objectRef })), purgeReleaseIdPrefix(purge),
  )
  await deleteEntryScopedSideTables(tx, purge, options)
}

/**
 * A `/v2` `files/batch` receipt covers several files; turning the whole receipt into 410 would lose the receipts of the
 * other files, so only the matching items are replaced. `path` is user text and is replaced by the root: the field
 * cannot be empty (`DevPath`), and on replay the caller matches items by index. Failed items have no entry to match,
 * except a 412 carrying `current_version_id`; the others stay until the ledger expires.
 */
async function eraseBatchReceipts(tx: Transaction, purge: PurgeIdentity): Promise<void> {
  const hit = `(item -> 'write' -> 'entry' ->> 'id' = $2
    OR item -> 'deletion' ->> 'entry_id' = $2
    OR item -> 'error' ->> 'current_version_id' IN (SELECT id FROM versions WHERE entry_id = $2))`
  await tx.query(
    `WITH rewritten AS (
       SELECT ledger.principal_id, ledger.idempotency_key,
              jsonb_agg(CASE WHEN ${hit} THEN $3::jsonb ELSE item END ORDER BY position) AS data
         FROM cloud_idempotency_ledger AS ledger
        CROSS JOIN LATERAL jsonb_array_elements(ledger.response_body -> 'data') WITH ORDINALITY AS items (item, position)
        WHERE ledger.tenant = $1 AND jsonb_typeof(ledger.response_body -> 'data') = 'array'
        GROUP BY ledger.principal_id, ledger.idempotency_key
       HAVING bool_or(${hit})
     )
     UPDATE cloud_idempotency_ledger AS ledger
        SET response_body = jsonb_set(ledger.response_body, '{data}', rewritten.data)
       FROM rewritten
      WHERE ledger.tenant = $1
        AND ledger.principal_id = rewritten.principal_id
        AND ledger.idempotency_key = rewritten.idempotency_key`,
    [purge.tenant, purge.entryId, JSON.stringify({
      path: "/",
      status: 410,
      error: { code: "gone", status: 410, message: "The command's entry was purged", request_id: purge.id, retryable: false },
    })],
  )
}

/**
 * Side tables outside the provenance graph that still hold entry content or identity.
 *
 * The artifact closure above covers only what the pipeline registered. User-facing and operational tables have no
 * artifacts: `structured_rows` cell values and `import_items` payloads are user content, `import_identities`,
 * `entry_folders`, `entry_user_tags` and `reading_states` are entry identity, `tier_review*` is its review trail,
 * `search_projection_outbox` is its desired state in the vector index, and `jobs.error` may contain a file name. A
 * purge removes all of them.
 *
 * Foreign keys fix the order: reprocess_jobs before reprocess_requests, tier_review_events before tier_reviews.
 */
async function deleteEntryScopedSideTables(tx: Transaction, purge: PurgeIdentity, options: DeleteEntryOptions): Promise<void> {
  // Completion receipts can contain proposal title/description (and older version bodies). Resolve their identity
  // before deleting proposals; erase in the same fenced purge transaction. Retain key/fingerprint/expiry so a retry
  // cannot turn a purged command into a fresh write.
  //
  // `id` matches `/v2` restore and revert receipts, which hold the whole entry with title and path. `/v1` has no
  // receipt whose top-level `id` equals the entry id.
  await tx.query(
    `UPDATE cloud_idempotency_ledger ledger
        SET response_status = 410,
            response_body = jsonb_build_object('entry_id', $2::text, 'status', 'gone')
      WHERE tenant = $1 AND (
        response_body->>'entry_id' = $2
        OR response_body->>'id' = $2
        OR EXISTS (SELECT 1 FROM versions v WHERE v.entry_id = $2 AND v.id IN (
          ledger.response_body->>'version_id', ledger.response_body->>'base_version_id',
          ledger.response_body->>'proposed_version_id', ledger.response_body->>'accepted_version_id'))
        OR EXISTS (SELECT 1 FROM change_proposals p WHERE p.tenant = $1 AND p.entry_id = $2
          AND p.id = ledger.response_body->>'proposal_id')
      )`,
    [purge.tenant, purge.entryId],
  )
  // This statement scans the tenant's whole idempotency ledger, and only `/v2` `files/batch` writes receipts of this
  // shape, so it runs only for the developer API.
  if (options.developerApi) await eraseBatchReceipts(tx, purge)
  // Entry and version rows remain as tombstones, so no foreign-key cascade removes the user text in proposals.
  await tx.query("DELETE FROM change_proposals WHERE tenant = $1 AND entry_id = $2", [purge.tenant, purge.entryId])
  // `reprocess_jobs` references both requests and jobs, so it is deleted first.
  await tx.query(
    `DELETE FROM reprocess_jobs
      WHERE reprocess_id IN (
        SELECT id FROM reprocess_requests WHERE tenant = $1 AND entry_id = $2
      )
         OR job_id IN (SELECT id FROM jobs WHERE entry_id = $2)`,
    [purge.tenant, purge.entryId],
  )
  await tx.query("DELETE FROM reprocess_requests WHERE tenant = $1 AND entry_id = $2", [
    purge.tenant,
    purge.entryId,
  ])
  // `jobs` and `job_runs` are scrubbed, not deleted. `job_runs` has an immutability trigger on UPDATE and DELETE
  // (`protect_job_run`, migration 0003) that raises 55000, and its foreign key pins `jobs`. The running job is this
  // purge itself; deleting it would leave `commitFencedJob` without a lease.
  //
  // The remaining columns are entry identity, which the tombstone keeps anyway. Only `jobs.error` can hold content: a
  // parse failure writes the file name into the message (adapters/parsers.ts). `job_runs.error_code` is a fixed
  // vocabulary.
  await tx.query(`UPDATE jobs SET error = NULL${errorColumnsSql("NULL", "jobs")}, updated_at = now() WHERE entry_id = $1 AND error IS NOT NULL`, [
    purge.entryId,
  ])
  await tx.query(
    `DELETE FROM tier_review_events
      WHERE tenant = $1 AND (source_entry_id = $2 OR target_entry_id = $2)`,
    [purge.tenant, purge.entryId],
  )
  await tx.query(
    `DELETE FROM tier_reviews
      WHERE tenant = $1 AND (source_entry_id = $2 OR target_entry_id = $2)`,
    [purge.tenant, purge.entryId],
  )
  // Upload ledger: title, file name, correction reason and target path are user text, and the checksum is a content
  // fingerprint of the original (as with `entries.input_hash`). The row stays and only these five columns are cleared:
  // the id, the idempotency key and the receipt columns (entry_id, version_id, job_id) are needed so a replay returns
  // the same receipt instead of a new upload, and object_ref is needed for orphan reclaim. The columns are NOT NULL,
  // and correction_reason must also be non-null when operation='correct', so they become empty strings. target_path is
  // nullable, so a `/v2` complete replay returns 404.
  await tx.query(
    `UPDATE upload_ledger
        SET title = '',
            file_name = '',
            checksum_sha256 = '',
            correction_reason = CASE WHEN correction_reason IS NULL THEN NULL ELSE '' END,
            target_path = NULL,
            updated_at = now()
      WHERE tenant = $1 AND (entry_id = $2 OR target_entry_id = $2)`,
    [purge.tenant, purge.entryId],
  )
  await tx.query("DELETE FROM import_items WHERE tenant = $1 AND entry_id = $2", [purge.tenant, purge.entryId])
  await tx.query("DELETE FROM import_identities WHERE tenant = $1 AND entry_id = $2", [
    purge.tenant,
    purge.entryId,
  ])
  await tx.query("DELETE FROM entry_folders WHERE tenant = $1 AND entry_id = $2", [purge.tenant, purge.entryId])
  await tx.query("DELETE FROM entry_user_tags WHERE tenant = $1 AND entry_id = $2", [
    purge.tenant,
    purge.entryId,
  ])
  await tx.query("DELETE FROM structured_rows WHERE tenant = $1 AND entry_id = $2", [
    purge.tenant,
    purge.entryId,
  ])
  await tx.query("DELETE FROM reading_states WHERE tenant = $1 AND entry_id = $2", [
    purge.tenant,
    purge.entryId,
  ])
  // The projection outbox holds the desired state of the vector index. After a purge that state is empty, and a
  // remaining delete intent would still keep the entry id in the database. Removing it does not skip the index cleanup:
  // the delete intent is enqueued before cleanup and purge (entries.ts), so the index normally receives the delete
  // first. If that order is lost, the leftover point is an orphan that `reconcileSearchProjection` removes.
  await tx.query("DELETE FROM search_projection_outbox WHERE tenant = $1 AND entry_id = $2", [
    purge.tenant,
    purge.entryId,
  ])
  // Episode narratives from conversation distillation (migration 0020) are private summaries. `entry_id` has no foreign
  // key and the entry row is not deleted, so the delete must be explicit.
  await tx.query("DELETE FROM episodes WHERE tenant = $1 AND entry_id = $2", [purge.tenant, purge.entryId])
  // Ledger rows of post-publish distillation (migration 0068). The distilled facts were deleted above by source; these
  // rows hold only entry identity and a fingerprint.
  await tx.query("DELETE FROM entry_distillations WHERE tenant = $1 AND entry_id = $2", [
    purge.tenant,
    purge.entryId,
  ])
  // Suppression fingerprints that follow this entry (migration 0094). Those of the Space stay; see
  // `memory/suppression-scopes.ts`.
  await eraseEntrySuppressions(tx, purge.tenant, purge.entryId)
  // Progress markers set by the organizing layer (`classified:v<N>:<entryId>`, `understood:<entryId>`). The classified
  // prefix carries the prompt version and markers of older versions must go too, so the match is by suffix. Do not use
  // LIKE wildcards: entry ids contain underscores. The summary fingerprint (`summarize:fp:<entryId>`) is a hash of the
  // text, like `input_hash`. Model replies kept per window (`distill:windows:<entryId>`) are text derived from the
  // content.
  await tx.query(
    `DELETE FROM meta
      WHERE key = $1 || $2
         OR key = $3 || $2
         OR key = $4 || $2
         OR (key LIKE 'classified:v%' AND right(key, char_length($2) + 1) = ':' || $2)`,
    [UNDERSTANDING_KEY_PREFIX, purge.entryId, SUMMARY_META_PREFIX, DISTILL_WINDOW_REPLIES_PREFIX],
  )
}

/** Returns the ids of entries that become retrievable again; the caller must restore their projection intents. */
async function scrubTombstone(
  tx: Transaction,
  purge: PurgeIdentity,
  artifacts: readonly ArtifactRow[],
): Promise<readonly string[]> {
  const artifactIds = artifacts.map((artifact) => artifact.id)
  await tx.query(
    `UPDATE artifacts
        SET source_table = 'purged_hashes',
            source_id = content_hash || ':' || id,
            media_type = NULL,
            model_id = NULL
      WHERE id = ANY($1::text[])`,
    [artifactIds],
  )
  await tx.query(
    `UPDATE versions
        SET status = 'deleted', error = NULL${errorColumnsSql("NULL", "versions")}, capture_id = NULL, message = NULL, message_by = NULL,
            content_sha256 = NULL, original_sha256 = NULL, updated_at = now()
      WHERE entry_id = $1`,
    [purge.entryId],
  )
  // `input_hash` must be rewritten as well. It is the sha256 of the text, and keeping it would let anyone with a
  // candidate text prove that it was once stored. The column is NOT NULL, so it is replaced with a stable value derived
  // only from the purge identity. `summary` describes the text and must not stay on the tombstone either.
  await tx.query(
    `UPDATE entries
        SET source_id = NULL,
            source_type = 'purged',
            external_id = NULL,
            canonical_url = NULL,
            occurred_at = NULL,
            summary = NULL,
            current_version_id = NULL,
            latest_version_id = NULL,
            superseded_by = NULL,
            idempotency_key = NULL,
            input_hash = $2,
            deletion_status = 'cleanup_running',
            updated_at = now()
      WHERE id = $1`,
    [purge.entryId, hashParts(["purged-entry", purge.id, purge.entryId])],
  )
  const restored = await tx.query<{ readonly id: string }>(
    "UPDATE entries SET superseded_by = NULL, updated_at = now() WHERE superseded_by = $1 RETURNING id",
    [purge.entryId],
  )
  return restored.rows.map((row) => row.id)
}

/**
 * Limit for a background job waiting on the per-tenant purge lock. Past it the job is handed back to the queue
 * (`ContendedRetryError`, no attempt used). Only the worker's purge stage passes it (`ingest/stage-deletion.ts`);
 * request paths do not wait, see `PurgeLockOptions.lockWaitMs`.
 */
export const PURGE_LOCK_WAIT_MS = 15_000

/**
 * Limit for the one request that waits on the per-tenant purge lock: forgetting an account memory
 * (`memory-store/deletion.ts`). By then the forget is committed and has queued a background purge of the same entry,
 * which often holds the lock for a moment; failing at once told the caller that a forget which had taken effect failed.
 * The request holds no locks while it waits, so waiting cannot form a cycle. Past the limit it is still a retryable 409.
 */
export const COMMITTED_FORGET_PURGE_LOCK_WAIT_MS = 5_000

export type PurgeLockOptions = {
  /**
   * How long to wait for the per-tenant purge lock. Absent or 0: no wait, contention is 409 `operation_in_progress` at
   * once; synchronous request paths use this. Greater than 0: wait up to this limit, then throw `ContendedRetryError`
   * (a retryable 409 in a request); background jobs, and the forget of an account memory after it is committed
   * (`COMMITTED_FORGET_PURGE_LOCK_WAIT_MS`).
   */
  readonly lockWaitMs?: number
}

async function tryPurgeLock(tx: Transaction, parts: readonly string[]): Promise<void> {
  if (!await tryAcquireAdvisoryXactLock(tx, parts)) {
    throw new EngineError(
      "operation_in_progress",
      409,
      "tenant lifecycle purge is already in progress",
      undefined,
      true,
    )
  }
}

/**
 * Waits for the per-tenant purge lock for at most `waitMs`, using PostgreSQL `lock_timeout` for this one statement and
 * restoring it afterwards. On timeout throws `ContendedRetryError`: a retryable 409 `operation_in_progress` in a
 * request, and for a background job a reclaim after one to four seconds with jitter, without using an attempt.
 */
async function waitForPurgeLock(tx: Transaction, parts: readonly string[], waitMs: number): Promise<void> {
  const previous = (await tx.query<{ readonly value: string }>("SELECT current_setting('lock_timeout') AS value")).rows[0]?.value ?? "0"
  await tx.query("SELECT set_config('lock_timeout', $1, true)", [`${String(Math.max(1, Math.round(waitMs)))}ms`])
  try {
    await acquireAdvisoryXactLock(tx, parts)
  } catch (error) {
    if (pgErrorCode(error) === LOCK_NOT_AVAILABLE) {
      throw new ContendedRetryError("tenant lifecycle purge is already in progress", 1 + Math.random() * 3)
    }
    throw error
  }
  await tx.query("SELECT set_config('lock_timeout', $1, true)", [previous])
}

/** SQLSTATE PostgreSQL raises when `lock_timeout` expires. */
const LOCK_NOT_AVAILABLE = "55P03"

function pgErrorCode(error: unknown): string | undefined {
  const code = typeof error === "object" && error !== null && "code" in error ? (error as { readonly code?: unknown }).code : undefined
  return typeof code === "string" ? code : undefined
}

export async function completeRelationalPurge(
  engine: Engine,
  purge: PurgeIdentity,
  options: { readonly tenantLifecycleFenceHeld?: boolean } & PurgeLockOptions = {},
): Promise<void> {
  const scopedEngine = withEngineTenant(engine, purge.tenant)
  await engine.db.transaction(async (tx) => {
    // Purges of one tenant run serially, for two reasons.
    //
    // 1. Reclaiming entities with no mentions (the `canonical_entities` delete in `deleteEntryScopedRows`) is a
    //    tenant-wide decision, and concurrent transactions do not see each other's deletes. Two purges of entries that
    //    mention the same name would each conclude that other evidence remains and both keep it.
    // 2. The final part locks the purged `entries` row and then every row whose `superseded_by` points at it. That
    //    order depends on the purged entry, so two mutually superseding entries form a cycle.
    //
    // A fixed lock order over the tables would not help: the deadlock comes from row order, and a tenant-wide predicate
    // has none. Purges of different tenants still run in parallel.
    //
    // A background job that cannot take the lock waits, up to a limit (`waitForPurgeLock`), instead of failing. Waiting
    // cannot form a cycle: the waiter holds only the shared lifecycle write fence, which the lock holder also holds,
    // and no row lock yet. Request paths pass no `lockWaitMs` and return 409 at once, except the forget of an account
    // memory, which is already committed and holds nothing (`PurgeLockOptions`).
    if (!options.tenantLifecycleFenceHeld) {
      await guardTenantLifecycleWrite(tx, purge.tenant)
      // The rows and zero-residue proof belong to this relation namespace.
      // Independent installations in one PostgreSQL database may reuse tenant IDs.
      const schema = (await tx.query<{ readonly name: string }>("SELECT current_schema() AS name")).rows[0]?.name
      if (schema === undefined) throw new Error("Purge relation namespace is unavailable")
      const lockParts = ["lifecycle-purge", schema, purge.tenant]
      const waitMs = options.lockWaitMs ?? 0
      if (waitMs > 0) await waitForPurgeLock(tx, lockParts, waitMs)
      else await tryPurgeLock(tx, lockParts)
    }
    // The phase is checked inside the transaction under FOR UPDATE, so a concurrent second call sees
    // 'relational_completed' and returns instead of repeating the deletes.
    const state = await tx.query<{ readonly phase: string }>(
      "SELECT phase FROM lifecycle_purges WHERE id = $1 FOR UPDATE",
      [purge.id],
    )
    if (state.rows[0]?.phase !== "prepared") return
    // Also closes memories derived from sources tombstoned before this version's hook.
    const memoryEntries = await retireAccountMemoryForEntry(tx, scopedEngine, purge.entryId)
    for (const entryId of memoryEntries) {
      if (entryId !== purge.entryId) await deleteEntryInTransaction(tx, scopedEngine, {
        entryId, mode: "purge",
        ...(options.tenantLifecycleFenceHeld ? { tenantProjectionAlreadyCleared: true } : {}),
      })
    }
    const artifacts = await loadClosure(tx, purge.entryId)
    await recordHashLineage(tx, purge, artifacts)
    await deleteEntryScopedRows(tx, purge, artifacts, { developerApi: developerApiEnabled(engine.env) })
    const restored = await scrubTombstone(tx, purge, artifacts)
    // Runs after `scrubTombstone`: by then the trigger on the `entries` update holds the Space row `FOR UPDATE`. `/v2`
    // writes take the Space before touching nodes, so deleting nodes first and then waiting for the Space would form a
    // cycle.
    await erasePathsOfEntry(tx, purge.tenant, purge.entryId)
    // Snapshot rows hold this entry's path (user text) and version and are erased in the same transaction as the nodes.
    // Lock order: Space, then snapshot rows, as when a snapshot is created.
    await eraseSnapshotFilesOfEntry(tx, purge.tenant, purge.entryId)
    // `result.conflicts` of a failed merge job also holds this entry's path and is kept 7 days, so it is erased now.
    // Also after the Space lock.
    await eraseMergeConflictsOfEntry(tx, purge.tenant, purge.entryId)
    // Export archives of this Space may contain its bytes: exports with an artifact or still running are invalidated.
    // Lock order: Space, then job rows.
    await invalidateSpaceExportsOfEntry(tx, purge.tenant, purge.entryId)
    // Dreaming proposals hold statements and verbatim quotes of this entry. The request transaction already erased
    // them; this covers entry points that skipped that step and is otherwise a no-op. Developer API only.
    if (developerApiEnabled(engine.env)) {
      await eraseProposalsOfEntry(tx, purge.tenant, purge.entryId)
      await eraseKnowledgeOfEntry(tx, purge.tenant, purge.entryId)
      await forgetAnswerReplays(tx, purge.tenant)
    }
    await eraseFreshTextOfEntry(tx, purge.tenant, purge.entryId)
    await eraseChangePathsOfEntry(tx, purge.tenant, purge.entryId)
    // Entries it superseded are retrievable again and need their projection back, as in the cleanup of stage-deletion.
    // The intents share this transaction with the rewrite.
    if (!options.tenantLifecycleFenceHeld) {
      await scheduleProjectionRestore(tx, scopedEngine, { tenant: purge.tenant, entryIds: restored })
    }
    await tx.query(
      `UPDATE lifecycle_purges
          SET phase = 'relational_completed', updated_at = now()
        WHERE id = $1 AND phase = 'prepared'`,
      [purge.id],
    )
  })
}
