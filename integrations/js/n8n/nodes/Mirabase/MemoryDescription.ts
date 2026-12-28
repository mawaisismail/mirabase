import type { INodeProperties } from "n8n-workflow";

import { spaceLocator } from "./SpaceDescription";

const forMemory = (operation: string[]) => ({ show: { resource: ["memory"], operation } });

export const memoryOperations: INodeProperties[] = [
  {
    displayName: "Operation",
    name: "operation",
    type: "options",
    noDataExpression: true,
    displayOptions: { show: { resource: ["memory"] } },
    options: [
      { name: "Create", value: "create", action: "Create a memory", description: "Remember a preference, decision or fact" },
      { name: "List", value: "list", action: "List memories", description: "List memories, newest first" },
      {
        name: "Forget",
        value: "forget",
        action: "Forget a memory",
        description:
          "Hide a memory from every read at once. A project or agent memory can be restored for 30 days, unless you erase it; an account memory is always erased for good",
      },
    ],
    default: "create",
  },
];

export const memoryFields: INodeProperties[] = [
  {
    displayName: "Scope",
    name: "scope",
    type: "options",
    options: [
      { name: "Project", value: "project", description: "Shared by everyone who works in the Space" },
      { name: "Agent", value: "agent", description: "This key's own memory in the Space" },
      { name: "Account", value: "account", description: "About the account's person, across Spaces" },
    ],
    default: "project",
    displayOptions: forMemory(["create"]),
  },
  spaceLocator({ show: { resource: ["memory"], operation: ["create"], scope: ["project", "agent"] } }),
  {
    displayName: "Kind",
    name: "kind",
    type: "options",
    options: [
      { name: "Preference", value: "preference" },
      { name: "Decision", value: "decision" },
      { name: "Progress", value: "progress" },
    ],
    default: "preference",
    displayOptions: { show: { resource: ["memory"], operation: ["create"], scope: ["project", "agent"] } },
  },
  {
    displayName: "Kind",
    name: "kind",
    type: "options",
    options: [
      { name: "Commitment", value: "commitment" },
      { name: "Episode Summary", value: "episode_summary" },
      { name: "Fact", value: "fact" },
      { name: "Person", value: "person" },
      { name: "Preference", value: "preference" },
      { name: "Project", value: "project" },
      { name: "Role", value: "role" },
    ],
    default: "preference",
    displayOptions: { show: { resource: ["memory"], operation: ["create"], scope: ["account"] } },
  },
  {
    displayName: "Text",
    name: "text",
    type: "string",
    typeOptions: { rows: 3 },
    default: "",
    required: true,
    displayOptions: forMemory(["create"]),
    description: "The memory itself, 1 to 2000 characters",
  },
  {
    displayName: "Options",
    name: "memoryOptions",
    type: "collection",
    placeholder: "Add Option",
    default: {},
    displayOptions: forMemory(["create"]),
    options: [
      {
        displayName: "Applies When",
        name: "appliesWhen",
        type: "string",
        default: "",
        placeholder: "book a restaurant, plan a trip",
        description: "Situations the memory matters in, separated by commas: up to 24, each up to 60 characters",
      },
      {
        displayName: "Pinned",
        name: "pinned",
        type: "boolean",
        default: false,
        description: "Whether to pin the memory, so memory reads list it first. Not for account memory.",
      },
    ],
  },
  {
    displayName: "Memory ID",
    name: "memoryId",
    type: "string",
    default: "",
    required: true,
    displayOptions: forMemory(["forget"]),
  },
  {
    displayName: "Mode",
    name: "mode",
    type: "options",
    options: [
      {
        name: "Forget",
        value: "forget",
        description: "Hide it from every read; a project or agent memory can be restored for 30 days, an account memory is erased for good",
      },
      { name: "Erase", value: "erase", description: "Remove it for good" },
    ],
    default: "forget",
    displayOptions: forMemory(["forget"]),
  },
  {
    displayName: "Filters",
    name: "memoryFilters",
    type: "collection",
    placeholder: "Add Filter",
    default: {},
    displayOptions: forMemory(["list"]),
    options: [
      {
        displayName: "Scope",
        name: "scope",
        type: "options",
        options: [
          { name: "Project", value: "project" },
          { name: "Agent", value: "agent" },
          { name: "Account", value: "account" },
        ],
        default: "project",
      },
      {
        displayName: "Space",
        name: "space",
        type: "string",
        default: "",
        description: "Only this Space: a Space ID, ext:&lt;external ID&gt;, or default. Account memory is then left out.",
      },
      {
        displayName: "Status",
        name: "status",
        type: "options",
        options: [
          { name: "Candidate", value: "candidate" },
          { name: "Confirmed", value: "confirmed" },
          { name: "Rejected", value: "rejected" },
          { name: "Superseded", value: "superseded" },
          { name: "Forgotten", value: "forgotten" },
        ],
        default: "confirmed",
        description: "Without it, candidate and confirmed memories are listed",
      },
      {
        displayName: "Kind",
        name: "kind",
        type: "string",
        default: "",
        placeholder: "preference",
      },
      {
        displayName: "Entry ID",
        name: "entryId",
        type: "string",
        default: "",
        description: "Only memories from this Entry, such as a stored conversation's entry_id",
      },
      {
        displayName: "Text Contains",
        name: "q",
        type: "string",
        default: "",
        description: "Only memories whose text contains this, ignoring case. To find memories by meaning, use Retrieval.",
      },
    ],
  },
  {
    displayName: "Return All",
    name: "returnAll",
    type: "boolean",
    default: false,
    displayOptions: forMemory(["list"]),
    description: "Whether to return all results or only up to a given limit",
  },
  {
    displayName: "Limit",
    name: "limit",
    type: "number",
    typeOptions: { minValue: 1 },
    default: 50,
    displayOptions: { show: { resource: ["memory"], operation: ["list"], returnAll: [false] } },
    description: "Max number of results to return",
  },
];
