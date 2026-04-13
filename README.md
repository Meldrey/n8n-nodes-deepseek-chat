# n8n-nodes-deepseek-chat

**n8n community node: DeepSeek Chat Model with proper tool_choice handling.**

Fixes the infinite tool-calling loop bug in n8n's built-in DeepSeek node by using [`@langchain/deepseek`](https://www.npmjs.com/package/@langchain/deepseek)'s native `ChatDeepSeek` class instead of wrapping `ChatOpenAI`.

## The Problem

n8n's built-in DeepSeek Chat Model node uses `ChatOpenAI` from `@langchain/openai` pointed at DeepSeek's API. When an AI Agent node binds tools, LangChain defaults `tool_choice` to `"auto"`. DeepSeek V3 interprets `"auto"` as **"always call a tool"** — even for simple questions like "What is 2+2?"

The result: the agent enters an infinite tool-calling loop, hits max iterations (default 10), and errors out. Every time. With any tools attached.

This is a known, widely reported bug:
- [langchain-ai/langgraph#3097](https://github.com/langchain-ai/langgraph/issues/3097) — "DeepSeek V3 API Call Does Not Stop Automatically"
- [deepseek-ai/DeepSeek-V3#301](https://github.com/deepseek-ai/DeepSeek-V3/issues/301) — Same issue on DeepSeek's tracker
- [n8n Community](https://community.n8n.io/t/deepseek-llm-infinite-loop-on-tool-usage/69191) — "Deepseek LLM infinite loop on tool usage"
- [vLLM Forums](https://discuss.vllm.ai/t/deepseek-v3-tool-choice-auto-not-working-but-tool-choice-required-is-working/1006) — `tool_choice="auto"` broken across providers

## The Fix

This node:

1. Uses `ChatDeepSeek` from `@langchain/deepseek` — LangChain's official DeepSeek integration, not a ChatOpenAI shim
2. Exposes **Tool Choice** as a configurable option (`auto`, `none`, `required`) so you can control when the model calls tools
3. Overrides `bindTools()` to inject the configured `tool_choice` into every tool-binding call from the Agent framework

## Installation

In n8n: **Settings** > **Community Nodes** > **Install** > enter:

```
n8n-nodes-deepseek-chat
```

Or install manually:

```bash
npm install n8n-nodes-deepseek-chat
```

## Configuration

| Option | Default | Description |
|--------|---------|-------------|
| **Model** | `deepseek-chat` | `deepseek-chat` (V3, tool calling) or `deepseek-reasoner` (chain-of-thought, no tools) |
| **Tool Choice** | `auto` | `auto` = model decides (may over-trigger), `none` = never call tools, `required` = must call a tool |
| **Temperature** | `1` | Sampling randomness (0-2) |
| **Max Tokens** | `-1` | Max generation length (-1 = model default) |
| **Top P** | `1` | Nucleus sampling threshold |
| **Frequency Penalty** | `0` | Penalize repeated tokens (-2 to 2) |
| **Presence Penalty** | `0` | Penalize tokens that already appeared (-2 to 2) |
| **Timeout** | `360000` | Request timeout in ms |
| **Max Retries** | `2` | Retry attempts on failure |
| **Response Format** | `text` | `text` or `json_object` (include "json" in your prompt) |

## Usage with AI Agent

1. Add **DeepSeek Chat Model (Fixed)** node to your workflow
2. Connect it to the **AI Agent** node's Language Model input
3. Select your DeepSeek credential (reuses existing `deepSeekApi` credentials)
4. If using tools: consider setting **Tool Choice** to `none` for the first interaction, or leave at `auto` if you want tool calling (with the understanding that DeepSeek V3 may over-trigger)

## Credentials

This node uses the same `deepSeekApi` credential type as n8n's built-in DeepSeek node. If you already have DeepSeek credentials configured, they'll work automatically.

The **Base URL** field is visible (not hidden like the built-in node), so you can point at self-hosted DeepSeek instances or proxy endpoints.

## Compatibility

- **n8n:** >= 1.0.0
- **DeepSeek models:** `deepseek-chat` (V3), `deepseek-reasoner`
- **Node.js:** >= 18

## Development

```bash
git clone https://github.com/meldrey/n8n-nodes-deepseek-chat.git
cd n8n-nodes-deepseek-chat
npm install
npm run build
npm test
```

Integration tests require a DeepSeek API key:

```bash
DEEPSEEK_API_KEY=your-key npm test -- test/integration.test.ts
```

## License

MIT

---

Built with Claude (Opus 4.6) · Investigation, architecture, and implementation by J5 + Meldrey
