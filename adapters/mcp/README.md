# Local Versecut MCP

Start from a **trusted source checkout** (the npm tarball intentionally excludes adapters):

```sh
node adapters/mcp/server.mjs --workspace ./projects
```

Use a dedicated project directory; without `--workspace` the boundary is the server's working directory. Node 18+ is sufficient for the protocol. Media tools and a Chromium-family browser are needed for the same operations that need them in the CLI. The server never installs dependencies or downloads models.

**Claude Desktop** (`claude_desktop_config.json`) and **Cursor** (`.cursor/mcp.json`):

```json
{"mcpServers":{"versecut":{"command":"node","args":["<CHECKOUT>/adapters/mcp/server.mjs","--workspace","<PROJECTS>"]}}}
```

**Codex** (`config.toml`):

```toml
[mcp_servers.versecut]
command = "node"
args = ["<CHECKOUT>/adapters/mcp/server.mjs", "--workspace", "<PROJECTS>"]
```

Replace both placeholders with your own directories (individual argv elements; spaces need no additional quoting). Supply the Node executable location if the desktop host cannot find `node`. These are configuration examples, not claims of desktop host import testing.

The tool list and schemas come from the CLI's `commandDescriptors`. `doctor`, `validate`, `review_plan_check` and `lint_preflight` produce diagnostic JSON. `align_normalize` writes **only a new** `alignment.v1.json` under the project; it cannot apply edits. `export_edit_kit` requires a new destination under the workspace. CLI flags like `--skill-root`, `--apply`, arbitrary cache destinations and executable overrides are not exposed. Paths resolve from the workspace, not the project; parent traversal, symlink path arguments and paths outside the workspace are rejected. Local CLI stdout is captured, not forwarded. The stdio transport writes one JSON-RPC 2.0 message per stdout line; no HTTP listener or remote MCP transport.

This is an argument/path boundary, **not an OS sandbox**. Use trusted local projects, including media and custom scene code, and a directory that other users or processes cannot mutate during calls. Keep host approval enabled for expensive rendering and for writes. Render and doctor can start local browser and media subprocesses.
