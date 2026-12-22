/**
 * Where people use AI, and how each one connects to Mirabase: one table both editions read (the host picker in the
 * console, an edition's own first-run flow). Per host: the MCP address, how it signs in, what it needs, the
 * steps, a deep link where the host has one, and where the sign-in returns to.
 *
 * Nothing here claims what a vendor's own screens say beyond what `docs/mcp.md` (Hosted chat apps) and the README state.
 * Menu labels are kept generic. `checkedOn` is the day a person compared a host's steps with the vendor's pages; it is set
 * only after that was done, and the console says nothing about a comparison without it. Hosts whose menus still wait for
 * that comparison carry `manualCheck`.
 */

import type { Language } from "./i18n.ts"

/** A host's text in each of the console's languages. */
export type LocalText = { readonly [language in Language]: string }

/** A host's text in a language. */
export function localText(text: LocalText, language: Language): string {
  return text[language]
}
export type ConnectClientId = "claude" | "chatgpt" | "claude-code" | "cursor" | "vscode" | "codex" | "windsurf" | "other" | "api"
export const CONNECT_CLIENT_IDS: readonly ConnectClientId[] = ["claude", "chatgpt", "claude-code", "cursor", "vscode", "codex", "windsurf", "other", "api"]
/** The clients an agent runs in: every tile but `api`, which is for an application of your own. */
export const AGENT_CLIENT_IDS: readonly ConnectClientId[] = CONNECT_CLIENT_IDS.filter((id) => id !== "api")

/** Mirabase Cloud signs in (OAuth) where the host can; a self-hosted engine has no sign-in and takes an API key. */
export type ConnectMode = "cloud" | "self-hosted"
export type ConnectAuth = "oauth" | "key" | "unsupported"

/** Mirabase Cloud's API host; the console a CLI serves can point at it with a Cloud key, or at any self-hosted engine. */
const CLOUD_API_HOST = "api.mirabase.io"

/** The mode for an engine's address: Mirabase Cloud's API signs in, any other engine is self-hosted. */
export function connectModeOf(apiUrl: string): ConnectMode {
  try { return new URL(apiUrl).hostname === CLOUD_API_HOST ? "cloud" : "self-hosted" } catch { return "self-hosted" }
}

export type ConnectClient = {
  readonly id: ConnectClientId
  readonly name: LocalText
  /** The line under the tile's name. */
  readonly hint: LocalText
  readonly auth: Readonly<Record<ConnectMode, ConnectAuth>>
  /** What the host itself needs (a plan, a mode), said honestly. */
  readonly requirements: readonly LocalText[]
  /**
   * Where the sign-in comes back to, for the consent page to check a console-started connection against: a host name,
   * `loopback` (a local port) or the host's own address scheme.
   */
  readonly returnsTo: readonly string[]
  /** The day a person compared the steps with the vendor's pages; unset until then (and for tiles that name no vendor). */
  readonly checkedOn?: string
  /** Menu labels are not verified against the vendor's current screens: a person compares them before release. */
  readonly manualCheck: boolean
  readonly steps: (url: string, mode: ConnectMode) => readonly LocalText[]
  /**
   * The steps once the console has made a key for this client: where the setup with the key goes, and how to check it.
   * Absent where the client cannot send a key (ChatGPT).
   */
  readonly keySteps?: (url: string) => readonly LocalText[]
  /** A command to paste. */
  readonly command?: (url: string, mode: ConnectMode) => string | undefined
  /** A one-click install link to an MCP address; keyless, so Cloud only. */
  readonly link?: (url: string) => { readonly href: string; readonly label: LocalText } | undefined
}

/** The MCP address of an API origin. */
export function mcpAddress(apiUrl: string): string {
  return `${apiUrl.replace(/\/+$/u, "")}/mcp`
}

/** The keyless Cursor install link to an MCP address: its `config` is the base64 of `{"url": <address>}`. */
function cursorLinkTo(address: string): string {
  const config = btoa(JSON.stringify({ url: address }))
  return `https://cursor.com/en/install-mcp?name=mirabase&config=${config}`
}

/** The keyless VS Code install link to an MCP address: its `config` is the URL-encoded JSON of the server entry. */
function vscodeLinkTo(address: string): string {
  const config = encodeURIComponent(JSON.stringify({ type: "http", url: address }))
  return `https://insiders.vscode.dev/redirect/mcp/install?name=mirabase&config=${config}`
}

