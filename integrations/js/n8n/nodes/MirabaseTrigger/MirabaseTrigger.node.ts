import type {
  IDataObject,
  INodeExecutionData,
  INodeType,
  INodeTypeDescription,
  IPollFunctions,
} from "n8n-workflow";
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from "n8n-workflow";

import { apiError, searchSpaces } from "../Mirabase/Mirabase.node";
import { spaceLocator } from "../Mirabase/SpaceDescription";

const CREDENTIAL = "mirabaseApi";

/** A page of the change feed holds at most this many events. */
const PAGE_LIMIT = 100;
/** One poll reads at most this many pages; the rest waits for the next poll, from the saved cursor. */
const MAX_PAGES = 10;
/** Stop reading pages when less than this much of n8n's poll budget is left. */
const BUDGET_MARGIN_MS = 10_000;

/** The kinds of change the feed always has. */
const CONTENT_OPS = ["create", "update", "move", "delete", "restore"] as const;

/** What a poll keeps between runs, in the node's static data. */
interface Saved {
  /** Where the next poll reads from. */
  cursor?: string;
  /** The Space the cursor belongs to; a cursor is not moved to another Space. */
  space?: string;
  /** The highest `seq` already emitted: a page read again after a failed poll is not emitted twice. */
  lastSeq?: number;
}

interface Change extends IDataObject {
  seq: number;
  op: string;
}

interface Feed {
  data?: Change[];
  cursor: string;
  has_more?: boolean;
}

export class MirabaseTrigger implements INodeType {
  description: INodeTypeDescription = {
    displayName: "Mirabase Trigger",
    name: "mirabaseTrigger",
    icon: "file:mirabase.svg",
    group: ["trigger"],
    version: 1,
    subtitle: '={{"Changes in " + ($parameter["space"].cachedResultName || $parameter["space"].value)}}',
    description: "Starts the workflow when a file in a Mirabase Space is created, updated, moved, deleted or restored",
    defaults: { name: "Mirabase Trigger" },
    polling: true,
    inputs: [],
    outputs: [NodeConnectionTypes.Main],
    credentials: [{ name: CREDENTIAL, required: true }],
    properties: [
      {
        displayName:
          "Checks the Space's change feed at the times set below and starts the workflow once for each change since the last check. The first check after activation only notes where the feed stands.",
        name: "notice",
        type: "notice",
        default: "",
      },
      spaceLocator({}),
      {
        displayName: "Events",
        name: "events",
        type: "multiOptions",
        options: [
          { name: "Create", value: "create", description: "A new file" },
          { name: "Delete", value: "delete", description: "A file moved to the trash" },
          { name: "Move", value: "move", description: "A file given a new path" },
          { name: "Restore", value: "restore", description: "A file brought back from the trash" },
          { name: "Update", value: "update", description: "A new version of a file" },
        ],
        default: [...CONTENT_OPS],
        required: true,
        description: "Which changes start the workflow",
      },
      {
        displayName: "Options",
        name: "options",
        type: "collection",
        placeholder: "Add Option",
        default: {},
        options: [
          {
            displayName: "Ignore This Key's Own Changes",
            name: "excludeOwn",
            type: "boolean",
            default: true,
            description:
              "Whether to leave out changes made with this credential's key, so a workflow that writes to the Space does not start itself again. Give each workflow a key of its own.",
          },
          {
            displayName: "Path",
            name: "path",
            type: "string",
            default: "",
            placeholder: "/decisions",
            description: "Only changes to files under this folder, or to this file",
          },
        ],
      },
    ],
  };

  methods = {
    listSearch: { searchSpaces },
  };

