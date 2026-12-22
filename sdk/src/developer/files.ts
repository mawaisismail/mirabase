import { type ClientContext, type SpaceOption, spaceOf } from "./context.js";
import { defined, requestOptions } from "./context.js";
import { MirabaseConfigError } from "./errors.js";
import type {
  BranchFileDeletion,
  ContentUrl,
  FileCard,
  SourceDossier,
  BranchFileMeta,
  BranchFileText,
  BranchFileWrite,
  Entry,
  EntryContent,
  FileBatchItem,
  FileBatchResult,
  FileDeletion,
  FileEdit,
  FileWrite,
  KnowledgeState,
  Metadata,
  Version,
} from "./generated/operations.js";
import type { RawResponse } from "./http.js";
import { fileDossier } from "./knowledge-map.js";
import { Paginator } from "./pagination.js";
import { byteSourceOf, MAX_PUT_BYTES, uploadLargeFile } from "./uploads.js";

export type FileBody = string | Uint8Array | ArrayBuffer | Blob;

export interface BranchOption {
  /** A branch id or the name of an active branch. Without it the request acts on main. */
  readonly branch?: string;
}

/** Picks the response type from whether the caller named a branch. */
type OnBranch<O, Main, Branch> = O extends { readonly branch: string } ? Branch : Main;

export interface FileWriteOptions extends SpaceOption, BranchOption {
  /** Defaults to `text/plain` for strings, the Blob's type, then `application/octet-stream`. */
  readonly contentType?: string;
  /** Write only if the file is still at this `etag`. */
  readonly ifMatch?: string;
  /** Fail with 412 if the file already exists. */
  readonly createOnly?: boolean;
  /**
   * Hold the response up to this many seconds, at most 10, for indexing to finish. Sends
   * `Prefer: wait=N`. The write commits either way.
   * Not available when the file is large enough to go through uploads.
   */
  readonly waitSeconds?: number;
  /**
   * `644` or `755`, with `branch` only. Without it a new file is `644` and a changed file keeps its
   * mode.
   */
  readonly mode?: "644" | "755";
  /**
   * Your id for the conversation this change came from, the same `session_id` you ingest the
   * conversation with. Recorded on the version and shown by `lineage`. Main only.
   */
  readonly sessionId?: string;
  /**
   * Why the file changed, 1 to 120 characters, stored as the version's message. Main only. Not with a file large
   * enough to go through uploads.
   */
  readonly message?: string;
  /**
   * The version this write was based on, recorded with the write. It is not enforced: the reply carries `stale_base`
   * when the file has moved on. Main only. Not with a file large enough to go through uploads.
   */
  readonly baseVersionId?: string;
  /**
   * When the file's content happened, such as when a recording was captured: a `Date` or an RFC 3339
   * string with an offset. Retrieval's time filter goes by it. Only changes when sent. Main only.
   */
  readonly occurredAt?: string | Date;
  /** Replaces the Entry's metadata as a whole; leave it out to keep what is there. Main only. */
  readonly metadata?: Metadata;
  /** `true` keeps the file out of memory distillation, `false` distills it again. Main only. */
  readonly memoryExclude?: boolean;
}

function instantOf(value: string | Date | undefined): string | undefined {
  return value instanceof Date ? value.toISOString() : value;
}

export interface FileReadOptions extends SpaceOption, BranchOption {
  /** A version id. Defaults to the latest. Paths a branch changed take no version. */
  readonly version?: string;
  /**
   * A snapshot id or name: read the version that snapshot pinned, even if the file has since changed, moved or
   * gone to the trash. Not with `branch`, `version` or `view: "meta"`.
   */
  readonly snapshot?: string;
  /**
   * An earlier moment (RFC 3339 with an offset, or a `Date`): read the file that was at this path then, at the version
   * it had. Within the last 90 days by path; an Entry read by id takes any moment. What you cannot read now you cannot
   * read at any moment. Not with `branch`, `version`, `snapshot` or `view: "meta"`. 409 `as_of_unresolved` means the
   * file's path at that moment is not on record: read it by Entry id.
   */
  readonly asOf?: string | Date;
}

