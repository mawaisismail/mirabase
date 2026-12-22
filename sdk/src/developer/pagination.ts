import { MirabaseError } from "./errors.js";

export interface Page<T> {
  readonly data: readonly T[];
  readonly next_cursor?: string | undefined;
}

/** Iterating walks every page on demand; `for await` is the usual way to read a list. */
export class Paginator<T> implements AsyncIterable<T> {
  constructor(private readonly fetchPage: (cursor: string | undefined) => Promise<Page<T>>) {}

  async *pages(): AsyncGenerator<Page<T>, void, undefined> {
    let cursor: string | undefined;
    const seen = new Set<string>();
    do {
      const page = await this.fetchPage(cursor);
      yield page;
      cursor = page.next_cursor;
      recordCursor(seen, cursor);
    } while (cursor !== undefined);
  }

  async *[Symbol.asyncIterator](): AsyncGenerator<T, void, undefined> {
    for await (const page of this.pages()) yield* page.data;
  }

  /**
   * The first `count` items, fetching no more pages than that takes. A list method's own `limit` is the page
   * size, not a total: this is how to ask for a total.
   */
  async take(count: number): Promise<T[]> {
    if (typeof count !== "number") throw new TypeError("count must be a number");
    return this.toArray(count);
  }

  /** Everything, or the first `limit` items. `NaN` and limits below 1 return `[]`; positive fractional limits round down. */
  async toArray(limit?: number): Promise<T[]> {
    if (limit !== undefined && typeof limit !== "number") throw new TypeError("limit must be a number");
    const items: T[] = [];
    if (limit !== undefined && !(limit >= 1)) return items;
    const max = limit === undefined ? undefined : Math.floor(limit);
    for await (const item of this) {
      items.push(item);
      if (items.length === max) break;
    }
    return items;
  }
}

/** Stop before following a cursor that would fetch the same page again. */
export function recordCursor(seen: Set<string>, cursor: string | undefined): void {
  if (cursor === undefined) return;
  if (seen.has(cursor)) throw repeatedCursor();
  seen.add(cursor);
}

function repeatedCursor(): MirabaseError {
  return new MirabaseError({
    status: 0,
    code: "pagination_cursor_repeated",
    message: "The list returned a next_cursor it had already returned; stopped instead of reading the same pages again.",
    retryable: false,
  });
}
