import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { BaseMCPClient } from './mcp.client.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export class EventMCPClient extends BaseMCPClient {
  constructor() {
    const serverPath = path.resolve(__dirname, '../../../../mcp-servers/events-mcp/build/server.js');
    const envPath = path.resolve(__dirname, '../../../../mcp-servers/events-mcp/.env');
    const args = fs.existsSync(envPath) ? [`--env-file=${envPath}`, serverPath] : [serverPath];
    super('events', 'node', args);
  }

  public async searchEvents(
    destination: string,
    startDate: string,
    endDate?: string,
    category: 'all' | 'concert' | 'festival' | 'sports' | 'cultural' = 'all'
  ) {
    return this.callTool('search_local_events', {
      destination,
      start_date: startDate,
      ...(endDate ? { end_date: endDate } : {}),
      category,
    });
  }
}
