import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { SpecLoader } from "../spec-loader.js";
import { truncate } from "../utils/truncate.js";

export function registerCall(
  server: McpServer,
  specLoader: SpecLoader
): void {
  server.tool(
    "api_call_endpoint",
    "Execute a live API call against the configured API. Requires API_BASE_URL; sends API_KEY as an auth header when set.",
    {
      method: z
        .enum(["GET", "POST", "PUT", "PATCH", "DELETE"])
        .describe("HTTP method"),
      path: z
        .string()
        .describe("Endpoint path (e.g. /repos/{owner}/{repo})"),
      path_params: z
        .record(z.string())
        .optional()
        .describe(
          "Path parameter substitutions (e.g. { id: '123' } replaces {id} in path)"
        ),
      query_params: z
        .record(z.string())
        .optional()
        .describe("Query string parameters"),
      body: z
        .record(z.unknown())
        .optional()
        .describe("Request body (JSON)"),
    },
    async ({ method, path, path_params, query_params, body }) => {
      try {
        // Verify spec is loaded (validates the endpoint exists)
        specLoader.getSpec();

        const baseUrl = process.env.API_BASE_URL;
        if (!baseUrl) {
          return {
            content: [
              {
                type: "text",
                text: "API_BASE_URL environment variable is not set. Set it in .mcp.json env config to enable live calls.",
              },
            ],
            isError: true,
          };
        }

        // Substitute path params
        let resolvedPath = path;
        if (path_params) {
          for (const [key, value] of Object.entries(path_params)) {
            resolvedPath = resolvedPath.replace(`{${key}}`, encodeURIComponent(value));
          }
        }

        // Build URL with query params
        const url = new URL(resolvedPath, baseUrl);
        if (query_params) {
          for (const [key, value] of Object.entries(query_params)) {
            url.searchParams.set(key, value);
          }
        }

        // Build request. API_KEY is optional -- many public APIs allow anonymous reads.
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
        };
        const apiKey = process.env.API_KEY;
        if (apiKey) {
          headers["x-api-key"] = apiKey;
        }

        const fetchOptions: RequestInit = {
          method,
          headers,
        };

        if (body && method !== "GET") {
          fetchOptions.body = JSON.stringify(body);
        }

        const response = await fetch(url.toString(), fetchOptions);
        const responseText = await response.text();

        // Try to parse as JSON for pretty printing
        let formattedBody: string;
        try {
          const json = JSON.parse(responseText) as unknown;
          formattedBody = JSON.stringify(json, null, 2);
        } catch {
          formattedBody = responseText;
        }

        const output = `**${response.status} ${response.statusText}**\n\n\`\`\`json\n${formattedBody}\n\`\`\``;

        return {
          content: [{ type: "text", text: truncate(output) }],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: error instanceof Error ? error.message : String(error),
            },
          ],
          isError: true,
        };
      }
    }
  );
}