/** The keyless Cursor install link of an API origin's MCP address. */
export function cursorInstallLink(apiUrl: string): string {
  return cursorLinkTo(mcpAddress(apiUrl))
}

/** The keyless VS Code install link of an API origin's MCP address. */
export function vscodeInstallLink(apiUrl: string): string {
  return vscodeLinkTo(mcpAddress(apiUrl))
}

const KEY_STEP: LocalText = {
  en: "Make an agent key in the console (API keys) with the access the tool needs, and keep it out of chats and shared files.",
  zh: "在控制台（API Key）里建一把 Agent 用的 Key，权限只给这个工具要用的，不要放进聊天或共享文件。",
  es: "Crea una clave de agente en la consola (API keys) con el acceso que necesita la herramienta, y no la pongas en chats ni archivos compartidos.",
}

export const CONNECT_CLIENTS: readonly ConnectClient[] = [
  {
    id: "claude",
    name: { en: "Claude", zh: "Claude", es: "Claude" },
    hint: { en: "Web and desktop app", zh: "网页版和桌面版", es: "Aplicación web y de escritorio" },
    auth: { cloud: "oauth", "self-hosted": "key" },
    requirements: [
      { en: "The free plan allows one custom connector. On Team or Enterprise an Owner adds it in the organization settings.", zh: "免费版只能添加一个自定义连接器；Team 或 Enterprise 版由 Owner 在组织设置中添加。", es: "El plan gratuito permite un conector personalizado. En Team o Enterprise, lo añade un Owner en los ajustes de la organización." },
      { en: "Claude connects from Anthropic's servers, so a self-hosted engine must be on a public https address.", zh: "Claude 从 Anthropic 的服务器发起连接，自托管的引擎必须有公网 https 地址。", es: "Claude se conecta desde los servidores de Anthropic, así que un motor autoalojado necesita una dirección https pública." },
    ],
    returnsTo: ["claude.ai"],
    manualCheck: true,
    steps: (url, mode) => mode === "cloud"
      ? [
        { en: "Open Claude's connector settings and add a custom connector.", zh: "打开 Claude 的连接器设置，添加自定义连接器。", es: "Abre los ajustes de conectores de Claude y añade un conector personalizado." },
        { en: `Name it Mirabase and paste ${url}. Leave the advanced settings empty: no API key is needed.`, zh: `名称填 Mirabase，粘贴 ${url}。高级设置留空，不需要 Key。`, es: `Llámalo Mirabase y pega ${url}. Deja vacíos los ajustes avanzados: no hace falta ninguna API key.` },
        { en: "Connect it, then approve on the Mirabase page that opens; select Save, or Claude can search but cannot save anything.", zh: "点连接，在打开的 Mirabase 页面上批准；勾上“保存”，否则 Claude 只能检索，记不住内容。", es: "Conéctalo y aprueba en la página de Mirabase que se abre; selecciona Guardar, o Claude podrá buscar, pero no guardar nada." },
      ]
      : [
        { en: `Add a custom connector with ${url} (your engine's public https address plus /mcp/lean).`, zh: `添加自定义连接器，地址填 ${url}（你的引擎公网 https 地址加 /mcp/lean）。`, es: `Añade un conector personalizado con ${url} (la dirección https pública de tu motor más /mcp/lean).` },
        { en: "Choose the API key sign-in method and paste an agent key, or add an Authorization: Bearer header.", zh: "认证方式选 API Key 并粘贴 Agent Key，或自己加 Authorization: Bearer 请求头。", es: "Elige el método de inicio de sesión con API key y pega una clave de agente, o añade un encabezado Authorization: Bearer." },
      ],
    keySteps: (url) => [
      { en: `Open Claude's connector settings and add a custom connector named Mirabase with the address ${url}.`, zh: `打开 Claude 的连接器设置，添加名为 Mirabase 的自定义连接器，地址填 ${url}。`, es: `Abre los ajustes de conectores de Claude y añade un conector personalizado llamado Mirabase con la dirección ${url}.` },
      { en: "Choose the API key sign-in method and paste the key. If the dialog does not offer it, add the header Authorization with the value Bearer and the key.", zh: "认证方式选 API Key 并粘贴 Key；对话框没有这一项时，添加请求头 Authorization，值为 Bearer 加 Key。", es: "Elige el método de inicio de sesión con API key y pega la clave. Si el cuadro de diálogo no lo ofrece, añade el encabezado Authorization con el valor Bearer seguido de la clave." },
    ],
  },
  {
    id: "chatgpt",
    name: { en: "ChatGPT", zh: "ChatGPT", es: "ChatGPT" },
    hint: { en: "Needs developer mode", zh: "需要开启开发者模式", es: "Requiere el modo de desarrollador" },
    auth: { cloud: "oauth", "self-hosted": "unsupported" },
    requirements: [
      { en: "Developer mode is not on every ChatGPT plan, and it asks you to confirm each save.", zh: "并非所有 ChatGPT 套餐都提供开发者模式，而且每次保存都要你确认。", es: "El modo de desarrollador no está en todos los planes de ChatGPT, y te pide confirmar cada guardado." },
      { en: "ChatGPT signs in with OAuth and cannot send an API key, so it cannot connect to a self-hosted engine.", zh: "ChatGPT 只能用 OAuth 登录、不能发送 API Key，所以连不上自托管的引擎。", es: "ChatGPT inicia sesión con OAuth y no puede enviar una API key, así que no puede conectarse a un motor autoalojado." },
    ],
    returnsTo: ["chatgpt.com"],
    manualCheck: true,
    steps: (url, mode) => mode === "cloud"
      ? [
        { en: "Turn on developer mode in ChatGPT's settings, if your plan has it.", zh: "如果你的套餐有，先在 ChatGPT 设置里开启开发者模式。", es: "Activa el modo de desarrollador en los ajustes de ChatGPT, si tu plan lo incluye." },
        { en: `Add a new connector with the address ${url} and OAuth as the sign-in method.`, zh: `新建连接器，地址填 ${url}，认证方式选 OAuth。`, es: `Añade un conector nuevo con la dirección ${url} y OAuth como método de inicio de sesión.` },
        { en: "Connect it and approve on the Mirabase page that opens.", zh: "点连接，在打开的 Mirabase 页面上批准。", es: "Conéctalo y aprueba en la página de Mirabase que se abre." },
      ]
      : [{ en: "Use the REST API, an SDK, or a client that sends request headers.", zh: "请改用 REST API、SDK 或能发请求头的客户端。", es: "Usa la API REST, un SDK o un cliente que envíe encabezados de solicitud." }],
  },
  {
    id: "claude-code",
    name: { en: "Claude Code", zh: "Claude Code", es: "Claude Code" },
    hint: { en: "One command", zh: "一条命令", es: "Un comando" },
    auth: { cloud: "oauth", "self-hosted": "key" },
    requirements: [{ en: "Add it for your user (--scope user), or it exists only in the current project.", zh: "加到用户范围（--scope user），否则只在当前项目里有。", es: "Añádelo para tu usuario (--scope user); si no, solo existe en el proyecto actual." }],
    returnsTo: ["loopback"],
    manualCheck: false,
    command: (url, mode) => mode === "cloud"
      ? `claude mcp add --transport http --scope user mirabase ${url}`
      : `claude mcp add --transport http --scope user mirabase ${url} --header "Authorization: Bearer $AGENT_KEY"`,
    steps: (_url, mode) => mode === "cloud"
      ? [
        { en: "Run the command in a terminal.", zh: "在终端运行下面的命令。", es: "Ejecuta el comando en una terminal." },
        { en: "Start Claude Code, type /mcp, choose mirabase, then Authenticate. Approve in the browser that opens.", zh: "启动 Claude Code，输入 /mcp，选 mirabase，再点 Authenticate；在打开的浏览器里批准。", es: "Inicia Claude Code, escribe /mcp, elige mirabase y luego Authenticate. Aprueba en el navegador que se abre." },
      ]
      : [
        { en: "Export the agent key as AGENT_KEY, then run the command.", zh: "先把 Agent Key 导出为 AGENT_KEY，再运行下面的命令。", es: "Exporta la clave de agente como AGENT_KEY y luego ejecuta el comando." },
        { en: "Start Claude Code and type /mcp to check that mirabase is connected.", zh: "启动 Claude Code，输入 /mcp 确认 mirabase 已连接。", es: "Inicia Claude Code y escribe /mcp para comprobar que mirabase está conectado." },
      ],
    keySteps: () => [
      { en: "Run the command in a terminal.", zh: "在终端运行下面的命令。", es: "Ejecuta el comando en una terminal." },
      { en: "Start Claude Code and type /mcp to check that mirabase is connected.", zh: "启动 Claude Code，输入 /mcp 确认 mirabase 已连接。", es: "Inicia Claude Code y escribe /mcp para comprobar que mirabase está conectado." },
    ],
  },
  {
    id: "cursor",
    name: { en: "Cursor", zh: "Cursor", es: "Cursor" },
    hint: { en: "One-click add", zh: "一键添加", es: "Añadir con un clic" },
    auth: { cloud: "oauth", "self-hosted": "key" },
    requirements: [{ en: "If you add it by hand, add the entry under mcpServers in ~/.cursor/mcp.json and keep your other servers.", zh: "手动添加时，把这一项加到 ~/.cursor/mcp.json 的 mcpServers 下，保留其他服务。", es: "Si lo añades a mano, pon la entrada en mcpServers de ~/.cursor/mcp.json y conserva tus otros servidores." }],
    returnsTo: ["cursor"],
    manualCheck: true,
    link: (url) => ({ href: cursorLinkTo(url), label: { en: "Add to Cursor", zh: "添加到 Cursor", es: "Añadir a Cursor" } }),
    steps: (url, mode) => mode === "cloud"
      ? [
        { en: "Use the add button below, or add this entry by hand and restart Cursor.", zh: "点下面的添加按钮，或手动加这一项并重启 Cursor。", es: "Usa el botón de añadir de abajo, o añade esta entrada a mano y reinicia Cursor." },
        { en: `The entry is {"mcpServers": {"mirabase": {"url": "${url}"}}}.`, zh: `这一项是 {"mcpServers": {"mirabase": {"url": "${url}"}}}。`, es: `La entrada es {"mcpServers": {"mirabase": {"url": "${url}"}}}.` },
        { en: "Sign in when Cursor asks, and approve in the browser that opens.", zh: "Cursor 提示登录时登录，并在打开的浏览器里批准。", es: "Inicia sesión cuando Cursor lo pida y aprueba en el navegador que se abre." },
      ]
      : [
        KEY_STEP,
        { en: `Add ${url} under mcpServers in ~/.cursor/mcp.json with an Authorization: Bearer header, keep your other servers, and restart Cursor.`, zh: `把 ${url} 加到 ~/.cursor/mcp.json 的 mcpServers 下并带 Authorization: Bearer 请求头，保留其他服务，然后重启 Cursor。`, es: `Añade ${url} en mcpServers de ~/.cursor/mcp.json con un encabezado Authorization: Bearer, conserva tus otros servidores y reinicia Cursor.` },
      ],
    keySteps: () => [
      { en: "Add the entry below under mcpServers in ~/.cursor/mcp.json and keep your other servers.", zh: "把下面这一项加到 ~/.cursor/mcp.json 的 mcpServers 下，保留其他服务。", es: "Añade la entrada de abajo en mcpServers de ~/.cursor/mcp.json y conserva tus otros servidores." },
      { en: "Restart Cursor and check that mirabase is listed in the MCP settings.", zh: "重启 Cursor，在 MCP 设置中确认 mirabase 已列出。", es: "Reinicia Cursor y comprueba que mirabase aparece en los ajustes de MCP." },
    ],
  },
  {
    id: "vscode",
    name: { en: "VS Code", zh: "VS Code", es: "VS Code" },
    hint: { en: "One-click add", zh: "一键添加", es: "Añadir con un clic" },
    auth: { cloud: "oauth", "self-hosted": "key" },
    requirements: [{ en: "An editor with MCP support.", zh: "需要支持 MCP 的版本。", es: "Un editor compatible con MCP." }],
    returnsTo: ["vscode"],
    manualCheck: true,
    link: (url) => ({ href: vscodeLinkTo(url), label: { en: "Add to VS Code", zh: "添加到 VS Code", es: "Añadir a VS Code" } }),
    steps: (url, mode) => mode === "cloud"
      ? [
        { en: "Use the add button below.", zh: "点下面的添加按钮。", es: "Usa el botón de añadir de abajo." },
        { en: `Or add a server named mirabase of type http with the address ${url} to your MCP settings.`, zh: `或在 MCP 设置里添加名为 mirabase、类型为 http、地址为 ${url} 的服务。`, es: `O añade a tus ajustes de MCP un servidor llamado mirabase de tipo http con la dirección ${url}.` },
        { en: "Sign in when asked, and approve in the browser that opens.", zh: "提示登录时登录，并在打开的浏览器里批准。", es: "Inicia sesión cuando se te pida y aprueba en el navegador que se abre." },
      ]
      : [KEY_STEP, { en: `Add a server named mirabase of type http with the address ${url} and an Authorization: Bearer header.`, zh: `添加名为 mirabase、类型为 http、地址为 ${url} 并带 Authorization: Bearer 请求头的服务。`, es: `Añade un servidor llamado mirabase de tipo http con la dirección ${url} y un encabezado Authorization: Bearer.` }],
    keySteps: () => [
      { en: "Add the entry below under servers in your MCP settings (mcp.json) and keep your other servers.", zh: "把下面这一项加到 MCP 设置（mcp.json）的 servers 下，保留其他服务。", es: "Añade la entrada de abajo en servers de tus ajustes de MCP (mcp.json) y conserva tus otros servidores." },
      { en: "Start the server from the MCP view and check that mirabase is running.", zh: "在 MCP 视图中启动服务，确认 mirabase 正在运行。", es: "Inicia el servidor desde la vista MCP y comprueba que mirabase se está ejecutando." },
    ],
  },
  {
    id: "codex",
    name: { en: "Codex", zh: "Codex", es: "Codex" },
    hint: { en: "Two commands", zh: "两条命令", es: "Dos comandos" },
    auth: { cloud: "oauth", "self-hosted": "key" },
    requirements: [{ en: "A Codex CLI with MCP sign-in (codex mcp login). With an API key, the export line has to be in your shell profile, or a new terminal has no key.", zh: "需要支持 MCP 登录（codex mcp login）的 Codex CLI。使用 API Key 时，export 那一行要写进 shell 配置，新开的终端才有这把 Key。", es: "Una CLI de Codex con inicio de sesión MCP (codex mcp login). Con una API key, la línea export tiene que estar en el perfil de tu shell; si no, una terminal nueva no tiene la clave." }],
    returnsTo: ["loopback"],
    manualCheck: true,
    command: (url, mode) => mode === "cloud"
      ? `codex mcp add mirabase --url ${url}\ncodex mcp login mirabase`
      : `export AGENT_KEY='<your agent key>'\ncodex mcp add mirabase --url ${url} \\\n  --bearer-token-env-var AGENT_KEY\n# Add the export line to ~/.zshrc (or ~/.bashrc) so new terminals have the key.`,
    steps: (_url, mode) => mode === "cloud"
      ? [
        { en: "Run the commands in a terminal.", zh: "在终端运行下面的命令。", es: "Ejecuta los comandos en una terminal." },
        { en: "The second command opens the sign-in page; approve in the browser that opens.", zh: "第二条命令会打开登录页，在打开的浏览器里批准。", es: "El segundo comando abre la página de inicio de sesión; aprueba en el navegador que se abre." },
      ]
      : [
        KEY_STEP,
        { en: "Run the commands, and add the export line to ~/.zshrc (or ~/.bashrc).", zh: "运行下面的命令，并把 export 那一行加进 ~/.zshrc（或 ~/.bashrc）。", es: "Ejecuta los comandos y añade la línea export a ~/.zshrc (o ~/.bashrc)." },
      ],
    keySteps: () => [
      { en: "Run the commands, and add the export line to ~/.zshrc (or ~/.bashrc) so new terminals have the key.", zh: "运行下面的命令，并把 export 那一行加进 ~/.zshrc（或 ~/.bashrc），新开的终端才有这把 Key。", es: "Ejecuta los comandos y añade la línea export a ~/.zshrc (o ~/.bashrc) para que las terminales nuevas tengan la clave." },
      { en: "Start Codex and type /mcp to check that mirabase is connected.", zh: "启动 Codex，输入 /mcp 确认 mirabase 已连接。", es: "Inicia Codex y escribe /mcp para comprobar que mirabase está conectado." },
    ],
  },
  {
    id: "windsurf",
    name: { en: "Windsurf", zh: "Windsurf", es: "Windsurf" },
    hint: { en: "One config entry", zh: "一项配置", es: "Una entrada de configuración" },
    auth: { cloud: "oauth", "self-hosted": "key" },
    requirements: [{ en: "Add the entry under mcpServers in ~/.codeium/windsurf/mcp_config.json and keep your other servers. Windsurf names the address serverUrl.", zh: "把这一项加到 ~/.codeium/windsurf/mcp_config.json 的 mcpServers 下，保留其他服务。Windsurf 的地址字段名是 serverUrl。", es: "Añade la entrada en mcpServers de ~/.codeium/windsurf/mcp_config.json y conserva tus otros servidores. Windsurf llama serverUrl a la dirección." }],
    returnsTo: [],
    manualCheck: true,
    steps: (url, mode) => mode === "cloud"
      ? [
        { en: `Add the entry {"mcpServers": {"mirabase": {"serverUrl": "${url}"}}} and refresh the MCP servers.`, zh: `添加 {"mcpServers": {"mirabase": {"serverUrl": "${url}"}}} 这一项，然后刷新 MCP 服务。`, es: `Añade la entrada {"mcpServers": {"mirabase": {"serverUrl": "${url}"}}} y actualiza los servidores MCP.` },
        { en: "Sign in when Windsurf asks, and approve in the browser that opens.", zh: "Windsurf 提示登录时登录，并在打开的浏览器里批准。", es: "Inicia sesión cuando Windsurf lo pida y aprueba en el navegador que se abre." },
      ]
      : [
        KEY_STEP,
        { en: `Add ${url} as serverUrl under mcpServers with an Authorization: Bearer header, keep your other servers, and refresh the MCP servers.`, zh: `把 ${url} 作为 serverUrl 加到 mcpServers 下并带 Authorization: Bearer 请求头，保留其他服务，然后刷新 MCP 服务。`, es: `Añade ${url} como serverUrl en mcpServers con un encabezado Authorization: Bearer, conserva tus otros servidores y actualiza los servidores MCP.` },
      ],
    keySteps: () => [
      { en: "Add the entry below under mcpServers in ~/.codeium/windsurf/mcp_config.json and keep your other servers.", zh: "把下面这一项加到 ~/.codeium/windsurf/mcp_config.json 的 mcpServers 下，保留其他服务。", es: "Añade la entrada de abajo en mcpServers de ~/.codeium/windsurf/mcp_config.json y conserva tus otros servidores." },
      { en: "Refresh the MCP servers in Windsurf and check that mirabase is listed.", zh: "在 Windsurf 中刷新 MCP 服务，确认 mirabase 已列出。", es: "Actualiza los servidores MCP en Windsurf y comprueba que mirabase aparece." },
    ],
  },
  {
    id: "other",
    name: { en: "Other MCP clients", zh: "其他 MCP 客户端", es: "Otros clientes MCP" },
    hint: { en: "Any client that speaks MCP over HTTP", zh: "任何支持 MCP over HTTP 的客户端", es: "Cualquier cliente compatible con MCP sobre HTTP" },
    auth: { cloud: "oauth", "self-hosted": "key" },
    requirements: [{ en: "A client that signs in with OAuth (Cloud), or one that can send an Authorization header.", zh: "能用 OAuth 登录的客户端（Cloud），或能发 Authorization 请求头的客户端。", es: "Un cliente que inicie sesión con OAuth (Cloud) o que pueda enviar un encabezado Authorization." }],
    returnsTo: [],
    manualCheck: false,
    steps: (url, mode) => mode === "cloud"
      ? [
        { en: `Add an MCP server with the address ${url} (Streamable HTTP). No key or header is needed.`, zh: `添加 MCP 服务，地址 ${url}（Streamable HTTP）。不需要 Key 或请求头。`, es: `Añade un servidor MCP con la dirección ${url} (Streamable HTTP). No hace falta clave ni encabezado.` },
        { en: "Sign in when the client asks, and approve in the browser that opens.", zh: "客户端要求登录时登录，并在打开的浏览器里批准。", es: "Inicia sesión cuando el cliente lo pida y aprueba en el navegador que se abre." },
      ]
      : [KEY_STEP, { en: `Add an MCP server with the address ${url} (Streamable HTTP) and the header Authorization: Bearer <the key>.`, zh: `添加 MCP 服务，地址 ${url}（Streamable HTTP），请求头 Authorization: Bearer <Key>。`, es: `Añade un servidor MCP con la dirección ${url} (Streamable HTTP) y el encabezado Authorization: Bearer <la clave>.` }],
    keySteps: (url) => [
      { en: `Add an MCP server named mirabase with the address ${url} (Streamable HTTP) and the header in the entry below.`, zh: `添加名为 mirabase 的 MCP 服务，地址 ${url}（Streamable HTTP），请求头见下面这一项。`, es: `Añade un servidor MCP llamado mirabase con la dirección ${url} (Streamable HTTP) y el encabezado de la entrada de abajo.` },
      { en: "Restart the client if it asks, and check that the mirabase tools are listed.", zh: "按客户端提示重启，确认 mirabase 的工具已列出。", es: "Reinicia el cliente si lo pide y comprueba que aparecen las herramientas de mirabase." },
    ],
  },
  {
    id: "api",
    name: { en: "Your own app: use the API", zh: "自有应用：使用 API", es: "Tu propia aplicación: usa la API" },
    hint: { en: "REST API and SDKs", zh: "REST API 和 SDK", es: "API REST y SDK" },
    auth: { cloud: "key", "self-hosted": "key" },
    requirements: [{ en: "An API key that can read and write.", zh: "一把能读写的 API Key。", es: "Una API key que pueda leer y escribir." }],
    returnsTo: [],
    manualCheck: false,
    steps: () => [
      { en: "Make an API key in the console (API keys).", zh: "在控制台（API Key）里建一把 Key。", es: "Crea una API key en la consola (API keys)." },
      { en: "Write a note and ask a question with the first-run commands in Quickstart.", zh: "用快速开始里的命令写入一条笔记并提问。", es: "Escribe una nota y haz una pregunta con los comandos de primer uso de Inicio rápido." },
    ],
  },
]

