export type AgentName = 'weather' | 'maps' | 'events' | 'budget' | 'itinerary';

export interface MCPAgentEnvelope<T = unknown> {
  protocol: 'mcp-agent-v1';
  agent: AgentName;
  mcpServer: string;
  toolName: string;
  status: 'ok' | 'fallback' | 'error';
  timestamp: string;
  summary: string;
  data: T;
}

export function createMCPEnvelope<T>(params: {
  agent: AgentName;
  mcpServer: string;
  toolName: string;
  status: 'ok' | 'fallback' | 'error';
  summary: string;
  data: T;
}): MCPAgentEnvelope<T> {
  return {
    protocol: 'mcp-agent-v1',
    agent: params.agent,
    mcpServer: params.mcpServer,
    toolName: params.toolName,
    status: params.status,
    timestamp: new Date().toISOString(),
    summary: params.summary,
    data: params.data,
  };
}
