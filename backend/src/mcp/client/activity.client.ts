import { BaseMCPClient, buildMcpArgs } from './mcp.client.js';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export class ActivityMCPClient extends BaseMCPClient {
    constructor() {
        const serverPath = path.resolve(__dirname, '../../../../mcp-servers/activity-mcp/dist/server.js');
        const envPath = path.resolve(__dirname, '../../../../mcp-servers/activity-mcp/.env');
        super('activity', 'node', buildMcpArgs(serverPath, envPath));
    }

    /**
     * Specialized helper to search for activities in a city.
     * This calls the 'search_activities' tool on the Activity MCP server.
     */
    public async searchActivities(city: string) {
        return this.callTool('search_activities', { 
            city: city 
        });
    }
}