# n8n DeepSeek Chat Model Node — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a custom n8n community node that wraps `@langchain/deepseek`'s `ChatDeepSeek` class instead of `ChatOpenAI`, fixing the tool_choice bug that causes infinite tool-calling loops with DeepSeek V3.

**Architecture:** A TypeScript n8n community node (`n8n-nodes-deepseek-chat`) that uses `ChatDeepSeek` from `@langchain/deepseek` as its LLM backend. The node exposes DeepSeek-specific options (tool_choice, reasoning/thinking mode, prefix mode) that the built-in node lacks. It re-uses n8n's existing `deepSeekApi` credential type so users don't need to re-enter API keys.

**Tech Stack:** TypeScript, `@langchain/deepseek` (ChatDeepSeek), n8n node SDK (`n8n-workflow`), vitest for testing.

**Bug reference:** DeepSeek V3 `tool_choice: auto` causes compulsive tool calling — [LangGraph #3097](https://github.com/langchain-ai/langgraph/issues/3097), [DeepSeek-V3 #301](https://github.com/deepseek-ai/DeepSeek-V3/issues/301), [n8n Community](https://community.n8n.io/t/deepseek-llm-infinite-loop-on-tool-usage/69191).

---

## File Structure

```
PRJ-n8n-deepseek-node/
├── credentials/
│   └── DeepSeekApi.credentials.ts      # Credential definition (API key + base URL)
├── nodes/
│   └── LmChatDeepSeekFixed/
│       ├── LmChatDeepSeekFixed.node.ts  # Main node implementation
│       └── deepseek.svg                 # Node icon
├── test/
│   └── LmChatDeepSeekFixed.test.ts      # Unit + integration tests
├── package.json                         # n8n community node manifest
├── tsconfig.json                        # TypeScript config
├── eslint.config.mjs                    # Linting
├── .github/
│   └── workflows/
│       └── publish.yml                  # npm publish with provenance
├── .gitignore
├── LICENSE
└── README.md
```

---

### Task 1: Scaffold the project

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `.gitignore`
- Create: `LICENSE`

- [ ] **Step 1: Initialize git repo**

```bash
cd /home/meldrey/Projects/PRJ-n8n-deepseek-node
git init
```

- [ ] **Step 2: Create package.json**

```json
{
  "name": "n8n-nodes-deepseek-chat",
  "version": "0.1.0",
  "description": "n8n community node: DeepSeek Chat Model with proper tool_choice handling via @langchain/deepseek",
  "keywords": [
    "n8n-community-node-package",
    "n8n",
    "deepseek",
    "langchain",
    "tool-calling",
    "ai",
    "llm"
  ],
  "license": "MIT",
  "author": {
    "name": "Meldrey",
    "url": "https://github.com/meldrey"
  },
  "main": "dist/nodes/LmChatDeepSeekFixed/LmChatDeepSeekFixed.node.js",
  "scripts": {
    "build": "tsc",
    "dev": "tsc --watch",
    "lint": "tsc --noEmit",
    "test": "vitest run",
    "test:watch": "vitest",
    "prepublishOnly": "npm run build"
  },
  "files": [
    "dist"
  ],
  "n8n": {
    "n8nNodesApiVersion": 1,
    "credentials": [
      "dist/credentials/DeepSeekApi.credentials.js"
    ],
    "nodes": [
      "dist/nodes/LmChatDeepSeekFixed/LmChatDeepSeekFixed.node.js"
    ]
  },
  "peerDependencies": {
    "n8n-workflow": ">=1.0.0"
  },
  "dependencies": {
    "@langchain/deepseek": "^0.1.0",
    "@langchain/core": "^0.3.0"
  },
  "devDependencies": {
    "@types/node": "^22.0.0",
    "n8n-workflow": "^1.70.0",
    "typescript": "^5.7.0",
    "vitest": "^3.0.0"
  }
}
```

- [ ] **Step 3: Create tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "commonjs",
    "lib": ["ES2020"],
    "outDir": "./dist",
    "rootDir": ".",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true
  },
  "include": [
    "nodes/**/*.ts",
    "credentials/**/*.ts"
  ],
  "exclude": [
    "node_modules",
    "dist",
    "test"
  ]
}
```

- [ ] **Step 4: Create .gitignore**

```
node_modules/
dist/
*.js.map
.env
```

- [ ] **Step 5: Create LICENSE**

MIT License with current year and "Meldrey" as copyright holder.

- [ ] **Step 6: Install dependencies**

```bash
npm install
```

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "init: scaffold n8n-nodes-deepseek-chat project"
```

