import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { searchEventsToolDefinition, executeSearchEventsTool } from "./tools/searchEvents.tool.js";
const server = new Server({
    name: "events-mcp",
    version: "1.0.0",
}, {
    capabilities: {
        tools: {},
    },
});
server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
        tools: [searchEventsToolDefinition],
    };
});
server.setRequestHandler(CallToolRequestSchema, async (request) => {
    if (request.params.name === "search_local_events") {
        return await executeSearchEventsTool(request.params.arguments);
    }
    throw new Error(`Tool not found: ${request.params.name}`);
});
async function run() {
    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error("🎉 Events MCP Server running on stdio");
}
run().catch((err) => {
    console.error("Fatal error in Events MCP Server:", err);
    process.exit(1);
});