  async poll(this: IPollFunctions): Promise<INodeExecutionData[][] | null> {
    const credentials = await this.getCredentials(CREDENTIAL);
    const baseURL = String(credentials.baseUrl ?? "").replace(/\/+$/, "");
    const space = spaceOf(this);
    const events = new Set(this.getNodeParameter("events", []) as string[]);
    if (events.size === 0) throw new NodeOperationError(this.getNode(), "Choose at least one event.");
    const options = this.getNodeParameter("options", {}) as { excludeOwn?: boolean; path?: string };
    const excludeOwn = options.excludeOwn ?? true;
    const folder = normalizeFolder(options.path);
    const manual = this.getMode() === "manual";

    const saved = this.getWorkflowStaticData("node") as Saved;
    if (saved.space !== space) {
      delete saved.cursor;
      delete saved.lastSeq;
      saved.space = space;
    }

    const read = async (cursor: string | undefined): Promise<Feed> => {
      try {
        return (await this.helpers.httpRequestWithAuthentication.call(this, CREDENTIAL, {
          method: "GET",
          baseURL,
          url: `/v2/spaces/${encodeURIComponent(space)}/changes`,
          qs: { limit: PAGE_LIMIT, wait: 0, ...(cursor ? { cursor } : {}), ...(excludeOwn ? { exclude_actor: "me" } : {}) },
          json: true,
        })) as Feed;
      } catch (error) {
        throw apiError(this, error, 0);
      }
    };

    // No cursor yet: the feed starts from now, so the first check only notes where it stands.
    if (saved.cursor === undefined) {
      saved.cursor = (await read(undefined)).cursor;
      if (manual) throw new NodeOperationError(this.getNode(), NOTHING_YET, { description: NOTHING_YET_HINT });
      return null;
    }

    const found: Change[] = [];
    const started = Date.now();
    const budget = this.getPollBudgetMs();
    for (let page = 0; page < MAX_PAGES; page += 1) {
      let feed: Feed;
      try {
        feed = await read(saved.cursor);
      } catch (error) {
        if (!isExpired(error)) throw error;
        // The feed keeps 90 days. Changes since the saved cursor can no longer be listed: start again from now and
        // say so once, so the workflow can resync from the Space's file list.
        const now = await read(undefined);
        saved.cursor = now.cursor;
        delete saved.lastSeq;
        return [[{ json: { op: "cursor_expired", space_id: space, message: CURSOR_EXPIRED } }]];
      }
      for (const change of feed.data ?? []) {
        if (saved.lastSeq !== undefined && change.seq <= saved.lastSeq) continue;
        saved.lastSeq = change.seq;
        if (!events.has(change.op)) continue;
        if (folder !== undefined && !under(change.path, folder)) continue;
        found.push(change);
      }
      saved.cursor = feed.cursor;
      if (feed.has_more !== true) break;
      if (budget - (Date.now() - started) < BUDGET_MARGIN_MS) break;
    }

    if (found.length === 0) {
      if (manual) throw new NodeOperationError(this.getNode(), NOTHING_YET, { description: NOTHING_YET_HINT });
      return null;
    }
    return [found.map((change) => ({ json: { ...change, space_id: space } }))];
  }
}

const NOTHING_YET = "No change in the Space since the last check";
const NOTHING_YET_HINT = "Change a file in the Space, then fetch again. An active workflow starts on its own at the times set above.";

const CURSOR_EXPIRED =
  "The change feed no longer has the changes since the last check (it keeps 90 days). Changes made meanwhile were not delivered: read the Space's file list to catch up. Checks continue from now.";

function spaceOf(fns: IPollFunctions): string {
  const raw = fns.getNodeParameter("space", "default", { extractValue: true }) as unknown;
  const value = typeof raw === "object" && raw !== null ? (raw as { value?: unknown }).value : raw;
  const space = String(value ?? "").trim();
  if (space === "") throw new NodeOperationError(fns.getNode(), "Space is empty: give a Space id, ext:<external id>, or default.");
  return space;
}

function normalizeFolder(path: string | undefined): string | undefined {
  const trimmed = path?.trim() ?? "";
  if (trimmed === "" || trimmed === "/") return undefined;
  return `/${trimmed.replace(/^\/+|\/+$/g, "")}`;
}

/** Whether a change's path is the folder itself or under it. A change with no path (moved out of reach) is not. */
function under(path: unknown, folder: string): boolean {
  if (typeof path !== "string") return false;
  return path === folder || path.startsWith(`${folder}/`);
}

function isExpired(error: unknown): boolean {
  return error instanceof NodeApiError && error.httpCode === "410" && String(error.description ?? "").includes("cursor_expired");
}
