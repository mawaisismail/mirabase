# Mirabase in Zed

Zed's agent connects to remote MCP servers, so it reads and writes the same Space as your other agents.

Merge [`settings.json`](settings.json) into your own Zed settings file (run `zed: open settings file` from the command
palette), keeping your other settings and `context_servers`, and replace the placeholder after `Bearer` with the
agent's key. Use the agent's own key (Mirabase Cloud: from the console; a self-hosted server: as in
[docs/mcp.md](../../../../docs/mcp.md#give-the-agent-its-own-key)), never an administrator's.

Zed does not expand environment variables in a remote server's `headers` (only in a local server's `env`), so the key
sits in the settings file in plain text. Put it only in your own settings file, never in a project's
`.zed/settings.json`, which is in the repository. If a key was committed or shared anyway, revoke it
([A key leaked](../../../../docs/troubleshooting.md#a-key-leaked)).

To check the connection, open Settings, AI, MCP Servers: the dot next to `mirabase` turns green and its tooltip says
"Server is active" (checked on Zed 1.33.0 against the starter). The Mirabase tools are then available in the Agent
Panel. Mentioning Mirabase by name in a prompt helps the model pick them.

The config uses `/mcp/lean`, a short tool list for memory and files that costs the agent the fewest tokens per turn:
`mira_search`, `mira_read`, `mira_save`, `mira_forget`, `mira_list_spaces` and `mira_history`. For every tool
(branches, proposals, cited answers), change `/mcp/lean` to `/mcp`; its tools are named `mira.*`, the names the
documentation, the plugin's skills and the Codex section use.

**Self-hosted server.** The file here points at Mirabase Cloud. For your own server, replace
`https://api.mirabase.io/mcp/lean` with your server's address and `/mcp/lean` or `/mcp`. On the starter that is
`http://127.0.0.1:4010/mcp/lean`, or `http://127.0.0.1:4010/mcp` for every tool. Keep the `Authorization` header:
a self-hosted server has no OAuth sign-in, so issue the agent's key as in
[docs/mcp.md](../../../../docs/mcp.md#give-the-agent-its-own-key).

Format: `context_servers.<name>` with `url` and `headers` for a remote server. With no `Authorization` header, Zed
starts the standard MCP OAuth sign-in instead (Zed, "Model Context Protocol", read 2026-12-22). Zed does not expand
`$VAR` or `${VAR}` in `headers` (zed-industries/zed#60459, reopened on 2026-12-03 and open as of 2026-12-26).