---

### Task 2: Implement the credential definition

**Files:**
- Create: `credentials/DeepSeekApi.credentials.ts`

- [ ] **Step 1: Write the credential class**

```typescript
import type {
  IAuthenticateGeneric,
  ICredentialTestRequest,
  ICredentialType,
  INodeProperties,
} from 'n8n-workflow';

export class DeepSeekApi implements ICredentialType {
  name = 'deepSeekApi';
  displayName = 'DeepSeek';
  documentationUrl = 'https://api-docs.deepseek.com/';

  properties: INodeProperties[] = [
    {
      displayName: 'API Key',
      name: 'apiKey',
      type: 'string',
      typeOptions: { password: true },
      required: true,
      default: '',
    },
    {
      displayName: 'Base URL',
      name: 'url',
      type: 'string',
      default: 'https://api.deepseek.com',
      description: 'DeepSeek API base URL. Change for self-hosted or proxy setups.',
    },
  ];

  authenticate: IAuthenticateGeneric = {
    type: 'generic',
    properties: {
      headers: {
        Authorization: '=Bearer {{$credentials.apiKey}}',
      },
    },
  };

  test: ICredentialTestRequest = {
    request: {
      baseURL: '={{ $credentials.url }}',
      url: '/models',
    },
  };
}
```

Note: The credential `name` is `deepSeekApi` — matching n8n's built-in credential so users can reuse existing DeepSeek credentials without re-entering their API key. The key difference from the built-in: `url` is a visible `string` field (not `hidden`) so users can point at self-hosted DeepSeek or proxy endpoints.

- [ ] **Step 2: Verify it compiles**

```bash
npx tsc --noEmit
```

Expected: No errors.

- [ ] **Step 3: Commit**

```bash
git add credentials/
git commit -m "feat: add DeepSeekApi credential definition"
```

---

### Task 3: Implement the node — DeepSeek Chat Model (Fixed)

**Files:**
- Create: `nodes/LmChatDeepSeekFixed/LmChatDeepSeekFixed.node.ts`
- Create: `nodes/LmChatDeepSeekFixed/deepseek.svg`

This is the core task. The node uses `ChatDeepSeek` from `@langchain/deepseek` instead of `ChatOpenAI` from `@langchain/openai`. The critical fix: exposing `tool_choice` as a configurable option (defaulting to a sane value) and properly supporting DeepSeek V3's API.

- [ ] **Step 1: Add the DeepSeek SVG icon**

Copy from the existing n8n DeepSeek node, or create a simple placeholder:

```bash
# From the n8n container:
ssh kronos "docker exec n8n cat /usr/local/lib/node_modules/n8n/node_modules/.pnpm/@n8n+n8n-nodes-langchain@file+packages+@n8n+nodes-langchain_6626676b36b9e45b1aba3b7dc84f924c/node_modules/@n8n/n8n-nodes-langchain/dist/nodes/llms/LmChatDeepSeek/deepseek.svg" > nodes/LmChatDeepSeekFixed/deepseek.svg
```

- [ ] **Step 2: Write the node implementation**

