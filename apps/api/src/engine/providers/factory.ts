import Anthropic from '@anthropic-ai/sdk';
import { AnthropicProvider, type AnthropicClient } from './anthropic';
import { MockProvider } from './mock';
import type { LLMProvider } from './types';

export const DEFAULT_MODEL = 'claude-sonnet-5-5';
const TIMEOUT_MS = 60_000;

/** LLM_PROVIDER: 'mock' (default) | 'anthropic' (requires ANTHROPIC_API_KEY). */
export function createProvider(env: Record<string, string | undefined>): LLMProvider {
  const kind = env.LLM_PROVIDER ?? 'mock';
  if (kind === 'mock') return new MockProvider();
  if (kind === 'anthropic') {
    if (!env.ANTHROPIC_API_KEY) throw new Error('LLM_PROVIDER=anthropic requires ANTHROPIC_API_KEY');
    const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY }) as unknown as AnthropicClient;
    return new AnthropicProvider({ client, model: env.ANTHROPIC_MODEL ?? DEFAULT_MODEL, timeoutMs: TIMEOUT_MS });
  }
  throw new Error(`Unknown LLM_PROVIDER "${kind}" (expected "mock" or "anthropic")`);
}
