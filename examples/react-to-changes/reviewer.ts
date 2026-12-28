import { MirabaseError, type Mirabase } from "@mirabase/sdk/developer";

export const DRAFT_PATH = "/drafts/plan.md";
export const REVIEW_PATH = "/reviews/plan.md";

/** Where the reviewer keeps its place in the feed, so a restart resumes instead of replaying. */
export interface CursorStore {
  load(): Promise<string | undefined>;
  save(cursor: string): Promise<void>;
}

export interface ReviewerOptions {
  readonly store: CursorStore;
  readonly signal?: AbortSignal;
  readonly log?: (message: string) => void;
  /** Stop after answering this many draft versions. Omit to run until the signal aborts. */
  readonly maxReviews?: number;
}

function reviewText(draft: string, versionId: string): string {
  const lines = draft.trimEnd().split("\n");
  const title = lines.find((line) => line.startsWith("# "))?.slice(2) ?? "the plan";
  return [
    `# Review of ${title}`,
    "",
    `Reviewed draft version \`${versionId}\` (${lines.length} lines).`,
    "",
    draft.includes("TODO")
      ? "One thing to fix: the draft still has a TODO in it."
      : "No TODOs left. This version is ready to share.",
    "",
  ].join("\n");
}

/**
 * Answers every new version of the draft in the review file.
 *
 * `excludeActor: "me"` keeps the reviewer's own writes out of its feed, so answering a draft never
 * triggers another answer. The cursor is saved after each review: stop the process, change the draft,
 * start it again, and the change is handled once. A cursor too old to resume (`410 cursor_expired`)
 * resyncs from the tree snapshot and reviews the current draft instead of stopping.
 */
export async function runReviewer(client: Mirabase, options: ReviewerOptions): Promise<number> {
  const log = options.log ?? console.log;
  let cursor = await options.store.load();
  if (cursor === undefined) {
    // Seed and save the position before watching: stopping before the first change must not
    // lose a change made while the reviewer is down.
    cursor = (await client.changes.list({ excludeActor: "me" })).cursor;
    await options.store.save(cursor);
  }
  let reviewed = 0;
  let lastReviewedVersion: string | undefined;

  async function answerDraft(): Promise<boolean> {
    const draft = await client.files.read(DRAFT_PATH);
    if (draft.stat.versionId === lastReviewedVersion) return false;
    // A restart can replay the last change of an unfinished page. The review file names the draft
    // version it answers, so a replay is recognised and not answered twice.
    const existing = await client.files.read(REVIEW_PATH).catch((error: unknown) => {
      if (error instanceof MirabaseError && error.status === 404) return undefined;
      throw error;
    });
    if (existing?.text().includes(`\`${draft.stat.versionId}\``)) {
      lastReviewedVersion = draft.stat.versionId;
      return false;
    }
    await client.files.write(REVIEW_PATH, reviewText(draft.text(), draft.stat.versionId), {
      contentType: "text/markdown",
    });
    lastReviewedVersion = draft.stat.versionId;
    reviewed += 1;
    log(`Reviewed ${DRAFT_PATH} version ${draft.stat.versionId} into ${REVIEW_PATH}.`);
    return true;
  }

  for (;;) {
    const stream = client.changes.watch({
      cursor,
      excludeActor: "me",
      ...(options.signal === undefined ? {} : { signal: options.signal }),
    });
    try {
      for await (const change of stream) {
        // The stream cursor moves when a page ends, so this saves the last finished page.
        if (stream.cursor !== undefined && stream.cursor !== cursor) {
          cursor = stream.cursor;
          await options.store.save(cursor);
        }
        if (change.path !== DRAFT_PATH || change.op === "delete") continue;
        if (await answerDraft()) {
          if (options.maxReviews !== undefined && reviewed >= options.maxReviews) return reviewed;
        }
      }
      return reviewed;
    } catch (error) {
      if (!(error instanceof MirabaseError) || error.status !== 410 || error.code !== "cursor_expired") {
        throw error;
      }
      // The saved cursor fell out of the feed. Read the current files again: the snapshot's cursor
      // continues from exactly the state just read, with no gap and no replay.
      log("Saved cursor expired; resyncing from the current files.");
      const snapshot = await client.tree.snapshot();
      cursor = snapshot.changesCursor;
      await options.store.save(cursor);
      if (snapshot.nodes.some((node) => node.path === DRAFT_PATH)) {
        if (await answerDraft()) {
          if (options.maxReviews !== undefined && reviewed >= options.maxReviews) return reviewed;
        }
      }
    }
  }
}