/**
 * A window of a long extracted text, for `view: "text"` only (other views answer 422). A window that does not reach
 * the end has `content_window.truncated` and a `content_window.next_offset` to pass as the next `offset`.
 */
export interface TextWindowOptions {
  /** Where the window starts: 0, a `content_window.next_offset`, or a heading's offset. */
  readonly offset?: number;
  /** How many characters the window holds at most: 1 to 100,000, and 16,000 when only `offset` is given. */
  readonly maxChars?: number;
}

export interface FileStat {
  readonly etag: string;
  readonly entryId: string;
  readonly versionId: string;
  readonly knowledgeState: KnowledgeState;
  readonly contentType: string | undefined;
  readonly size: number | undefined;
}

/** A file's bytes with the headers that say which version they are. */
export class FileContent {
  constructor(
    readonly bytes: Uint8Array,
    readonly stat: FileStat,
  ) {}

  get etag(): string {
    return this.stat.etag;
  }

  /** UTF-8. */
  text(): string {
    return new TextDecoder().decode(this.bytes);
  }
}

function statOf(headers: Headers): FileStat {
  const length = headers.get("content-length");
  return {
    etag: headers.get("etag") ?? "",
    entryId: headers.get("mirabase-entry-id") ?? "",
    versionId: headers.get("mirabase-version-id") ?? "",
    knowledgeState: (headers.get("mirabase-knowledge-state") ?? "readable") as KnowledgeState,
    contentType: headers.get("content-type") ?? undefined,
    size: length === null ? undefined : Number(length),
  };
}

async function toBytes(body: Exclude<FileBody, Blob>): Promise<Uint8Array> {
  if (typeof body === "string") return new TextEncoder().encode(body);
  return body instanceof ArrayBuffer ? new Uint8Array(body) : body;
}

function waitHeader(options: FileWriteOptions | undefined): Record<string, string> {
  return options?.waitSeconds === undefined ? {} : { Prefer: `wait=${options.waitSeconds}` };
}

export class FilesResource {
  constructor(private readonly context: ClientContext) {}

  /**
   * Creates or replaces a file. Files over 16 MiB go through the multipart upload flow on their own,
   * so callers never choose between the two. Pass `fs.openAsBlob(path)` to send a local file without
   * loading it into memory.
   */
  async write<O extends FileWriteOptions>(
    path: string,
    content: FileBody,
    options?: O,
  ): Promise<OnBranch<O, FileWrite, BranchFileWrite>> {
    const input: FileWriteOptions = options ?? {};
    const space_id = await this.context.spaceId(spaceOf(input));
    const {
      contentType, ifMatch, createOnly, waitSeconds: _wait, branch, mode, sessionId, message, baseVersionId, metadata,
      memoryExclude, occurredAt: occurred, ...rest
    } = input;
    const occurredAt = instantOf(occurred);
    const request = requestOptions(rest);
    const ifNoneMatch = createOnly === true ? "*" : undefined;
    const declared =
      contentType ??
      (typeof content === "string" ? "text/plain" : undefined) ??
      (content instanceof Blob && content.type !== "" ? content.type : undefined) ??
      "application/octet-stream";

    const size = content instanceof Blob ? content.size : undefined;
    const bytes = content instanceof Blob ? undefined : await toBytes(content);
    if ((size ?? bytes?.byteLength ?? 0) > MAX_PUT_BYTES) {
      // The multipart completion has no query for these, so refuse rather than drop them silently.
      if (message !== undefined || baseVersionId !== undefined) {
        throw new MirabaseConfigError(
          "upload_unsupported_option",
          "`message` and `baseVersionId` are not sent with a multipart upload (a file over 16 MiB): the completion cannot carry them.",
          "fix_request",
        );
      }
      const source = byteSourceOf(bytes ?? (content as Blob));
      return uploadLargeFile(this.context, space_id, path, source, {
        ...request,
        contentType: declared,
        ifMatch,
        ifNoneMatch,
        branch,
        mode,
        sessionId,
        occurredAt,
        metadata,
        memoryExclude,
      }) as Promise<OnBranch<O, FileWrite, BranchFileWrite>>;
    }
    const body = bytes ?? new Uint8Array(await (content as Blob).arrayBuffer());
    return this.context.ops.filesWrite(
      {
        pathParams: { space_id },
        query: {
          path,
          ...defined({
            branch,
            mode,
            session_id: sessionId,
            message,
            base_version_id: baseVersionId,
            occurred_at: occurredAt,
            // The body is the file's bytes, so metadata rides in the query as JSON.
            metadata: metadata === undefined ? undefined : JSON.stringify(metadata),
            memory_exclude: memoryExclude,
          }),
        },
        headers: defined({ "If-Match": ifMatch, "If-None-Match": ifNoneMatch }),
        body,
        contentType: declared,
      },
      { ...request, headers: { ...waitHeader(input), ...request.headers } },
    ) as Promise<OnBranch<O, FileWrite, BranchFileWrite>>;
  }

