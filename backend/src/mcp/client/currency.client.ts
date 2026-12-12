import { BaseMCPClient, buildMcpArgs } from './mcp.client.js';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export class CurrencyMCPClient extends BaseMCPClient {
    constructor() {
        const serverPath = path.resolve(__dirname, '../../../../mcp-servers/currency-mcp/dist/server.js');
        const envPath = path.resolve(__dirname, '../../../../mcp-servers/currency-mcp/.env');
        super('currency', 'node', buildMcpArgs(serverPath, envPath));
    }

    public async convertCurrency(amount: number, from: string, to: string) {
        return this.callTool('convert_currency', { 
            amount, 
            from, 
            to 
        });
    }
}