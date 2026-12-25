/**
 * What the Developer API takes in the requests these integrations fill from a chat, and the cuts that make a text
 * fit. Lengths are Unicode code points, as the service counts them.
 *
 * The numbers are the specification's (`schema/developer/retrieval.tsp`: `DevSearchRequest.query`,
 * `DevContextRequest.task`, `DevAnswerRequest.question` and `history`, `DevAnswerTurn.content`), and
 * `integrations/js/vercel-ai/test/limits.test.ts` reads them from there, so a change to the specification fails a test
 * here. They are kept in this one file (the Python integrations keep the same numbers in `_shared.py`, checked by the
 * same test): a number repeated at a call site is how `mirabaseAnswerModel` came to send twenty turns to an endpoint
 * that takes ten, which failed the seventh question of every chat.
 *
 * A text over its limit is cut to its end, as the SDK's own `wrapOpenAI` does with the task it recalls for: in a long
 * message the question is usually the last thing said. Nothing an end user types can make a request the service
 * refuses for its length.
 *
 * Copied from `integrations/js/_shared/` by `node integrations/scripts/sync-shared.mjs`; edit it there.
 */
export const REQUEST_LIMITS = {
  /** `POST /v2/retrieval/search`: `query`. */
  searchQueryChars: 1000,
  /** `POST /v2/retrieval/context`: `task`. */
  contextTaskChars: 1000,
  /** `POST /v2/retrieval/answer`: `question`. */
  answerQuestionChars: 4000,
  /** `POST /v2/retrieval/answer`: how many turns `history` holds. */
  answerHistoryTurns: 10,
  /** `POST /v2/retrieval/answer`: `content` of one turn of `history`. */
  answerHistoryTurnChars: 4000,
} as const;

const isLowSurrogate = (unit: number) => unit >= 0xdc00 && unit <= 0xdfff;
const isHighSurrogate = (unit: number) => unit >= 0xd800 && unit <= 0xdbff;

/**
 * The last `limit` code points of `text`, or `text` when it has no more. Never half of a surrogate pair (a lone half
 * is not valid in the JSON a request is sent as), and only the end of a long text is looked at.
 */
export function lastCodePoints(text: string, limit: number): string {
  if (text.length <= limit) return text;
  // A code point is at most two UTF-16 units, so the last `limit` code points lie within the last 2 * limit units.
  let tail = text.slice(-2 * limit);
  if (isLowSurrogate(tail.charCodeAt(0)) && isHighSurrogate(text.charCodeAt(text.length - tail.length - 1))) tail = tail.slice(1);
  const points = Array.from(tail);
  return points.length <= limit ? tail : points.slice(points.length - limit).join("");
}

/** The first `limit` code points of `text`, or `text` when it has no more. Never half of a surrogate pair. */
export function firstCodePoints(text: string, limit: number): string {
  if (text.length <= limit) return text;
  let head = text.slice(0, 2 * limit);
  if (isHighSurrogate(head.charCodeAt(head.length - 1)) && isLowSurrogate(text.charCodeAt(head.length))) head = head.slice(0, -1);
  const points = Array.from(head);
  return points.length <= limit ? head : points.slice(0, limit).join("");
}

/**
 * `text` without the white space at its ends, cut to its last `limit` code points when it is longer: what goes into
 * a `query`, a `task` or a `question`.
 */
export function fit(text: string, limit: number): string {
  return lastCodePoints(text.trim(), limit).trim();
}