export function connectClient(id: ConnectClientId): ConnectClient {
  const found = CONNECT_CLIENTS.find((client) => client.id === id)
  if (found === undefined) throw new Error(`unknown connect client ${id}`)
  return found
}

/** A `?connect=` / `?start=` value that names a tile; anything else (including `pick`) names none. */
export function parseConnectClient(value: string | null | undefined): ConnectClientId | undefined {
  return CONNECT_CLIENT_IDS.find((id) => id === value)
}

/**
 * The names a client's product gives itself in MCP (`clientInfo.name`), after the engine's normalisation: the request log
 * holds "codex-mcp-client" for Codex and "cursor-vscode" for Cursor. The same families as the engine's own table
 * (`MCP_CLIENT_FAMILIES`), less the names more than one product uses ("openai-mcp", "github-copilot", "claude-…").
 */
const CLIENT_NAMES: readonly (readonly [RegExp, ConnectClientId])[] = [
  // Exact: "claude-code-router" and the like are other products.
  [/^claude-code$/u, "claude-code"],
  [/^claude(?:-ai|-desktop)?$/u, "claude"],
  [/^cursor(?:-|$)/u, "cursor"],
  [/^(?:openai-)?codex(?:-|$)/u, "codex"],
  [/^chatgpt(?:-|$)/u, "chatgpt"],
  [/^(?:visual-studio-code|vscode)(?:-|$)/u, "vscode"],
  [/^windsurf(?:-|$)/u, "windsurf"],
]

