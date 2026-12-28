import type { IDisplayOptions, INodeProperties } from "n8n-workflow";

/**
 * The Space a File, Conversation or Memory operation works in: picked from the Spaces the key can see, or typed as a
 * Space ID, `ext:<external id>` or `default`.
 */
export function spaceLocator(displayOptions: IDisplayOptions): INodeProperties {
  return {
    displayName: "Space",
    name: "space",
    type: "resourceLocator",
    default: { mode: "id", value: "default" },
    required: true,
    displayOptions,
    description: "The Space to work in. By ID takes a Space ID, ext:&lt;external ID&gt;, or default for your default Space.",
    modes: [
      {
        displayName: "From List",
        name: "list",
        type: "list",
        typeOptions: { searchListMethod: "searchSpaces", searchable: true },
      },
      {
        displayName: "By ID",
        name: "id",
        type: "string",
        placeholder: "default",
      },
    ],
  };
}

const forSpace = (operation: string[]) => ({ show: { resource: ["space"], operation } });

export const spaceOperations: INodeProperties[] = [
  {
    displayName: "Operation",
    name: "operation",
    type: "options",
    noDataExpression: true,
    displayOptions: { show: { resource: ["space"] } },
    options: [
      { name: "List", value: "list", action: "List spaces", description: "List the Spaces the key can see" },
      { name: "Create", value: "create", action: "Create a space", description: "Create a Space" },
      {
        name: "Find by External ID",
        value: "findByExternalId",
        action: "Find a space by external ID",
        description: "Find the Space that carries your own ID for it, such as a user ID. Returns no item when there is none.",
      },
    ],
    default: "list",
  },
];

export const spaceFields: INodeProperties[] = [
  {
    displayName: "Name",
    name: "name",
    type: "string",
    default: "",
    required: true,
    displayOptions: forSpace(["create"]),
    description: "The Space's name",
  },
  {
    displayName: "Options",
    name: "spaceOptions",
    type: "collection",
    placeholder: "Add Option",
    default: {},
    displayOptions: forSpace(["create"]),
    options: [
      {
        displayName: "Description",
        name: "description",
        type: "string",
        default: "",
        description: "What the Space holds",
      },
      {
        displayName: "External ID",
        name: "externalId",
        type: "string",
        default: "",
        description: "Your own ID for the Space, such as a user ID. Anywhere a Space ID goes, ext:&lt;external ID&gt; then names it.",
      },
    ],
  },
  {
    displayName: "External ID",
    name: "externalId",
    type: "string",
    default: "",
    required: true,
    displayOptions: forSpace(["findByExternalId"]),
    description: "Your own ID for the Space, such as a user ID",
  },
  {
    displayName: "Return All",
    name: "returnAll",
    type: "boolean",
    default: false,
    displayOptions: forSpace(["list"]),
    description: "Whether to return all results or only up to a given limit",
  },
  {
    displayName: "Limit",
    name: "limit",
    type: "number",
    typeOptions: { minValue: 1 },
    default: 50,
    displayOptions: { show: { resource: ["space"], operation: ["list"], returnAll: [false] } },
    description: "Max number of results to return",
  },
];
