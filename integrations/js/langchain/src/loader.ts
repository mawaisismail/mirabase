import { BaseDocumentLoader } from "@langchain/core/document_loaders/base";
import { Document } from "@langchain/core/documents";
import { type Mirabase, MirabaseNotFoundError } from "@mirabase/sdk/developer";

import { unreadableFile } from "./shared/tools.js";

export interface MirabaseLoaderInput {
  /** The Mirabase client. */
  readonly client: Mirabase;
  /** A folder or a single file. Default `/`. */
  readonly path?: string | undefined;
  /** Walk the subfolders too. Default true. */
  readonly recursive?: boolean | undefined;
  /** Read a branch instead of main. */
  readonly branch?: string | undefined;
  /** Read the files as a snapshot pinned them. */
  readonly snapshot?: string | undefined;
  /** Load only the files whose path passes this test, such as `(path) => path.endsWith(".md")`. */
  readonly filter?: ((path: string) => boolean) | undefined;
}

/** A file the last load left out, and why. */
export interface SkippedFile {
  readonly path: string;
  /** `no_text_view`: the file has no text (an image, an archive). `processing`: its text is not ready yet. */
  readonly reason: "no_text_view" | "processing";
}

/**
 * Loads Mirabase files as LangChain documents: one document per file, with its extracted text (PDFs and other
 * parsed formats included, once processed) and the path, entry and version it was read at.
 *
 * A file without text (an image, an archive) and a file still being processed do not stop the load: they are left
 * out and listed in `skipped`. Load again later to pick up the ones that were `processing`.
 *
 * @example
 * const loader = new MirabaseLoader({ client: mb, path: "/notes" });
 * const docs = await loader.load();
 * const pending = loader.skipped.filter((file) => file.reason === "processing");
 */
export class MirabaseLoader extends BaseDocumentLoader {
  // Private, so that logging or serialising the loader never reaches the client.
  readonly #options: MirabaseLoaderInput;
  #skipped: SkippedFile[] = [];

  constructor(options: MirabaseLoaderInput) {
    super();
    this.#options = options;
  }

  /** The files the last (or current) load left out. */
  get skipped(): readonly SkippedFile[] {
    return [...this.#skipped];
  }

  async load(): Promise<Document[]> {
    const documents: Document[] = [];
    for await (const document of this.lazyLoad()) documents.push(document);
    return documents;
  }

  async *lazyLoad(): AsyncGenerator<Document> {
    const { client, branch, snapshot, filter } = this.#options;
    const root = this.#options.path ?? "/";
    this.#skipped = [];
    const at = { ...(branch === undefined ? {} : { branch }), ...(snapshot === undefined ? {} : { snapshot }) };
    // A path that is a file loads that file; a folder (or the root) is listed.
    const stat =
      root === "/"
        ? undefined
        : await client.files.stat(root, at).catch((error: unknown) => {
            if (error instanceof MirabaseNotFoundError) return undefined;
            throw error;
          });
    const paths: { path: string; media_type?: string; modified_at?: string }[] = [];
    if (stat !== undefined) {
      paths.push({ path: root });
    } else {
      for await (const node of client.tree(root, { recursive: this.#options.recursive ?? true, ...at })) {
        if (node.kind !== "file") continue;
        paths.push({
          path: node.path,
          ...(node.media_type === undefined ? {} : { media_type: node.media_type }),
          ...(node.modified_at === undefined ? {} : { modified_at: node.modified_at }),
        });
      }
    }
    for (const file of paths) {
      if (filter !== undefined && !filter(file.path)) continue;
      const content = await client.files.read(file.path, { ...at, view: "text" }).catch((error: unknown) => {
        const unreadable = unreadableFile(error);
        if (unreadable === undefined) throw error;
        this.#skipped.push({ path: file.path, reason: unreadable.error });
        return undefined;
      });
      if (content === undefined) continue;
      yield new Document({
        pageContent: content.text ?? "",
        id: content.version_id,
        metadata: {
          source: "mirabase",
          path: file.path,
          entry_id: content.entry_id,
          version_id: content.version_id,
          ...(file.media_type === undefined ? {} : { media_type: file.media_type }),
          ...(file.modified_at === undefined ? {} : { modified_at: file.modified_at }),
          ...(branch === undefined ? {} : { branch }),
          ...(snapshot === undefined ? {} : { snapshot }),
        },
      });
    }
  }
}