/** The client a request log's client name stands for; `undefined` for a name the console does not know. */
export function clientOfName(name: string): ConnectClientId | undefined {
  const slug = name.toLowerCase().split(/[^a-z0-9]+/u).filter((word) => word !== "").join("-")
  return CLIENT_NAMES.find(([pattern]) => pattern.test(slug))?.[1]
}

export type ConnectGuide = {
  readonly url: string
  readonly auth: ConnectAuth
  readonly steps: readonly LocalText[]
  readonly command: string | undefined
  readonly link: { readonly href: string; readonly label: LocalText } | undefined
}

/**
 * What a card shows for one host. The address is `/mcp`; Claude's web connector on a self-hosted engine, which sends the
 * key as a header, gets the lean address the docs name. A caller with an address of its own (a chosen toolset) passes
 * `url`, and the steps, the command and the one-click link all use it.
 */
export function connectGuide(client: ConnectClient, input: { readonly apiUrl: string; readonly mode: ConnectMode; readonly url?: string | undefined }): ConnectGuide {
  const base = mcpAddress(input.apiUrl)
  const url = input.url ?? (client.id === "claude" && input.mode === "self-hosted" ? `${base}/lean` : base)
  return {
    url,
    auth: client.auth[input.mode],
    steps: client.steps(url, input.mode),
    command: client.command?.(url, input.mode),
    link: input.mode === "cloud" ? client.link?.(url) : undefined,
  }
}
