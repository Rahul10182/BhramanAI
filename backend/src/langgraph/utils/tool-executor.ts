import { ToolMessage } from '@langchain/core/messages';

const TOOL_TIMEOUT_MS = 25000;

const withTimeout = <T>(promise: Promise<T>, ms: number, label: string): Promise<T> => {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
};

export const executeToolLoop = async (
  llm: any,
  systemMessage: any,
  safeMessages: any[],
  initialResponse: any,
  tools: any[],
  nodeName: string,
  maxIterations = 3
) => {
  let response = initialResponse;
  const conversationHistory: any[] = [systemMessage, ...safeMessages];

  for (let iter = 0; iter < maxIterations; iter++) {
    if (!response?.tool_calls || response.tool_calls.length === 0) {
      break;
    }

    console.log(
      `🛠️ [Node: ${nodeName}] Round ${iter + 1}: Executing ${response.tool_calls.length} tool(s)...`
    );
    const toolMessages: ToolMessage[] = [];

    for (const toolCall of response.tool_calls) {
      const tool = tools.find((t: any) => t.name === toolCall.name);
      if (tool) {
        try {
          const result = await withTimeout(
            tool.invoke(toolCall.args ? toolCall.args : toolCall),
            TOOL_TIMEOUT_MS,
            `Tool ${toolCall.name}`
          );
          toolMessages.push(
            new ToolMessage({
              tool_call_id: toolCall.id!,
              content: typeof result === 'string' ? result : JSON.stringify(result),
            })
          );
        } catch (toolError: any) {
          console.error(
            `❌ [Node: ${nodeName}] Tool execution failed for ${toolCall.name}:`,
            toolError.message
          );
          toolMessages.push(
            new ToolMessage({
              tool_call_id: toolCall.id!,
              content: `Error executing tool: ${toolError.message}. Proceed using best available knowledge.`,
            })
          );
        }
      } else {
        console.warn(`⚠️ [Node: ${nodeName}] Tool ${toolCall.name} not found.`);
        toolMessages.push(
          new ToolMessage({
            tool_call_id: toolCall.id!,
            content: `Tool ${toolCall.name} is unavailable.`,
          })
        );
      }
    }

    conversationHistory.push(response, ...toolMessages);
    response = await llm.invoke(conversationHistory);
  }

  return response;
};
