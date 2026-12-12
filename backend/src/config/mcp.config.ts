import { serverRegistry } from '../mcp/registry/server.registry.js';
import { ToolRegistry } from '../mcp/registry/tool.registry.js';

export const initializeMCP = async () => {
  try {
    console.log('[MCP Config] Initializing Model Context Protocol ecosystem...');

    await serverRegistry.initializeAll();

    console.log('[MCP Config] Fetching available tools from all connected servers...');
    const allTools = await ToolRegistry.getAllAvailableTools();

    console.log(`[MCP Config] Successfully loaded ${allTools.length} tools across all registries.`);
    return allTools;
  } catch (error) {
    console.warn('[MCP Config] ⚠️ MCP initialization encountered warnings (continuing in fallback mode):', error);
    return [];
  }
};
