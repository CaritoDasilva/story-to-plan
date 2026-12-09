import { describe, expect, it } from 'vitest';
import { createProvider, DEFAULT_MODEL } from '../../src/engine/providers/factory';

describe('createProvider', () => {
  it('defaults to the mock provider', () => {
    expect(createProvider({}).name).toBe('mock');
    expect(createProvider({ LLM_PROVIDER: 'mock' }).name).toBe('mock');
  });

  it('builds the anthropic provider with the default or configured model', () => {
    const a = createProvider({ LLM_PROVIDER: 'anthropic', ANTHROPIC_API_KEY: 'k' });
    expect([a.name, a.model]).toEqual(['anthropic', DEFAULT_MODEL]);
    expect(DEFAULT_MODEL).toBe('claude-sonnet-5-5');
    expect(createProvider({ LLM_PROVIDER: 'anthropic', ANTHROPIC_API_KEY: 'k', ANTHROPIC_MODEL: 'x' }).model).toBe('x');
  });

  it('rejects a missing key and unknown providers', () => {
    expect(() => createProvider({ LLM_PROVIDER: 'anthropic' })).toThrow(/ANTHROPIC_API_KEY/);
    expect(() => createProvider({ LLM_PROVIDER: 'gpt' })).toThrow(/Unknown LLM_PROVIDER "gpt"/);
  });
});
