import { zodToJsonSchema } from 'zod-to-json-schema';
import type { GenerateRequest, LLMProvider } from './types';

/** Minimal shape of `@anthropic-ai/sdk` client.messages.create that we rely on. */
export interface AnthropicClient {
  messages: {
    create(
      params: Record<string, unknown>,
      options?: { signal?: AbortSignal },
    ): Promise<{ content: ReadonlyArray<{ type: string; input?: unknown }> }>;
  };
}

export interface AnthropicProviderOptions {
  client: AnthropicClient;
  model: string;
  timeoutMs: number;
}

const TOOL = 'submit';

/** Forces a `submit` tool call whose input schema comes from the agent's zod schema. */
export class AnthropicProvider implements LLMProvider {
  readonly name = 'anthropic';
  readonly model: string;
  private readonly client: AnthropicClient;
  private readonly timeoutMs: number;

  constructor(opts: AnthropicProviderOptions) {
    this.client = opts.client;
    this.model = opts.model;
    this.timeoutMs = opts.timeoutMs;
  }

  async generate(req: GenerateRequest): Promise<unknown> {
    const { $schema: _omit, ...inputSchema } = zodToJsonSchema(req.schema, { $refStrategy: 'none' }) as Record<string, unknown>;
    const controller = new AbortController();
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        reject(new Error(`Anthropic request timed out after ${this.timeoutMs}ms (agent ${req.agent})`));
      }, this.timeoutMs);
    });
    try {
      const call = this.client.messages.create(
        {
          model: this.model,
          max_tokens: 4096,
          system: req.system,
          messages: [{ role: 'user', content: req.prompt }],
          tools: [{ name: TOOL, description: 'Submit the structured result.', input_schema: inputSchema }],
          tool_choice: { type: 'tool', name: TOOL },
        },
        { signal: controller.signal },
      );
      const res = await Promise.race([call, timeout]);
      const block = res.content.find((b) => b.type === 'tool_use');
      if (!block) throw new Error(`Anthropic response had no tool_use block (agent ${req.agent})`);
      return block.input;
    } finally {
      clearTimeout(timer);
    }
  }
}