  /** The bytes of a file, by default the latest version. */
  async read(path: string, options?: FileReadOptions & { readonly view?: "raw" }): Promise<FileContent>;
  /** On a branch: the branch's metadata for a path it changed, otherwise main's Entry. */
  async read(
    path: string,
    options: SpaceOption & { readonly view: "meta"; readonly branch: string },
  ): Promise<Entry | BranchFileMeta>;
  /** The file's Entry as JSON. */
  async read(path: string, options: SpaceOption & { readonly view: "meta" }): Promise<Entry>;
  /** On a branch, only text files have this view for a path the branch changed: branches are not parsed. */
  async read(
    path: string,
    options: FileReadOptions & TextWindowOptions & { readonly view: "text"; readonly branch: string },
  ): Promise<EntryContent | BranchFileText>;
  /** Extracted text, or a window of it with `offset` and `maxChars`. */
  async read(
    path: string,
    options: FileReadOptions & TextWindowOptions & { readonly view: "text" },
  ): Promise<EntryContent>;
  /** Extracted content: the text, the first table, or recognized text, also for a view held in a variable. */
  async read(
    path: string,
    options: FileReadOptions & { readonly view: "text" | "table" | "recognized" },
  ): Promise<EntryContent>;
  async read(
    path: string,
    options?: FileReadOptions & TextWindowOptions & { readonly view?: "raw" | "meta" | "text" | "table" | "recognized" },
  ): Promise<FileContent | Entry | EntryContent | BranchFileMeta | BranchFileText> {
    const { view, version, branch, snapshot, asOf, offset, maxChars, ...rest } = options ?? {};
    const response = await this.fetch(
      path,
      rest,
      defined({ view, version, branch, snapshot, as_of: instantOf(asOf), offset, max_chars: maxChars }),
    );
    if (view === undefined || view === "raw") return new FileContent(await response.bytes(), statOf(response.headers));
    return JSON.parse(new TextDecoder().decode(await response.bytes())) as
      | Entry
      | EntryContent
      | BranchFileMeta
      | BranchFileText;
  }

  /**
   * The bytes of a file, unless it is still the version you hold. Pass the `etag` from your last read, write or
   * `tree` listing: `undefined` means nothing changed and nothing was downloaded.
   */
  async readIfChanged(path: string, etag: string, options?: FileReadOptions): Promise<FileContent | undefined> {
    const { version, branch, snapshot, asOf, ...rest } = options ?? {};
    const space_id = await this.context.spaceId(spaceOf(rest));
    const response = await this.context.ops.filesRead(
      {
        pathParams: { space_id },
        query: { path, ...defined({ version, branch, snapshot, as_of: instantOf(asOf) }) },
        headers: { "If-None-Match": etag },
      },
      requestOptions(rest),
    );
    if (response.status === 304) return undefined;
    return new FileContent(await response.bytes(), statOf(response.headers));
  }

