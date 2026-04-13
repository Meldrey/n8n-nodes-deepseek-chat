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
              { name: 'Auto', value: 'auto', description: 'Model decides whether to call tools (may over-trigger on DeepSeek V3)' },
              { name: 'None', value: 'none', description: 'Never call tools — always produce a text response' },
              { name: 'Required', value: 'required', description: 'Model must call at least one tool' },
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
            description: 'Maximum tokens to generate. -1 for model default.',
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
              { name: 'JSON', value: 'json_object', description: 'Guarantee valid JSON output (include "json" in your prompt)' },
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
