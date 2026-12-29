import type { INodeProperties } from "n8n-workflow";

import { REQUEST_LIMITS } from "./shared/limits";

const forRetrieval = (operation: string[]) => ({ show: { resource: ["retrieval"], operation } });

export const retrievalOperations: INodeProperties[] = [
  {
    displayName: "Operation",
    name: "operation",
    type: "options",
    noDataExpression: true,
    displayOptions: { show: { resource: ["retrieval"] } },
    options: [
      {
        name: "Search",
        value: "search",
        action: "Search files and knowledge",
        description: "Find passages by meaning, best first, each with its citation and source file",
      },
      {
        name: "Context Pack",
        value: "context",
        action: "Get cited context for a task",
        description: "Compile cited context for a task, within a token budget, to put in a model's prompt",
      },
      {
        name: "Answer",
        value: "answer",
        action: "Answer a question with citations",
        description: "Answer from the Space's files and memories, with the citations the answer rests on",
      },
    ],
    default: "search",
  },
];

export const retrievalFields: INodeProperties[] = [
  {
    displayName: "Spaces",
    name: "spaces",
    type: "string",
    default: "default",
    displayOptions: { show: { resource: ["retrieval"] } },
    description: "Space IDs to read, separated by commas. Use default for your default Space.",
  },
  {
    displayName: "Query",
    name: "query",
    type: "string",
    default: "",
    required: true,
    displayOptions: forRetrieval(["search"]),
    description: `What to look for, in natural language or keywords. A longer text is cut to its last ${REQUEST_LIMITS.searchQueryChars} characters.`,
  },
  {
    displayName: "Task",
    name: "task",
    type: "string",
    typeOptions: { rows: 3 },
    default: "",
    required: true,
    displayOptions: forRetrieval(["context"]),
    description: `What the context is for. A longer text is cut to its last ${REQUEST_LIMITS.contextTaskChars} characters.`,
  },
  {
    displayName: "Question",
    name: "question",
    type: "string",
    typeOptions: { rows: 3 },
    default: "",
    required: true,
    displayOptions: forRetrieval(["answer"]),
    description: `The question to answer. A longer text is cut to its last ${REQUEST_LIMITS.answerQuestionChars} characters.`,
  },
  {
    displayName: "Options",
    name: "searchOptions",
    type: "collection",
    placeholder: "Add Option",
    default: {},
    displayOptions: forRetrieval(["search"]),
    options: [
      {
        displayName: "Limit",
        name: "limit",
        type: "number",
        typeOptions: { minValue: 1, maxValue: 50 },
        default: 10,
        description: "Max number of results to return",
      },
      {
        displayName: "Folder or File",
        name: "path",
        type: "string",
        default: "",
        placeholder: "/notes",
        description: "Only search under this folder, or in this one file",
      },
      {
        displayName: "Include Memories",
        name: "includeMemory",
        type: "boolean",
        default: false,
        description: "Whether to search memories too, not only files",
      },
    ],
  },
  {
    displayName: "Options",
    name: "contextOptions",
    type: "collection",
    placeholder: "Add Option",
    default: {},
    displayOptions: forRetrieval(["context"]),
    options: [
      {
        displayName: "Budget (Tokens)",
        name: "budgetTokens",
        type: "number",
        typeOptions: { minValue: 500, maxValue: 16000 },
        default: 4000,
        description: "How many tokens the pack may take",
      },
      {
        displayName: "Purpose",
        name: "purpose",
        type: "options",
        options: [
          { name: "Audit", value: "audit" },
          { name: "Coding", value: "coding" },
          { name: "Research", value: "research" },
          { name: "Task", value: "task" },
        ],
        default: "task",
        description: "What the context is for, which decides how the budget is shared between sources",
      },
    ],
  },
  {
    displayName: "Options",
    name: "answerOptions",
    type: "collection",
    placeholder: "Add Option",
    default: {},
    displayOptions: forRetrieval(["answer"]),
    options: [
      {
        displayName: "Answer Language",
        name: "outputLanguage",
        type: "string",
        default: "",
        placeholder: "en",
        description: "A language tag such as en or zh-CN. Changes only the language of the answer.",
      },
    ],
  },
];
