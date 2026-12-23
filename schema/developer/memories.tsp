import "@typespec/http";
import "@typespec/openapi";
import "./common.tsp";
import "./entries.tsp";

using TypeSpec.Http;
using TypeSpec.OpenAPI;

namespace MirabaseDev {
  /**
   * Where a memory stands. `candidate`: waiting for review, and not used by retrieval. `confirmed`: in effect, and used
   * by retrieval. `rejected`: turned down in review. `superseded`: replaced by a correction, or closed by an approved
   * memory proposal. `rejected` and `superseded` memories are history: a list returns them only when you ask for that
   * status. `forgotten`: hidden by `DELETE /v2/memories/{memory_id}` and kept so `POST /v2/memories/{memory_id}/restore`
   * can bring it back; it is returned only by `GET /v2/memories?status=forgotten` and by no other read.
   */
  union DevMemoryStatus {
    "candidate",
    "confirmed",
    "rejected",
    "superseded",
    "forgotten",
  }

  /**
   * One shape for three sources: account memories, memories written as Entries, and facts distilled
   * from Entries. `id` is not an Entry id unless the memory was written as an Entry. `pinned` only
   * applies to those. A forgotten memory is returned only by `GET /v2/memories?status=forgotten`; an erased one has no
   * text left and is never returned.
   *
   * "Memory" appears in four places, and each is a different set. `GET /v2/memories` is the full governed list,
   * candidates and history included. `memory_view` on a context pack (and `MEMORY.md`) is the index of what is
   * confirmed and current, without sensitive kinds. `include: ["memory"]` on `search` adds memories to the hits and
   * ranks with the memory profile. `memory` on a search hit or context item is one confirmed fact distilled from that
   * passage.
   */
  @example(#{
    id: "ent_01JD2M8A7C",
    space_id: "col_01JD2M7QK3",
    scope: "project",
    kind: "preference",
    status: "confirmed",
    text: "Ada prefers release notes in British English.",
    pinned: false,
    created_at: utcDateTime.fromISO("2026-11-17T08:05:00Z"),
    updated_at: utcDateTime.fromISO("2026-11-17T08:05:00Z"),
  })
  model DevMemory {
    /** Pass it to the other memory endpoints. A distilled fact's id contains colons, so percent-encode it in a path. */
    id: DevId;

    /** The Entry this memory is, or the Entry it was distilled from. Absent on account memory. */
    entry_id?: DevId;

    /** Absent on account memory, which belongs to no Space you can address. */
    space_id?: DevId;

    /**
     * Whose memory it is: `account` (the person, across Spaces), `project` (the Space), or `agent` (one Agent's own).
     */
    scope: DevMemoryScope;

    /**
     * What sort of memory, such as `preference`, `decision`, or `progress`; distilled facts have others, such as
     * `experience`. `GET /v2/memories?kind=` filters on it.
     */
    kind: string;

    /** `confirmed` memories take effect in retrieval and `MEMORY.md`; a `candidate` waits for review; `rejected` and `superseded` are history. */
    status: DevMemoryStatus;

    /** The memory itself, as one statement. */
    text: string;

    /** Whether the memory is pinned. Only memories written as Entries can be pinned. */
    pinned: boolean;

    /** On a correction: the memory it replaced. */
    supersedes?: DevId;

    /** When the fact became true, if the source said so. */
    valid_from?: utcDateTime;

    /** When this stopped being the current value. With `replaced_by`, it is when the newer value took over. */
    valid_to?: utcDateTime;

    /** When the memory was first written or distilled. */
    created_at: utcDateTime;

    /** When it last changed: a review, a correction, a pin, or a new validity. */
    updated_at: utcDateTime;

    /** Only with `status: "forgotten"`: when it was forgotten. */
    forgotten_at?: utcDateTime;

    /**
     * Only with `status: "forgotten"`, and only for an account Owner or Admin with `knowledge:manage` on an unnarrowed
     * key: who forgot it, the principal and the key it used. Absent for memories forgotten before this was recorded.
     */
    forgotten_by?: DevForgottenBy;

    /**
     * Only on distilled memories from `GET /v2/memories` and `GET /v2/memories/{memory_id}`, on deployments with
     * evidence-based memory enabled: the current value of the same attribute, when a later conversation in the same
     * Space and scope changed it ("lives in Shanghai", then "moved to Hangzhou"). The memory keeps `status: "confirmed"`:
     * it was true, it is just not the current value, and `MEMORY.md` no longer lists it. A memory an edit of its own
     * file replaced (`status: "superseded"`) carries it too: the memory the edit wrote, or that memory's current value
     * when it changed again since. Only a newer value you can read counts.
     */
    replaced_by?: DevReplacingMemory;

    /**
     * Only on deployments with memory dreaming enabled, and only on `GET /v2/memories` and
     * `GET /v2/memories/{memory_id}`: a distilled memory a dream marked dormant. It stays listed and searchable.
     * `MEMORY.md` lists only memories a person wrote or confirmed, which are never dormant; undo the dream to clear it.
     */
    dormant?: DevMemoryDormancy;

    /**
     * Only on deployments with memory dreaming enabled, and only on distilled memories from `GET /v2/memories` and
     * `GET /v2/memories/{memory_id}`: when the memory was last handed to a caller (search, context, answer, or a read by
     * id), to the minute. A read by id reports the time before that read. A grouped memory reports the latest of the
     * members you can see. Absent when it was never handed out.
     */
    last_served_at?: utcDateTime;

    /**
     * Only on deployments with memory dreaming enabled, and only on distilled memories from `GET /v2/memories` and
     * `GET /v2/memories/{memory_id}`: the group this memory belongs to. Distilled memories in the same Space, scope,
     * and status that say the same sentence (compared after Unicode normalization, case, and whitespace folding) are
     * one group, listed once under the smallest id you can see. Only members whose source you can see count.
     */
    group_id?: DevId;

    /** With `group_id`: the members of the group you can see, smallest id first, this one included. */
    sources?: DevMemorySource[];

    /**
     * Only on deployments with memory dreaming enabled, on `GET /v2/memories` and `GET /v2/memories/{memory_id}`: open dream
     * proposals about this memory (or a member of its group), oldest first, limited to proposals you can see. Absent when
     * there are none.
     */
    pending_proposals?: DevId[];

    /**
     * Only on deployments with the knowledge layer enabled, on `GET /v2/memories` and `GET /v2/memories/{memory_id}`:
     * where the memory came from. `document`: a fact distilled from a file, a text or a web page. `conversation`: a fact
     * distilled from a conversation. `direct`: a memory written directly, and account memory. Read only, worked out on
     * each read; absent elsewhere.
     */
    origin?: "document" | "conversation" | "direct";

    /**
     * On `GET /v2/memories` and `GET /v2/memories/{memory_id}`, on an extracted memory that fits a fact type its Space
     * defines (`extraction.types` of the Space): the name of that type. Absent on every other memory. The memory keeps
     * the type it was given when it was extracted, also after the Space changes or removes the type, until its source is
     * extracted again. The memory a search hit or a context item carries (`memory`) and the memories of a search with
     * `output: "memories"` have the same two fields. Knowledge items and entities do not: read the memory by its id.
     */
    custom_type?: string;

    /**
     * With `custom_type`: the values of the attributes that type declares, by attribute name. Only declared attributes
     * with a value of the declared type are here; absent when there are none. Credential-shaped string values are
     * masked like the statement.
     */
    attributes?: Record<string | float64 | boolean>;

    /**
     * On a `project` memory from `GET /v2/memories` and `GET /v2/memories/{memory_id}`: who wrote it, or who saved the
     * source it was distilled from. The display name of that principal, or its id when it has no name.
     */
    author?: string;

    /**
     * Only on the 201 of `POST /v2/memories` for a `project` memory: up to three confirmed memories of the same Space
     * that share many of their words with the new one, closest first. Nothing was replaced and all of them count: show
     * them to the user and ask whether to correct or forget one. The newest 200 memories you can read are compared, by
     * words, so the same decision in different words is not found. Absent when there are none, or without
     * `knowledge:read`.
     */
    similar?: DevSimilarMemory[];
  }

  /** A team memory close to one that was just written. */
  model DevSimilarMemory {
    id: DevId;
    text: string;
    /** As `author` of a memory. */
    author?: string;
    created_at: utcDateTime;
  }

  /** One member of a group of distilled memories. */
  model DevMemorySource {
    memory_id: DevId;
    entry_id: DevId;
  }

  /**
   * Why a dream sets a distilled memory aside.
   *
   * - `quote_missing`: none of its quotes is found in the current version of its source anymore. Only distilled
   *   memories no person reviewed get it: `status: "confirmed"` also covers those that took effect without review,
   *   while approved candidates and memories distilled from a conversation ingested with `memory:confirm` never do. A
   *   confirmation clears it.
   * - `unused`: nobody was served it for 90 days and through three dreams of its scope, it is not among the 20 most
   *   used of its kind, and it is neither a rule or preference nor a memory a person confirmed; only when the Space
   *   setting `dormancy` is `apply`. Being served again (`GET /v2/memories/{memory_id}`, or handed back by a search,
   *   context pack, or answer) wakes it up.
   *
   * A later distillation of the source (including one that rewrites this memory) clears either. With both, the memory
   * reports `quote_missing`.
   */
  union DevMemoryDormancyReason {
    "quote_missing",
    "unused",
  }

  model DevMemoryDormancy {
    reason: DevMemoryDormancyReason;
    dream_id: DevId;

    /** When the dream marked it. Absent on marks read by an engine older than 2026-12-04. */
    marked_at?: utcDateTime;
  }

  /** Who forgot a memory. */
  model DevForgottenBy {
    principal_id: DevId;
    /** The key the forget was made with; absent for a console session. */
    key_id?: DevId;
  }

  /** What `DELETE /v2/memories/{memory_id}` did. */
  model DevMemoryForgetReceipt {
    memory_id: DevId;
    /**
     * `forgotten`: hidden from every read and kept, so it can be restored. `erased`: the text is gone for good
     * (`mode=erase`, or an account memory, which has nothing to keep).
     */
    status: "forgotten" | "erased";

    /** Whether `POST /v2/memories/{memory_id}/restore` can bring it back. */
    restorable: boolean;

    /**
     * Only with `status: "forgotten"`: when the memory is erased for good if it is not restored before. A forgotten
     * memory is restorable for 30 days by default (`MIRABASE_DEVELOPER_FORGOTTEN_RETENTION_DAYS` on a self-hosted
     * deployment), then erased as `mode=erase` would.
     */
    erases_at?: utcDateTime;

    /**
     * Only when a distilled fact was forgotten or erased: the Entries it came from. The fact is no longer used and
     * the same sentence is not distilled again, but that source text is still there and still comes up in search.
     * Trash or purge these Entries too when the content itself has to go.
     */
    remaining_sources?: DevForgottenSource[];
  }

  /** What `restore` brought back. */
  model DevMemoryRestoreReceipt {
    memory_id: DevId;
    /** Always `restored`. */
    status: "restored";

    /**
     * The memories in effect again, as `GET /v2/memories/{memory_id}` returns them: the one restored and what was
     * forgotten with it (the same sentence distilled from other Entries, the wordings it had replaced). One you cannot
     * read right now, such as one whose source is in the trash, is back on record but not listed.
     */
    restored: DevMemory[];
  }

  /** An Entry version a forgotten fact was distilled from. */
  model DevForgottenSource {
    entry_id: DevId;
    version_id: DevId;
  }

  /** What `undo` took back, and what came back with it. */
  model DevMemoryUndoReceipt {
    memory_id: DevId;
    /** Always `undone`. */
    status: "undone";

    /** The memories that came back: what the undone memory had replaced. Empty when it replaced nothing. */
    restored: DevMemory[];
  }

  @example(#{ scope: "project", space_id: "default", kind: "preference", text: "Ada prefers release notes in British English." })
  model DevCreateMemoryRequest {
    /** Whose memory to write: `project`, `agent`, or `account`. */
    scope: DevMemoryScope;

    /** Required for `project` and `agent`; `default` names your default Space, as it does in a path. Account memory takes none. */
    space_id?: DevSpaceRef;

    /**
     * `preference`, `decision`, or `progress`. Account memory has its own list: `role`, `project`, `commitment`,
     * `preference`, `person`, `fact`, `episode_summary`. Any other kind returns 422 `validation_error` with
     * `field: "kind"`.
     */
    @minLength(1)
    @maxLength(64)
    kind: string;

    /** The memory itself, 1 to 2000 characters. */
    @minLength(1)
    @maxLength(2000)
    text: string;

    /** Not on account memory. */
    pinned?: boolean = false;

    /**
     * Situations this memory matters in, in the words of a request: "book a restaurant", 「点外卖」. A context pack for a
     * task like one of them carries the memory in `memory_for_task`, even when the task shares no word with it. Each is
     * trimmed; repeats are dropped. A write that stays a candidate keeps none.
     */
    @maxItems(24)
    applies_when?: DevApplicabilityCue[];
  }

  /** One situation a memory matters in: 1 to 60 characters after trimming. */
  @minLength(1)
  @maxLength(60)
  scalar DevApplicabilityCue extends string;

  /** Send at least one. */
  model DevUpdateMemoryRequest {
    /** Only on a memory written as an Entry. Pinning changes what a Space starts with, so a person must own the Space. */
    pinned?: boolean;

    /** Closes a distilled fact or an account memory. A memory written as an Entry has no validity window: forget or correct it. */
    valid_to?: utcDateTime;
  }

  model DevReviewMemoryRequest {
    /** `confirm` makes the candidate a memory; `reject` turns it down. */
    decision: "confirm" | "reject";
  }

  /** Writes a replacement and closes the validity of the old memory. */
  model DevCorrectMemoryRequest {
    /** The corrected statement, 1 to 2000 characters. */
    @minLength(1)
    @maxLength(2000)
    text: string;
  }

  model DevMemoryProvenanceSource {
    entry_id: DevId;
    version_id: DevId;

    /** The words in that version this memory rests on. */
    quote?: string;

    /**
     * Only on deployments with memory dreaming enabled: this source came from a memory folded into this one when a `merge`
     * proposal was approved. Its id; listed only when you can see its source.
     */
    merged_from?: DevId;
  }

  model DevMemoryProvenance {
    memory_id: DevId;
    /** The Entry versions this memory rests on. All of them come back in one response: the list is not paginated. */
    sources: DevMemoryProvenanceSource[];
  }

  model DevMemoryPage {
    ...DevPage<DevMemory>;

    /** Only with `as_of`: the moment the list was read at, in UTC. */
    as_of?: utcDateTime;
  }

  @route("/v2/memories")
  @tag("Memories")
  interface Memories {
    @get
    @extension("x-mirabase-stage", "live")
    @extension("x-mirabase-capability", "knowledge:read")
    @doc("List memories, newest first. Without `status` you get `candidate` and `confirmed`; ask for `rejected`, `superseded` or `forgotten` by name (`forgotten` lists what `POST /v2/memories/{memory_id}/restore` can bring back, and needs `knowledge:write` and `memory:confirm` as well). Account memory is listed for its owner only, and not when `space_id` is set. Requesting `scope=account` as an Agent or with a narrowed key returns 403. On deployments with memory dreaming enabled, distilled memories that say the same sentence are listed once per group (`group_id`, `sources`), and pages count groups. With `as_of` the list is the project and agent memories as they stood at that moment: recorded by then, from a source that was not in the trash then, with the status they had (a memory corrected or rejected since reads as it was before; one confirmed since reads as confirmed, because reviews carry no time) and only the `valid_to` and `replaced_by` known then. It is a filter over what the list returns without it: a forgotten memory, and a memory retired because its source was edited, excluded or withdrawn, or whose wording was rewritten after that moment, is not returned. Account memories have no history: `scope=account` with `as_of` returns 422. The history of memories is kept for 90 days; an earlier moment returns 422 `as_of_out_of_range`. A page that takes longer than about five seconds to read returns 504 `deadline_exceeded`: narrow the list with `q`, `kind`, `status` or `entry_id`, or retry later. Needs `knowledge:read`; `status=forgotten` also needs `knowledge:write` and `memory:confirm`.")
    @summary("List memories")
    list(
      ...DevPageQuery,

      /** Keep the memories of one scope: `project`, `agent`, or `account`. */
      @query scope?: DevMemoryScope,

      /**
       * Keep the memories of this Space. `default` names your default Space, as it does in a path. Account memory is
       * not listed when it is set. A Space you cannot see returns 404 `not_found`.
       */
      @query space_id?: DevSpaceRef,

      /**
       * Keep the memories with this status. Without it the list has `candidate` and `confirmed`. `forgotten` lists what
       * `POST /v2/memories/{memory_id}/restore` can bring back, with `forgotten_at`; it needs `knowledge:write` and
       * `memory:confirm` (403 `forbidden` otherwise), as a restore does, and cannot be combined with `as_of`.
       */
      @query status?: DevMemoryStatus,

      /**
       * Keep one kind, such as `preference`, `decision`, or `event`: the `kind` a memory reports. An unknown kind
       * returns an empty list.
       */
      @minLength(1)
      @maxLength(64)
      @query
      kind?: string,

      /**
       * Keep the memories that come from this Entry: the Entry itself when it was written as a memory, and the
       * facts distilled from it. Use it after ingesting a conversation to read what that conversation produced.
       * An Entry you cannot see lists nothing.
       */
      @query entry_id?: DevId,

      /**
       * Keep the memories whose text contains this, ignoring case. It is a literal match for browsing and cleaning up,
       * not retrieval: to find memories by meaning, call `search` with `include: ["memory"]`.
       */
      @minLength(1)
      @maxLength(200)
      @query
      q?: string,

      ...DevAsOfQuery,
      ...DevRequestHeaders,
    ): { @statusCode _: 200; ...DevRateLimitHeaders; ...DevAsOfHeaders; @body body: DevMemoryPage; } | DevReadErrors;

    @post
    @extension("x-mirabase-stage", "live")
    @extension("x-mirabase-capability", "varies")
    @doc("Write a memory that is already confirmed. `account` needs `memory:confirm`. `project` needs `memory:confirm` and `knowledge:write`, and a person must own the Space (an Agent in `proposal` mode cannot write `project`). `agent` needs `knowledge:write` and an Agent key, and writes that Agent's own memory. To propose candidate memories rather than write confirmed ones, ingest a conversation. A `project` or `agent` memory whose `text` matches a current memory of the same Space, scope, and `kind` is not written twice: the endpoint returns 200 with the existing memory (and pins it if you sent `pinned: true`). A statement worded differently is a new memory; for `project`, the answer then lists the close memories that also count (`similar`).")
    @summary("Create a memory")
    @opExample(
      #{ parameters: #{ body: #{ scope: "project", space_id: "default", kind: "decision", text: "Releases ship on Fridays." } } },
      #{ title: "Write a project memory" }
    )
    create(@body body: DevCreateMemoryRequest, ...DevWriteHeaders):
      | { @statusCode _: 201; ...DevRateLimitHeaders; @body body: DevMemory; }
      | {
        /** The same statement is already a current memory of this Space, scope and kind: this is that memory, nothing was written. */
        @statusCode _: 200;
        ...DevRateLimitHeaders;
        @body body: DevMemory;
      }
      | DevWriteErrors;

    @get
    @route("/{memory_id}")
    @extension("x-mirabase-stage", "live")
    @extension("x-mirabase-capability", "knowledge:read")
    @doc("Read one memory. A distilled fact's id contains `:`, so percent-encode it in the path. A memory you cannot see returns 404 `not_found`, the same as one that does not exist. With `as_of` the memory is read as it stood at that moment, by the rules of the list (the response carries `Mirabase-As-Of`); one that was not held then returns 404, and an account memory returns 422 (`as_of_not_supported` under the `2026-12` contract of reads at a moment, `validation_error` before). Needs `knowledge:read`.")
    @summary("Read a memory")
    read(@path memory_id: DevId, ...DevAsOfQuery, ...DevRequestHeaders):
      { @statusCode _: 200; ...DevRateLimitHeaders; ...DevAsOfHeaders; @body body: DevMemory; } | DevReadErrors;

    @patch
    @route("/{memory_id}")
    @extension("x-mirabase-stage", "live")
    @extension("x-mirabase-capability", "varies")
    @doc("Pin or unpin a memory written as an Entry, or set `valid_to` to close a distilled fact or an account memory. Sending a field that does not apply to this memory type returns 422. Updating a candidate memory returns 409 (`memory_pending_review` on a distilled fact, `conflict` on an account memory); review it first. Needs `knowledge:write` for a Space memory, or `memory:confirm` for an account memory.")
    @summary("Update a memory")
    update(@path memory_id: DevId, @body body: DevUpdateMemoryRequest, ...DevRequestHeaders):
      { @statusCode _: 200; ...DevRateLimitHeaders; @body body: DevMemory; } | DevWriteErrors;

    @delete
    @route("/{memory_id}")
    @extension("x-mirabase-stage", "live")
    @extension("x-mirabase-capability", "varies")
    @doc("Forget a memory, or erase it with `mode=erase`. A distilled fact needs `knowledge:write` and the editor role in the Space; a memory written as an Entry needs `knowledge:write`; an account memory needs `memory:confirm`. By default (`mode=forget`) the memory is hidden at once from lists, reads by id, search, context packs, answers, `MEMORY.md` and MCP, and kept for 30 days (`erases_at` in the receipt): `GET /v2/memories?status=forgotten` lists it and `POST /v2/memories/{memory_id}/restore` brings it back until then; after that what the forget hid is erased as with `mode=erase`, also when its source Entry is in the trash by then. The same sentence distilled from other Entries of the Space that you can read, and the older wordings it replaced, are hidden with it; copies in Entries outside your read scope are left as they are; while it is forgotten, distilling its source again does not write it back under any id or wording. `mode=erase` removes the text for good, from a memory in effect or a forgotten one: it does not return when its source is republished, restored, edited, or moved, the same sentence is not distilled again in that Space, and nothing restores it. An account memory is always erased (`status: \"erased\"` with `mode=erase`; for compatibility the default mode reports `status: \"forgotten\"` with `restorable: false`). Erasing it waits up to 5 seconds for another erase in the same tenant; past that the call returns 409 `operation_in_progress` (`retryable: true`), although the memory is already hidden; calling again then finishes the erase instead of returning 404. The source Entry is untouched in both modes. Before this release `DELETE` always erased; send `mode=erase` to keep that behaviour (deletion requests that must remove the text at once). A second call on the same memory returns 404 `not_found`, except `mode=erase` on a forgotten one. A request to forget that keeps memories retired returns 409 `conflict`: undo it with `POST /v2/forget-requests/{request_id}/undo`, which restores them. To keep an Entry from being distilled at all, set `memory_exclude` on it.")
    @summary("Forget or erase a memory")
    forget(
      @path memory_id: DevId,
      /** `forget` (default) hides the memory and keeps it restorable; `erase` removes it for good. */
      @query mode?: "forget" | "erase",
      ...DevRequestHeaders,
    ):
      { @statusCode _: 200; ...DevRateLimitHeaders; @body body: DevMemoryForgetReceipt; } | DevUnchargedWriteErrors;

    @post
    @route("/{memory_id}/restore")
    @extension("x-mirabase-stage", "live")
    @extension("x-mirabase-capability", "varies")
    @doc("Bring back a memory forgotten with `DELETE /v2/memories/{memory_id}`, with what was forgotten with it: it is read, retrieved and used in context again, as it was. Needs what forgetting it needed (`knowledge:write`, the editor role in the Space with direct write mode for a distilled fact, the Space owner or the memory's author for a memory written as an Entry) and, for a project memory, `memory:confirm`; an Agent's own memory needs only `knowledge:write`. Only the memories within your read scope come back; any that a wider forget hid outside it stay forgotten for a caller who can read them. Who forgot does not matter: any caller with this access can restore a memory another principal or key forgot (account Owners and Admins see who forgot in `forgotten_by` of `GET /v2/memories?status=forgotten`). A memory that is not forgotten, or was erased, returns 404 `not_found`, as does a second restore. 409 `memory_held_by_forget_request`: a request to forget made in a conversation also covers it; undo that request first. 409 `memory_not_restorable`: its source was distilled again without it. A memory written as an Entry comes back only through this endpoint; `POST /v2/entries/{entry_id}/restore` on it returns 409 `memory_forgotten`.")
    @summary("Restore a forgotten memory")
    restore(@path memory_id: DevId, ...DevRequestHeaders):
      { @statusCode _: 200; ...DevRateLimitHeaders; @body body: DevMemoryRestoreReceipt; } | DevWriteErrors;

    @post
    @route("/{memory_id}/review")
    @extension("x-mirabase-stage", "live")
    @extension("x-mirabase-capability", "memory:confirm")
    @doc("Review a candidate memory. Needs `memory:confirm`. `confirm` makes it `confirmed`, so retrieval uses it; `reject` makes it `rejected`, and the same sentence is not distilled again in that Space. Repeating a decision returns the memory unchanged; the opposite decision returns 409 `memory_already_reviewed` (`conflict` on an account memory). To remove a confirmed memory, forget it.")
    @summary("Review a memory")
    review(@path memory_id: DevId, @body body: DevReviewMemoryRequest, ...DevRequestHeaders):
      { @statusCode _: 200; ...DevRateLimitHeaders; @body body: DevMemory; } | DevWriteErrors;

    @post
    @route("/{memory_id}/correct")
    @extension("x-mirabase-stage", "live")
    @extension("x-mirabase-capability", "memory:confirm")
    @doc("Replace a memory with what you say instead. Needs `memory:confirm`. The old one is closed and does not come back. A distilled fact or a memory written as an Entry is replaced by a new memory Entry in the same Space, which only the Space owner or an Agent can write, so the response has a new `id`; `supersedes` names the old one. An account memory is replaced by another account memory. A memory written as an Entry that was already replaced returns 409 `memory_superseded`.")
    @summary("Correct a memory")
    correct(@path memory_id: DevId, @body body: DevCorrectMemoryRequest, ...DevWriteHeaders):
      { @statusCode _: 200; ...DevRateLimitHeaders; @body body: DevMemory; } | DevWriteErrors;

    @post
    @route("/{memory_id}/undo")
    @extension("x-mirabase-stage", "live")
    @extension("x-mirabase-capability", "memory:confirm")
    @doc("Take back a memory you wrote or a correction you made, within 30 minutes. Needs `memory:confirm`. Call it on the new memory: it is erased and what it replaced comes back in `restored`. After the 30-minute window or once another memory has superseded it, the endpoint returns 409 (`undo_window_expired` or `memory_superseded` on a memory written as an Entry, `conflict` on an account memory). Calling undo on a distilled fact returns 409 `undo_not_applicable`: nobody wrote it; to take back a forget, use `POST /v2/memories/{memory_id}/restore`. Undoing a memory written as an Entry a second time returns 404, because the first undo erased it.")
    @summary("Undo a memory write")
    undo(@path memory_id: DevId, ...DevRequestHeaders):
      { @statusCode _: 200; ...DevRateLimitHeaders; @body body: DevMemoryUndoReceipt; } | DevWriteErrors;

    @get
    @route("/{memory_id}/provenance")
    @extension("x-mirabase-stage", "live")
    @extension("x-mirabase-capability", "knowledge:read")
    @doc("The Entry versions a memory rests on, with quotes where there are any. Needs `knowledge:read`.")
    @summary("Read a memory's provenance")
    provenance(@path memory_id: DevId, ...DevRequestHeaders):
      { @statusCode _: 200; ...DevRateLimitHeaders; @body body: DevMemoryProvenance; } | DevReadErrors;
  }

  /** A memory retired because the user asked, in a conversation, to forget it. */
  model DevForgottenMemory {
    /** The memory's id; `GET /v2/memories/{id}` returns 404 while it is retired. */
    id: DevId;

    /** The Entry it was distilled from. */
    entry_id: DevId;

    /** The memory's kind, such as `profile` or `event`. */
    kind: string;

    /** The statement, kept so an undo can bring it back. */
    text: string;

    /** When it was retired. */
    forgotten_at: utcDateTime;
  }

  /**
   * A request to forget, said in an ingested conversation ("forget what I told you about my salary", "don't bring up
   * X again"). While it is in effect, the sentences it covers that were written before it are masked in search results,
   * context packs, answers and the text of the conversations they were said in, and the memories it covers are retired:
   * they leave `GET /v2/memories`, retrieval and `MEMORY.md`, but nothing is erased. A file you wrote is returned as
   * stored when you read it; only its passages in retrieval are masked. Requests are recognized only in conversations
   * ingested with `kind: "conversation"`.
   */
  model DevForgetRequest {
    /** The request's id: the id of the `directive` memory that records it. Percent-encode it in a path. */
    id: DevId;

    /** The Space it applies to. */
    space_id: DevId;

    /** The conversation Entry it was said in. */
    entry_id: DevId;

    /** The request, as distilled. */
    text: string;

    /** The words that identify what to forget. The first one decides what is covered. */
    keywords: string[];

    /** When the user made the request. */
    requested_at: utcDateTime;

    /** The memories this request retired that you can see, oldest first. */
    memories: DevForgottenMemory[];
  }

  /** What `undo` brought back. */
  model DevForgetRequestUndoReceipt {
    id: DevId;
    /** Always `undone`. */
    status: "undone";

    /** The memories that are in effect again. A memory another request still covers stays retired and is not listed. */
    restored: DevMemory[];
  }

  @route("/v2/forget-requests")
  @tag("Memories")
  interface ForgetRequests {
    @get
    @extension("x-mirabase-stage", "live")
    @extension("x-mirabase-capability", "knowledge:read")
    @doc("List the requests to forget that are in effect, newest first, each with the memories it retired. Users make them in conversations; on deployments that only record them (`MIRABASE_MEMORY_DIRECTIVES=report`) `memories` is always empty. A memory whose Entry you cannot see is left out. Needs `knowledge:read`.")
    @summary("List requests to forget")
    list(
      ...DevPageQuery,

      /** Keep the requests of this Space. `default` names your default Space. A Space you cannot see returns 404 `not_found`. */
      @query space_id?: DevSpaceRef,

      ...DevRequestHeaders,
    ): { @statusCode _: 200; ...DevRateLimitHeaders; @body body: DevPage<DevForgetRequest>; } | DevReadErrors;

    @post
    @route("/{request_id}/undo")
    @extension("x-mirabase-stage", "live")
    @extension("x-mirabase-capability", "memory:confirm")
    @doc("Undo a request to forget: the memories it retired come back with the status they had, the request is withdrawn (ingesting the same conversation again does not bring it back), and masking stops. A memory another request in effect also covers stays retired; a memory whose sources are all in the trash comes back when they are restored. Recorded in the audit log as `memory.forget_request.undo`. A request that is not in effect, or that you cannot see, returns 404 `not_found`; a second undo returns 404. A request that retired memories outside your read scope returns 403 `forbidden`. Needs `memory:confirm`.")
    @summary("Undo a request to forget")
    undo(@path request_id: DevId, ...DevRequestHeaders):
      { @statusCode _: 200; ...DevRateLimitHeaders; @body body: DevForgetRequestUndoReceipt; } | DevWriteErrors;
  }
}
