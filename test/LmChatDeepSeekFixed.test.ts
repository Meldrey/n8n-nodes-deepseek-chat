import { describe, it, expect, vi, beforeEach } from 'vitest';

// vi.hoisted runs before vi.mock hoisting — safe to reference in factory
const { MockChatDeepSeek, mockBindTools } = vi.hoisted(() => {
  const mockBindTools = vi.fn().mockReturnValue({ invoke: vi.fn() });
  const MockChatDeepSeek = vi.fn().mockImplementation(() => ({
    bindTools: mockBindTools,
  }));
  return { MockChatDeepSeek, mockBindTools };
});

vi.mock('@langchain/deepseek', () => ({
  ChatDeepSeek: MockChatDeepSeek,
}));

import { LmChatDeepSeekFixed } from '../nodes/LmChatDeepSeekFixed/LmChatDeepSeekFixed.node';

function createMockContext(overrides: {
  credentials?: Record<string, unknown>;
  nodeParams?: Record<string, unknown>;
} = {}) {
  const creds = overrides.credentials ?? { apiKey: 'test-key', url: 'https://api.deepseek.com' };
  const params = overrides.nodeParams ?? {};

  return {
    getCredentials: vi.fn().mockResolvedValue(creds),
    getNodeParameter: vi.fn().mockImplementation((name: string, _itemIndex: number, fallback?: unknown) => {
      if (name in params) return params[name];
      if (name === 'model') return 'deepseek-chat';
      if (name === 'options') return {};
      return fallback;
    }),
  };
}

describe('LmChatDeepSeekFixed', () => {
  let node: LmChatDeepSeekFixed;

  beforeEach(() => {
    vi.clearAllMocks();
    node = new LmChatDeepSeekFixed();
  });

  describe('description metadata', () => {
    it('has correct name', () => {
      expect(node.description.name).toBe('lmChatDeepSeekFixed');
    });

    it('outputs AiLanguageModel', () => {
      expect(node.description.outputs).toEqual(['ai_languageModel']);
    });

    it('requires deepSeekApi credential', () => {
      const cred = node.description.credentials?.find((c) => c.name === 'deepSeekApi');
      expect(cred).toBeDefined();
      expect(cred!.required).toBe(true);
    });
  });

  describe('toolChoice option', () => {
    it('exposes toolChoice option with default auto', () => {
      const optionsCollection = node.description.properties.find((p) => p.name === 'options');
      expect(optionsCollection).toBeDefined();
      const toolChoiceProp = (optionsCollection as any).options.find(
        (o: any) => o.name === 'toolChoice',
      );
      expect(toolChoiceProp).toBeDefined();
      expect(toolChoiceProp.default).toBe('auto');
    });
  });

  describe('supplyData', () => {
    it('creates ChatDeepSeek with correct credentials and model', async () => {
      const ctx = createMockContext();
      const result = await node.supplyData.call(ctx as any, 0);

      expect(ctx.getCredentials).toHaveBeenCalledWith('deepSeekApi');
      expect(MockChatDeepSeek).toHaveBeenCalledWith(
        expect.objectContaining({
          apiKey: 'test-key',
          model: 'deepseek-chat',
        }),
      );
      expect(result.response).toBeDefined();
    });

    it('injects tool_choice=none when configured', async () => {
      const ctx = createMockContext({
        nodeParams: { options: { toolChoice: 'none' } },
      });
      const result = await node.supplyData.call(ctx as any, 0);
      const model = result.response as any;

      // Call bindTools and verify tool_choice was injected
      const fakeTools = [{ name: 'test_tool' }];
      model.bindTools(fakeTools, {});

      expect(mockBindTools).toHaveBeenCalledWith(
        fakeTools,
        expect.objectContaining({ tool_choice: 'none' }),
      );
    });

    it('defaults to tool_choice=auto when not configured', async () => {
      const ctx = createMockContext({
        nodeParams: { options: {} },
      });
      const result = await node.supplyData.call(ctx as any, 0);
      const model = result.response as any;

      model.bindTools([{ name: 'test_tool' }], {});

      expect(mockBindTools).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ tool_choice: 'auto' }),
      );
    });

    it('converts maxTokens=-1 to undefined', async () => {
      const ctx = createMockContext({
        nodeParams: { options: { maxTokens: -1 } },
      });
      await node.supplyData.call(ctx as any, 0);

      expect(MockChatDeepSeek).toHaveBeenCalledWith(
        expect.objectContaining({
          maxTokens: undefined,
        }),
      );
    });

    it('passes custom base URL from credentials', async () => {
      const ctx = createMockContext({
        credentials: { apiKey: 'key', url: 'https://custom.deepseek.example.com/v1' },
      });
      await node.supplyData.call(ctx as any, 0);

      expect(MockChatDeepSeek).toHaveBeenCalledWith(
        expect.objectContaining({
          configuration: { baseURL: 'https://custom.deepseek.example.com/v1' },
        }),
      );
    });
  });
});
