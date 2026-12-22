import type { IAuthenticateGeneric, ICredentialTestRequest, ICredentialType, INodeProperties } from "n8n-workflow";

/** An API key and the address of the Mirabase API it belongs to: Mirabase Cloud, or a self-hosted engine. */
export class MirabaseApi implements ICredentialType {
  name = "mirabaseApi";

  displayName = "Mirabase API";

  icon = "file:mirabase.svg" as const;

  documentationUrl = "https://github.com/mirabase/mirabase/tree/main/integrations/js/n8n#credentials";

  properties: INodeProperties[] = [
    {
      displayName: "API Key",
      name: "apiKey",
      type: "string",
      typeOptions: { password: true },
      default: "",
      required: true,
      description: "A Mirabase API key. Give each workflow a key of its own, so its writes are recorded under its name.",
    },
    {
      displayName: "Base URL",
      name: "baseUrl",
      type: "string",
      default: "https://api.mirabase.io",
      required: true,
      description: "Mirabase Cloud by default. For a self-hosted engine, its address, such as http://127.0.0.1:4010.",
    },
  ];

  authenticate: IAuthenticateGeneric = {
    type: "generic",
    properties: {
      headers: {
        Authorization: "=Bearer {{$credentials.apiKey}}",
      },
    },
  };

  test: ICredentialTestRequest = {
    request: {
      baseURL: '={{$credentials.baseUrl.replace(/\\/+$/, "")}}',
      url: "/v2/whoami",
    },
  };
}
