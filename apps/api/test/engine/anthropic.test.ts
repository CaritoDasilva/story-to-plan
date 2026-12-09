import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { AnthropicProvider, type AnthropicClient } from '../../src/engine/providers/anthropic';

const schema = z.object({ a: z.number() });
const req = { agent: 'team' as const, system: 'sys', prompt: 'p', input: {}, schema };
const fake = (create: AnthropicClient['messages']['create']): AnthropicClient => ({ messages: { create } });

describe('AnthropicProvider', () => {
  it('forces the submit tool and returns the tool_use input', async () => {
    const create = vi.fn().mockResolvedValue({ content: [{ type: 'text' }, { type: 'tool_use', input: { a: 1 } }] });
    const p = new AnthropicProvider({ client: fake(create), model: 'm-1', timeoutMs: 1000 });
    expect(await p.generate(req)).toEqual({ a: 1 });
    expect([p.name, p.model]).toEqual(['anthropic', 'm-1']);
    const params = create.mock.calls[0]![0] as Record<string, any>;
    expect(params.model).toBe('m-1');
    expect(params.tool_choice).toEqual({ type: 'tool', name: 'submit' });
    expect(params.tools[0].name).toBe('submit');
    expect(params.tools[0].input_schema.type).toBe('object');
    expect(params.tools[0].input_schema.$schema).toBeUndefined();
    expect(params.messages).toEqual([{ role: 'user', content: 'p' }]);
  });

  it('throws a clear error when there is no tool_use block', async () => {
    const create = vi.fn().mockResolvedValue({ content: [{ type: 'text' }] });
    const p = new AnthropicProvider({ client: fake(create), model: 'm', timeoutMs: 1000 });
    await expect(p.generate(req)).rejects.toThrow(/no tool_use block/);
  });

  it('times out and aborts the request', async () => {
    let signal: AbortSignal | undefined;
    const create = vi.fn((_p: unknown, o?: { signal?: AbortSignal }) => {
      signal = o?.signal;
      return new Promise<never>(() => undefined);
    });
    const p = new AnthropicProvider({ client: fake(create), model: 'm', timeoutMs: 20 });
    await expect(p.generate(req)).rejects.toThrow(/timed out after 20ms/);
    expect(signal?.aborted).toBe(true);
  });

  it('propagates client errors', async () => {
    const create = vi.fn().mockRejectedValue(new Error('boom'));
    const p = new AnthropicProvider({ client: fake(create), model: 'm', timeoutMs: 1000 });
    await expect(p.generate(req)).rejects.toThrow('boom');
  });
});