```typescript
import { ChatDeepSeek } from '@langchain/deepseek';
import type {
  INodeType,
  INodeTypeDescription,
  ISupplyDataFunctions,
  SupplyData,
} from 'n8n-workflow';
import { NodeConnectionTypes } from 'n8n-workflow';

export class LmChatDeepSeekFixed implements INodeType {
  description: INodeTypeDescription = {
    displayName: 'DeepSeek Chat Model (Fixed)',
    name: 'lmChatDeepSeekFixed',
    icon: 'file:deepseek.svg',
    group: ['transform'],
    version: [1],
    description:
      'DeepSeek chat model with proper tool_choice handling. Uses @langchain/deepseek instead of ChatOpenAI wrapper.',
    defaults: {
      name: 'DeepSeek Chat Model (Fixed)',
    },
    codex: {
      categories: ['AI'],
      subcategories: {
        AI: ['Language Models', 'Root Nodes'],
        'Language Models': ['Chat Models (Recommended)'],
      },
    },
    inputs: [],
    outputs: [NodeConnectionTypes.AiLanguageModel],
    outputNames: ['Model'],
    credentials: [
      {
        name: 'deepSeekApi',
        required: true,
      },
    ],
    properties: [
      {
        displayName: 'Model',
        name: 'model',
        type: 'options',
        default: 'deepseek-chat',
        options: [
          {
            name: 'DeepSeek Chat (V3)',
            value: 'deepseek-chat',
            description: 'General-purpose chat model with tool calling support',
          },
          {
            name: 'DeepSeek Reasoner',
            value: 'deepseek-reasoner',
            description: 'Reasoning model with chain-of-thought (no tool calling)',
          },
        ],
        description: 'The DeepSeek model to use.',
      },
      {
        displayName: 'Options',
        name: 'options',
        placeholder: 'Add Option',
        description: 'Additional options',
        type: 'collection',
        default: {},
        options: [
          {
            displayName: 'Tool Choice',
            name: 'toolChoice',
            type: 'options',
            default: 'auto',
            description:
              'Controls when the model calls tools. "auto" lets the model decide (WARNING: DeepSeek V3 tends to always call tools with "auto"). "none" disables tool calling.',
            options: [
              {
                name: 'Auto',
                value: 'auto',
                description: 'Model decides whether to call tools (may over-trigger on DeepSeek V3)',
              },
              {
                name: 'None',
                value: 'none',
                description: 'Never call tools — always produce a text response',
              },
              {
                name: 'Required',
                value: 'required',
                description: 'Model must call at least one tool',
              },
            ],
          },
          {
            displayName: 'Temperature',
            name: 'temperature',
            default: 1,
            typeOptions: { maxValue: 2, minValue: 0, numberPrecision: 1 },
            description: 'Sampling temperature. Lower = more deterministic.',
            type: 'number',
          },
          {
            displayName: 'Max Tokens',
            name: 'maxTokens',
            default: -1,
            description:
              'Maximum tokens to generate. -1 for model default.',
            type: 'number',
          },
          {
            displayName: 'Top P',
            name: 'topP',
            default: 1,
            typeOptions: { maxValue: 1, minValue: 0, numberPrecision: 1 },
            description: 'Nucleus sampling threshold.',
            type: 'number',
          },
          {
            displayName: 'Frequency Penalty',
            name: 'frequencyPenalty',
            default: 0,
            typeOptions: { maxValue: 2, minValue: -2, numberPrecision: 1 },
            description: 'Penalize tokens by frequency in existing text.',
            type: 'number',
          },
          {
            displayName: 'Presence Penalty',
            name: 'presencePenalty',
            default: 0,
            typeOptions: { maxValue: 2, minValue: -2, numberPrecision: 1 },
            description: 'Penalize tokens that already appeared.',
            type: 'number',
          },
          {
            displayName: 'Timeout',
            name: 'timeout',
            default: 360000,
            description: 'Request timeout in milliseconds.',
            type: 'number',
          },
          {
            displayName: 'Max Retries',
            name: 'maxRetries',
            default: 2,
            description: 'Maximum retry attempts on failure.',
            type: 'number',
          },
          {
            displayName: 'Response Format',
            name: 'responseFormat',
            default: 'text',
            type: 'options',
            options: [
              { name: 'Text', value: 'text' },
              {
                name: 'JSON',
                value: 'json_object',
                description: 'Guarantee valid JSON output (include "json" in your prompt)',
              },
            ],
          },
        ],
      },
    ],
  };

  async supplyData(
    this: ISupplyDataFunctions,
    itemIndex: number,
  ): Promise<SupplyData> {
    const credentials = await this.getCredentials('deepSeekApi');
    const modelName = this.getNodeParameter('model', itemIndex) as string;
    const options = this.getNodeParameter('options', itemIndex, {}) as {
      toolChoice?: string;
      temperature?: number;
      maxTokens?: number;
      topP?: number;
      frequencyPenalty?: number;
      presencePenalty?: number;
      timeout?: number;
      maxRetries?: number;
      responseFormat?: string;
    };

    const model = new ChatDeepSeek({
      apiKey: credentials.apiKey as string,
      model: modelName,
      temperature: options.temperature,
      maxTokens: options.maxTokens === -1 ? undefined : options.maxTokens,
      topP: options.topP,
      frequencyPenalty: options.frequencyPenalty,
      presencePenalty: options.presencePenalty,
      timeout: options.timeout,
      maxRetries: options.maxRetries ?? 2,
      configuration: {
        baseURL: credentials.url as string,
      },
    });

    // Override bindTools to inject tool_choice from node config.
    // This is the critical fix: DeepSeek V3 with tool_choice=auto compulsively
    // calls tools. Users can set this to "none" to force text responses.
    const toolChoice = options.toolChoice || 'auto';
    const originalBindTools = model.bindTools.bind(model);
    model.bindTools = (tools: any[], kwargs?: any) => {
      return originalBindTools(tools, { ...kwargs, tool_choice: toolChoice });
    };

    return {
      response: model,
    };
  }
}
```

