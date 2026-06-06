# openapi-mcp-server

An [MCP](https://modelcontextprotocol.io) server that turns **any OpenAPI 3.x spec** into a set of
tools Claude (or any MCP client) can use to explore and call an API, without hand-writing a tool per
endpoint.

Point it at an OpenAPI document. On startup it fetches the spec, parses it into endpoints and tags,
and caches it in memory. The model can then list endpoint groups, search across every endpoint,
pull full request/response detail, and make live calls, all driven off the spec.

This is a sanitized, genericized copy of an MCP server I run in production against an internal API.
The architecture is unchanged; only the API-specific names and the spec location were made
configurable. See [`SOURCES.md`](./SOURCES.md).

## Why

LLMs are good at calling APIs when they can see the shape of the API. Most "AI + your API"
integrations hardcode a handful of endpoints into bespoke tools. This server inverts that: it reads
the OpenAPI contract at runtime, so one server exposes the *entire* API and stays in sync when the
spec changes (`api_refresh_spec`). Add an endpoint to your API, refresh, and the model can use it,
no server changes.

## Tools

| Tool | Purpose |
|---|---|
| `api_list_tags` | List endpoint groups (tags) with descriptions and endpoint counts |
| `api_get_endpoints_by_tag` | Full detail for every endpoint in a tag |
| `api_get_endpoint_detail` | Full detail for one endpoint by method + path |
| `api_search_endpoints` | Keyword search across path, summary, description, operationId, tags |
| `api_call_endpoint` | Execute a live API call (requires `API_BASE_URL`; sends `API_KEY` when set) |
| `api_refresh_spec` | Re-fetch the spec (after the API adds/changes endpoints) |

## Configuration

| Env var | Required | Purpose |
|---|---|---|
| `API_SPEC_URL` | Yes | URL of the OpenAPI 3.x JSON document to load |
| `API_BASE_URL` | For `api_call_endpoint` | Base URL live calls are made against |
| `API_KEY` | Optional | If set, sent as the `x-api-key` header on live calls. Many public APIs allow anonymous reads, so leave it unset to explore read-only. Adjust the header name in `src/tools/call.ts` if your API expects a different scheme. |

## Setup

```bash
git clone https://github.com/yoan-gosselin/openapi-mcp-server.git
cd openapi-mcp-server
npm install
npm run build
```

Then register it with your MCP client. Example `.mcp.json` pointed at the public GitHub REST API
spec (read-only exploration, no key needed):

```json
{
  "mcpServers": {
    "openapi": {
      "command": "node",
      "args": ["/absolute/path/to/openapi-mcp-server/dist/index.js"],
      "env": {
        "API_SPEC_URL": "https://raw.githubusercontent.com/github/rest-api-description/main/descriptions/api.github.com/api.github.com.json",
        "API_BASE_URL": "https://api.github.com"
      }
    }
  }
}
```

Swap `API_SPEC_URL` / `API_BASE_URL` for your own API to expose it to the model. To enable
authenticated live calls, add `"API_KEY": "..."` to the `env` block.

## How it works

```
index.ts          entry point: reads env, registers tools, loads spec, connects stdio transport
spec-loader.ts    fetches + parses the OpenAPI document into a cached ParsedSpec
types.ts          parsed spec / endpoint / tag / parameter shapes
tools/            one file per tool (list-tags, get-by-tag, get-detail, search, call, refresh)
utils/            markdown formatting + output truncation
```

The loader normalizes paths/methods/parameters/request bodies/responses into a flat, searchable
`endpoints` array and a `tags` index with per-tag counts. Tool responses are formatted as markdown
and truncated to keep them within a sane context budget.

## Built with

TypeScript, the [`@modelcontextprotocol/sdk`](https://github.com/modelcontextprotocol/typescript-sdk),
and `zod` for tool input validation. No other runtime dependencies.

## License

MIT
