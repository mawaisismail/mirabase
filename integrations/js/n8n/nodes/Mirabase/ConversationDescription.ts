import type { INodeProperties } from "n8n-workflow";

import { spaceLocator } from "./SpaceDescription";

const forStore = { show: { resource: ["conversation"], operation: ["store"] } };

export const conversationOperations: INodeProperties[] = [
  {
    displayName: "Operation",
    name: "operation",
    type: "options",
    noDataExpression: true,
    displayOptions: { show: { resource: ["conversation"] } },
    options: [
      {
        name: "Store",
        value: "store",
        action: "Store conversation turns",
        description: "Store a batch of chat turns in a Space; Mirabase distills memories from them afterwards",
      },
    ],
    default: "store",
  },
];

export const conversationFields: INodeProperties[] = [
  spaceLocator(forStore),
  {
    displayName: "Session ID",
    name: "sessionId",
    type: "string",
    default: "",
    required: true,
    displayOptions: forStore,
    placeholder: "slack-C0123-1700000000.000100",
    description: "Your ID for the conversation, such as a chat or thread ID. Batches with the same ID belong to one conversation.",
  },
  {
    displayName: "Messages From",
    name: "messagesInput",
    type: "options",
    options: [
      { name: "Fields Below", value: "fields", description: "Enter each message as a role and its content" },
      { name: "JSON", value: "json", description: "A JSON array of { role, content } messages, as chat APIs write them" },
    ],
    default: "fields",
    displayOptions: forStore,
  },
  {
    displayName: "Messages",
    name: "messagesUi",
    type: "fixedCollection",
    typeOptions: { multipleValues: true, sortable: true },
    placeholder: "Add Message",
    default: {},
    displayOptions: { show: { resource: ["conversation"], operation: ["store"], messagesInput: ["fields"] } },
    options: [
      {
        displayName: "Message",
        name: "message",
        values: [
          {
            displayName: "Role",
            name: "role",
            type: "options",
            options: [
              { name: "User", value: "user" },
              { name: "Assistant", value: "assistant" },
              { name: "System", value: "system" },
              { name: "Tool", value: "tool" },
            ],
            default: "user",
          },
          {
            displayName: "Content",
            name: "content",
            type: "string",
            typeOptions: { rows: 3 },
            default: "",
          },
        ],
      },
    ],
  },
  {
    displayName: "Messages (JSON)",
    name: "messagesJson",
    type: "json",
    default: '[\n  { "role": "user", "content": "" }\n]',
    displayOptions: { show: { resource: ["conversation"], operation: ["store"], messagesInput: ["json"] } },
    description: "The messages in the order they were said: 1 to 1000",
  },
  {
    displayName: "Options",
    name: "conversationOptions",
    type: "collection",
    placeholder: "Add Option",
    default: {},
    displayOptions: forStore,
    options: [
      {
        displayName: "Title",
        name: "title",
        type: "string",
        default: "",
        description: "A title for the stored conversation",
      },
      {
        displayName: "Memory Instructions",
        name: "memoryInstructions",
        type: "string",
        typeOptions: { rows: 2 },
        default: "",
        description: "What to remember from this conversation, and what to leave out",
      },
      {
        displayName: "Memory Language",
        name: "memoryOutputLanguage",
        type: "string",
        default: "",
        placeholder: "en",
        description: "The language to write the distilled memories in",
      },
      {
        displayName: "Skip Memories",
        name: "memoryExclude",
        type: "boolean",
        default: false,
        description: "Whether to store the conversation without distilling memories from it",
      },
      {
        displayName: "Redact Secrets",
        name: "redactSecrets",
        type: "boolean",
        default: false,
        description: "Whether to mask text that looks like a credential before the messages are stored",
      },
      {
        displayName: "Wait (Seconds)",
        name: "waitSeconds",
        type: "number",
        typeOptions: { minValue: 0, maxValue: 30 },
        default: 0,
        description:
          "Hold the response up to this many seconds while the conversation is processed, until it can be searched: at most 10, or 30 with Wait for Memories. 0 returns at once.",
      },
      {
        displayName: "Wait for Memories",
        name: "waitForMemories",
        type: "boolean",
        default: false,
        description:
          "Whether to wait until the memories are distilled, not only until the conversation can be searched. Without Wait (Seconds), it waits up to 30 seconds.",
      },
    ],
  },
];