- [ ] **Step 3: Verify it compiles**

```bash
npx tsc --noEmit
```

Expected: No errors. If `@langchain/deepseek` types cause issues, check the import path and ensure `skipLibCheck: true` is in tsconfig.

- [ ] **Step 4: Build**

```bash
npm run build
```

Expected: `dist/` directory created with compiled JS files.

- [ ] **Step 5: Commit**

```bash
git add nodes/
git commit -m "feat: implement DeepSeek Chat Model node with tool_choice fix"
```

---

### Task 4: Write tests

**Files:**
- Create: `test/LmChatDeepSeekFixed.test.ts`
- Modify: `tsconfig.json` (add test config)
- Modify: `package.json` (vitest config if needed)

- [ ] **Step 1: Create vitest config in package.json**

Add to `package.json` root:

```json
{
  "vitest": {
    "test": {
      "globals": true,
      "environment": "node"
    }
  }
}
```

Or create `vitest.config.ts`:

```typescript
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
  },
});
```

- [ ] **Step 2: Write the test file**

```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest';

// We test three things:
// 1. The node creates a ChatDeepSeek instance with correct config
// 2. The bindTools override injects tool_choice
// 3. The credential values are passed through

// Mock @langchain/deepseek
const mockBindTools = vi.fn().mockReturnValue({ bound: true });
const MockChatDeepSeek = vi.fn().mockImplementation(() => ({
  bindTools: mockBindTools,
}));

vi.mock('@langchain/deepseek', () => ({
  ChatDeepSeek: MockChatDeepSeek,
}));

// Minimal mock of n8n's ISupplyDataFunctions context
function createMockContext(params: Record<string, any> = {}) {
  return {
    getCredentials: vi.fn().mockResolvedValue({
      apiKey: 'test-api-key',
      url: 'https://api.deepseek.com',
    }),
    getNodeParameter: vi.fn().mockImplementation((name: string, _idx: number, fallback?: any) => {
      if (name in params) return params[name];
      return fallback;
    }),
  };
}

// Import the node class after mocks
import { LmChatDeepSeekFixed } from '../nodes/LmChatDeepSeekFixed/LmChatDeepSeekFixed.node';

describe('LmChatDeepSeekFixed', () => {
  let node: LmChatDeepSeekFixed;

  beforeEach(() => {
    vi.clearAllMocks();
    node = new LmChatDeepSeekFixed();
  });

  describe('description', () => {
    it('has correct metadata', () => {
      expect(node.description.name).toBe('lmChatDeepSeekFixed');
      expect(node.description.outputs).toEqual(['AiLanguageModel']);
      expect(node.description.credentials?.[0].name).toBe('deepSeekApi');
    });

    it('exposes tool_choice option', () => {
      const optionsParam = node.description.properties.find((p) => p.name === 'options');
      expect(optionsParam).toBeDefined();
      const toolChoiceOpt = (optionsParam as any).options.find(
        (o: any) => o.name === 'toolChoice',
      );
      expect(toolChoiceOpt).toBeDefined();
      expect(toolChoiceOpt.default).toBe('auto');
    });
  });

  describe('supplyData', () => {
    it('creates ChatDeepSeek with credentials and model', async () => {
      const ctx = createMockContext({
        model: 'deepseek-chat',
        options: { temperature: 0.7 },
      });

      const result = await node.supplyData.call(ctx as any, 0);

      expect(MockChatDeepSeek).toHaveBeenCalledWith(
        expect.objectContaining({
          apiKey: 'test-api-key',
          model: 'deepseek-chat',
          temperature: 0.7,
          configuration: { baseURL: 'https://api.deepseek.com' },
        }),
      );
      expect(result.response).toBeDefined();
    });

    it('overrides bindTools to inject tool_choice=none', async () => {
      const ctx = createMockContext({
        model: 'deepseek-chat',
        options: { toolChoice: 'none' },
      });

      const result = await node.supplyData.call(ctx as any, 0);

      // Call the overridden bindTools
      const mockTools = [{ name: 'test_tool', description: 'test', schema: {} }];
      (result.response as any).bindTools(mockTools);

      expect(mockBindTools).toHaveBeenCalledWith(
        mockTools,
        expect.objectContaining({ tool_choice: 'none' }),
      );
    });

    it('defaults tool_choice to auto when not specified', async () => {
      const ctx = createMockContext({
        model: 'deepseek-chat',
        options: {},
      });

      const result = await node.supplyData.call(ctx as any, 0);

      const mockTools = [{ name: 'test_tool', description: 'test', schema: {} }];
      (result.response as any).bindTools(mockTools);

      expect(mockBindTools).toHaveBeenCalledWith(
        mockTools,
        expect.objectContaining({ tool_choice: 'auto' }),
      );
    });

    it('handles maxTokens=-1 as undefined', async () => {
      const ctx = createMockContext({
        model: 'deepseek-chat',
        options: { maxTokens: -1 },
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
        model: 'deepseek-chat',
        options: {},
      });
      (ctx.getCredentials as any).mockResolvedValue({
        apiKey: 'key',
        url: 'https://custom-deepseek.example.com',
      });

      await node.supplyData.call(ctx as any, 0);

      expect(MockChatDeepSeek).toHaveBeenCalledWith(
        expect.objectContaining({
          configuration: { baseURL: 'https://custom-deepseek.example.com' },
        }),
      );
    });
  });
});
```