  /**
   * One byte range of a file, from `start` up to but not including `end`, without downloading the rest. A range
   * past the end of the file is 416 `range_not_satisfiable`.
   */
  async readRange(
    path: string,
    range: { readonly start: number; readonly end: number },
    options?: FileReadOptions,
  ): Promise<Uint8Array> {
    const { version, branch, snapshot, asOf, ...rest } = options ?? {};
    const space_id = await this.context.spaceId(spaceOf(rest));
    const response = await this.context.ops.filesRead(
      {
        pathParams: { space_id },
        query: { path, ...defined({ version, branch, snapshot, as_of: instantOf(asOf) }) },
        headers: { Range: `bytes=${range.start}-${range.end - 1}` },
      },
      requestOptions(rest),
    );
    return response.bytes();
  }

  /** Extracted text. Unlike `read`, this works for PDFs and other parsed formats once they are processed. */
  async readText(path: string, options?: FileReadOptions): Promise<string> {
    const { branch, ...rest } = options ?? {};
    const content = await (branch === undefined
      ? this.read(path, { ...rest, view: "text" })
      : this.read(path, { ...rest, branch, view: "text" }));
    return content.text ?? "";
  }

  /** The raw body as a stream, for files too large to hold in memory. */
  async stream(
    path: string,
    options?: FileReadOptions,
  ): Promise<{ stat: FileStat; body: ReadableStream<Uint8Array> | null }> {
    const { version, branch, snapshot, asOf, ...rest } = options ?? {};
    const response = await this.fetch(path, rest, defined({ version, branch, snapshot, as_of: instantOf(asOf) }));
    return { stat: statOf(response.headers), body: response.body };
  }

  /**
   * A signed URL for the file's original bytes, valid for `expiresIn` seconds (60 to 300, default 60). Fetch it
   * without the key; until it expires anyone holding it can, so handle it like the key. A small text file kept on
   * the server has none: 409 `content_url_unavailable`, use `read`. With `snapshot`, the version that snapshot pinned.
   */
  async contentUrl(
    path: string,
    options?: SpaceOption & {
      readonly version?: string;
      readonly snapshot?: string;
      /** An earlier moment: the URL is for the file that was at this path then. */
      readonly asOf?: string | Date;
      readonly expiresIn?: number;
    },
  ): Promise<ContentUrl> {
    const { version, snapshot, asOf, expiresIn, ...rest } = options ?? {};
    const space_id = await this.context.spaceId(spaceOf(rest));
    return this.context.ops.filesContentUrl(
      { pathParams: { space_id }, query: { path, ...defined({ version, snapshot, as_of: instantOf(asOf), expires_in: expiresIn }) } },
      requestOptions(rest),
    );
  }

  /**
   * What the file at `path` holds, without reading it: summary, outline (anchors are text offsets), memories distilled
   * from it, table columns and related files. `state.card_complete` is false while a part is still being produced.
   */
  async card(path: string, options?: SpaceOption): Promise<FileCard> {
    const space_id = await this.context.spaceId(spaceOf(options));
    return this.context.ops.filesCard({ pathParams: { space_id }, query: { path } }, requestOptions(options));
  }

  /**
   * The source dossier of the file at `path`: who stored each version, how it was processed, its dates, related files
   * and how it was used. Main only. On deployments with the knowledge layer enabled.
   */
  dossier(path: string, options?: SpaceOption & { readonly days?: number }): Promise<SourceDossier> {
    return fileDossier(this.context, path, options);
  }

  /** The versions of the file at `path`, newest first. `limit` is the page size; use `.take(n)` for the first n. */
  versions(path: string, options?: SpaceOption & { readonly limit?: number }): Paginator<Version> {
    const { limit, ...rest } = options ?? {};
    return new Paginator(async (cursor) => {
      const space_id = await this.context.spaceId(spaceOf(rest));
      return this.context.ops.filesVersions(
        { pathParams: { space_id }, query: { path, ...defined({ limit, cursor }) } },
        requestOptions(rest),
      );
    });
  }

  /**
   * Writes the content of an older version of the file at `path` as a new version. Without `ifMatch` the last write
   * wins; reverting to the latest version does nothing.
   */
  async revert(path: string, versionId: string, options?: SpaceOption & { readonly ifMatch?: string }): Promise<Entry> {
    const { ifMatch, ...rest } = options ?? {};
    const space_id = await this.context.spaceId(spaceOf(rest));
    return this.context.ops.filesRevert(
      {
        pathParams: { space_id },
        query: { path },
        headers: defined({ "If-Match": ifMatch }),
        body: { version_id: versionId },
      },
      requestOptions(rest),
    );
  }

