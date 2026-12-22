# Dify

The [Mirabase Dify plugin](../../integrations/dify/README.md) provides file search and answers with citations.
Marketplace publication is pending. You can try the plugin through remote debug.

Configure a dedicated viewer key. The connection checks it using `GET /v2/whoami`. Use
`https://api.mirabase.io` for Mirabase Cloud or your reachable self-hosted base URL, without `/v2`.
The tools query one Space at a time. Leave **Space** empty to use the key's default Space. If the key has no default
Space, enter a Space ID in **Space** on the tool node.

## Remote debug

Use the address and temporary key shown by Dify's plugin debugging screen. Follow Dify's
[tool plugin guide](https://docs.dify.ai/en/develop-plugin/dev-guides-and-walkthroughs/tool-plugin) to configure
`INSTALL_METHOD`, `REMOTE_INSTALL_URL` and `REMOTE_INSTALL_KEY` in the process environment. From
`integrations/dify`, run `uv run --python 3.12 --locked python -m main`. Keep the debug key out of Git and screenshots.

In the debug workspace, add a Mirabase connection. Verify that an invalid key is rejected, then configure a
read-only key for a test Space. Search for a distinctive fact in a previously indexed document. Confirm
`citations` includes the path and version. If the Mirabase deployment has an answer model configured, ask about
the same fact with **Answer with citations** and verify `status=answered` and the source. Ask about a fact absent
from the test Space and check the abstention response.

The local automated suite uses a loopback HTTP test server. Record the Dify and Mirabase versions and
the observed workflow outputs when running the live remote-debug check.