- [ ] **Step 3: Run tests**

```bash
npm test
```

Expected: All 6 tests pass.

- [ ] **Step 4: Commit**

```bash
git add test/ vitest.config.ts
git commit -m "test: unit tests for DeepSeek node — tool_choice injection, credentials, config"
```

---

### Task 5: Integration test with live DeepSeek API

**Files:**
- Create: `test/integration.test.ts`

This test hits the real DeepSeek API to prove the tool_choice fix works end-to-end. It runs only when `DEEPSEEK_API_KEY` is set.

- [ ] **Step 1: Write the integration test**

```typescript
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
    const model = new ChatDeepSeek({
      apiKey: API_KEY!,
      model: 'deepseek-chat',
    });
    const bound = model.bindTools(tools, { tool_choice: 'auto' });

    const result = await bound.invoke([
      new SystemMessage('You are a helpful assistant.'),
      new HumanMessage('What is 2+2?'),
    ]);

    // DeepSeek V3 bug: even for "what is 2+2?" it calls read_graph
    expect(result.tool_calls?.length).toBeGreaterThan(0);
    expect(result.content).toBe('');
  }, 30000);

  it('tool_choice=none produces text response (the fix)', async () => {
    const model = new ChatDeepSeek({
      apiKey: API_KEY!,
      model: 'deepseek-chat',
    });
    const bound = model.bindTools(tools, { tool_choice: 'none' });

    const result = await bound.invoke([
      new SystemMessage('You are a helpful assistant.'),
      new HumanMessage('What is 2+2?'),
    ]);

    expect(result.content).toBeTruthy();
    expect(result.tool_calls?.length ?? 0).toBe(0);
  }, 30000);

  it('no tools produces text response (baseline)', async () => {
    const model = new ChatDeepSeek({
      apiKey: API_KEY!,
      model: 'deepseek-chat',
    });

    const result = await model.invoke([
      new SystemMessage('You are a helpful assistant. Be brief.'),
      new HumanMessage('What is 2+2?'),
    ]);

    expect(result.content).toBeTruthy();
    expect(String(result.content)).toContain('4');
  }, 30000);
});
```

- [ ] **Step 2: Run integration test**

```bash
DEEPSEEK_API_KEY=$(pass show services/deepseek/johnny5-cli) npm test -- test/integration.test.ts
```