  /**
   * Version, entry and indexing state without the body. With `snapshot`, of the version that snapshot pinned; with
   * `asOf`, of the file that was at the path at that moment.
   */
  async stat(
    path: string,
    options?: SpaceOption & BranchOption & { readonly snapshot?: string; readonly asOf?: string | Date },
  ): Promise<FileStat> {
    const space_id = await this.context.spaceId(spaceOf(options));
    const { branch, snapshot, asOf, ...rest } = options ?? {};
    const response = await this.context.ops.filesHead(
      { pathParams: { space_id }, query: { path, ...defined({ branch, snapshot, as_of: instantOf(asOf) }) } },
      requestOptions(rest),
    );
    return statOf(response.headers);
  }

  /**
   * Exact-match edits on a UTF-8 text file. A concurrent change to the base is retried once by the
   * service unless `ifMatch` is set.
   */
  async edit<O extends Omit<FileWriteOptions, "contentType" | "createOnly" | "mode" | "baseVersionId">>(
    path: string,
    edits: FileEdit | readonly FileEdit[],
    options?: O,
  ): Promise<OnBranch<O, FileWrite, BranchFileWrite>> {
    const input: FileWriteOptions = options ?? {};
    const space_id = await this.context.spaceId(spaceOf(input));
    const { ifMatch, waitSeconds: _wait, branch, sessionId, message, ...rest } = input;
    const request = requestOptions(rest);
    return this.context.ops.filesPatch(
      {
        pathParams: { space_id },
        query: { path, ...defined({ branch, session_id: sessionId, message }) },
        headers: defined({ "If-Match": ifMatch }),
        body: { edits: Array.isArray(edits) ? [...edits] : [edits as FileEdit] },
      },
      { ...request, headers: { ...waitHeader(input), ...request.headers } },
    ) as Promise<OnBranch<O, FileWrite, BranchFileWrite>>;
  }

  /**
   * Moves a file to the trash; `mb.tree.restore` brings it back. A second delete is 404. With `branch`
   * the file is hidden on that branch and main is untouched.
   */
  async delete<O extends SpaceOption & BranchOption & { readonly ifMatch?: string }>(
    path: string,
    options?: O,
  ): Promise<OnBranch<O, FileDeletion, BranchFileDeletion>> {
    const input: SpaceOption & BranchOption & { readonly ifMatch?: string } = options ?? {};
    const space_id = await this.context.spaceId(spaceOf(input));
    const { ifMatch, branch, ...rest } = input;
    return this.context.ops.filesDelete(
      { pathParams: { space_id }, query: { path, ...defined({ branch }) }, headers: defined({ "If-Match": ifMatch }) },
      requestOptions(rest),
    ) as Promise<OnBranch<O, FileDeletion, BranchFileDeletion>>;
  }

  /**
   * Up to 50 small writes and deletes in one request. Each commits on its own, so check every
   * result's `status`: one failing does not stop the rest. With `branch`, results carry `branch_write`
   * and `branch_deletion` instead of `write` and `deletion`. `sessionId` names the conversation these
   * changes came from, as on `write`: it is recorded on every version the batch writes. Main only.
   */
  async batch(
    items: readonly FileBatchItem[],
    options?: SpaceOption & BranchOption & { readonly sessionId?: string },
  ): Promise<FileBatchResult[]> {
    const space_id = await this.context.spaceId(spaceOf(options));
    const { branch, sessionId, ...rest } = options ?? {};
    const response = await this.context.ops.filesBatch(
      { pathParams: { space_id }, query: defined({ branch }), body: { items: [...items], ...defined({ session_id: sessionId }) } },
      requestOptions(rest),
    );
    return response.data;
  }

  private async fetch(path: string, options: SpaceOption, query: object): Promise<RawResponse> {
    const space_id = await this.context.spaceId(spaceOf(options));
    return this.context.ops.filesRead(
      { pathParams: { space_id }, query: { path, ...query } },
      requestOptions(options),
    );
  }
}
