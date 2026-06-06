import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { SpecLoader } from "./spec-loader.js";
import { registerListTags } from "./tools/list-tags.js";
import { registerGetByTag } from "./tools/get-by-tag.js";
import { registerGetDetail } from "./tools/get-detail.js";
import { registerSearch } from "./tools/search.js";
import { registerCall } from "./tools/call.js";
import { registerRefresh } from "./tools/refresh.js";

async function main(): Promise<void> {
  const specUrl = process.env.API_SPEC_URL;

  if (!specUrl) {
    console.error(
      "[openapi-mcp] API_SPEC_URL is not set. Point it at an OpenAPI 3.x JSON document " +
        "(e.g. https://raw.githubusercontent.com/github/rest-api-description/main/descriptions/api.github.com/api.github.com.json)."
    );
    process.exit(1);
  }

  const server = new McpServer({
    name: "openapi",
    version: "1.0.0",
  });

  const specLoader = new SpecLoader(specUrl);

  // Register all tools
  registerListTags(server, specLoader);
  registerGetByTag(server, specLoader);
  registerGetDetail(server, specLoader);
  registerSearch(server, specLoader);
  registerCall(server, specLoader);
  registerRefresh(server, specLoader);

  // Load spec (non-blocking -- tools will return error if spec unavailable)
  await specLoader.load();

  if (specLoader.isLoaded()) {
    const spec = specLoader.getSpec();
    console.error(
      `[openapi-mcp] Loaded ${spec.title} v${spec.version}: ${spec.endpoints.length} endpoints, ${spec.tags.length} tags`
    );
  } else {
    console.error(
      `[openapi-mcp] Warning: Could not load spec from ${specUrl}. Use api_refresh_spec to retry.`
    );
  }

  // Connect stdio transport
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((error) => {
  console.error("[openapi-mcp] Fatal error:", error);
  process.exit(1);
});