Expected: All 3 tests pass, proving:
1. The bug exists (auto → tool call for simple math)
2. The fix works (none → text response)
3. Baseline behavior is correct (no tools → text)

- [ ] **Step 3: Commit**

```bash
git add test/integration.test.ts
git commit -m "test: integration tests proving tool_choice bug and fix against live DeepSeek API"
```

---

### Task 6: GitHub Actions publish workflow

**Files:**
- Create: `.github/workflows/publish.yml`

- [ ] **Step 1: Create the publish workflow**

```yaml
name: Publish to npm

on:
  push:
    tags:
      - 'v*'

permissions:
  contents: read
  id-token: write

jobs:
  publish:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          registry-url: 'https://registry.npmjs.org'
      - run: npm ci
      - run: npm run build
      - run: npm test
      - run: npm publish --provenance --access public
        env:
          NODE_AUTH_TOKEN: ${{ secrets.NPM_TOKEN }}
```

- [ ] **Step 2: Commit**

```bash
git add .github/
git commit -m "ci: GitHub Actions publish workflow with provenance"
```

---

### Task 7: Create GitHub repo and push

- [ ] **Step 1: Create the GitHub repo**

```bash
cd /home/meldrey/Projects/PRJ-n8n-deepseek-node
gh repo create n8n-nodes-deepseek-chat --public --source=. --description "n8n community node: DeepSeek Chat Model with proper tool_choice handling — fixes the infinite tool-calling loop bug"
```

- [ ] **Step 2: Push**

```bash
git push -u origin main
```

---

### Task 8: Write README

**Files:**
- Create: `README.md`

- [ ] **Step 1: Write the README**

The README should contain:

1. **Title + badges**: npm version, license, n8n community node badge
2. **The problem**: 1-2 paragraphs explaining the tool_choice bug with DeepSeek V3 in n8n's built-in node. Link to the upstream issues.
3. **The fix**: What this node does differently — uses `@langchain/deepseek`'s `ChatDeepSeek` instead of `ChatOpenAI`, exposes `tool_choice` as a configurable option.
4. **Installation**: `npm install n8n-nodes-deepseek-chat` in n8n's community nodes UI.
5. **Configuration**: Screenshot-ready description of each option (model, tool_choice, temperature, etc.).
6. **Usage with AI Agent**: Step-by-step: add node → connect to Agent → set tool_choice if needed.
7. **Compatibility**: n8n version requirements, tested DeepSeek models.
8. **Links**: DeepSeek API docs, upstream bug reports, LangChain deepseek package.
9. **Footer**: `Built with Claude (Opus 4.6) · Investigation, architecture, and implementation by J5 + Meldrey`

- [ ] **Step 2: Commit and push**

```bash
git add README.md
git commit -m "docs: README with problem description, installation, and usage"
git push
```

---

### Task 9: Install and test in n8n

- [ ] **Step 1: Build the package**

```bash
cd /home/meldrey/Projects/PRJ-n8n-deepseek-node
npm run build
npm pack
```

This creates `n8n-nodes-deepseek-chat-0.1.0.tgz`.

- [ ] **Step 2: Install in n8n**

```bash
# Copy the tarball to Kronos and install in n8n's container
scp n8n-nodes-deepseek-chat-0.1.0.tgz kronos:/tmp/
ssh kronos "docker exec n8n npm install /tmp/n8n-nodes-deepseek-chat-0.1.0.tgz"
ssh kronos "docker restart n8n"
```

- [ ] **Step 3: Verify node appears in n8n**

Open https://n8n.home.lan, create a new workflow, search for "DeepSeek Chat Model (Fixed)". It should appear in the node picker under AI > Language Models.

- [ ] **Step 4: Test in the Johnny5 workflow**

1. Open the Johnny5 workflow
2. Disconnect the current DeepSeek Chat Model node from the AI Agent
3. Add the new "DeepSeek Chat Model (Fixed)" node
4. Configure: model=deepseek-chat, select existing DeepSeek credential
5. Connect to the AI Agent's language model input
6. Test via the chat UI — should respond without infinite tool loops
7. Test via production webhook (curl through the ollama shim) — should also respond

- [ ] **Step 5: Commit any fixes discovered during testing**

```bash
git add -A
git commit -m "fix: adjustments from live n8n testing"
git push
```
