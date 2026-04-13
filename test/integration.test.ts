import { describe, it, expect } from 'vitest';
import { ChatDeepSeek } from '@langchain/deepseek';
import { HumanMessage, SystemMessage } from '@langchain/core/messages';

const API_KEY = process.env.DEEPSEEK_API_KEY;

describe.skipIf(!API_KEY)('Integration: DeepSeek API', () => {
  const tools = [
    {
      name: 'read_graph',
      description: 'Read the knowledge graph',
      schema: {
        type: 'object' as const,
        properties: {},
      },
    },
  ];

  it('tool_choice=auto causes tool call (the bug)', async () => {
    const model = new ChatDeepSeek({ apiKey: API_KEY!, model: 'deepseek-chat' });
    const bound = model.bindTools(tools, { tool_choice: 'auto' });
    const result = await bound.invoke([
      new SystemMessage('You are a helpful assistant.'),
      new HumanMessage('What is 2+2?'),
    ]);
    // DeepSeek V3 bug: even for "what is 2+2?" it calls read_graph or
    // fixates on the tool in its text response instead of answering directly.
    // The bug manifests as either: tool_calls present, or the text response
    // references the tool instead of answering "4".
    const hasToolCalls = (result.tool_calls?.length ?? 0) > 0;
    const textMentionsTool = String(result.content).toLowerCase().includes('knowledge graph') ||
      String(result.content).toLowerCase().includes('read_graph');
    const answeredDirectly = String(result.content).includes('4') && !hasToolCalls && !textMentionsTool;
    expect(answeredDirectly).toBe(false);
  }, 30000);

  it('tool_choice=none produces text response (the fix)', async () => {
    const model = new ChatDeepSeek({ apiKey: API_KEY!, model: 'deepseek-chat' });
    const bound = model.bindTools(tools, { tool_choice: 'none' });
    const result = await bound.invoke([
      new SystemMessage('You are a helpful assistant.'),
      new HumanMessage('What is 2+2?'),
    ]);
    expect(result.content).toBeTruthy();
    expect(result.tool_calls?.length ?? 0).toBe(0);
  }, 30000);

  it('no tools produces text response (baseline)', async () => {
    const model = new ChatDeepSeek({ apiKey: API_KEY!, model: 'deepseek-chat' });
    const result = await model.invoke([
      new SystemMessage('You are a helpful assistant. Be brief.'),
      new HumanMessage('What is 2+2?'),
    ]);
    expect(result.content).toBeTruthy();
    expect(String(result.content)).toContain('4');
  }, 30000);
});
