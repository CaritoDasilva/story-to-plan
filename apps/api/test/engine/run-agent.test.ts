import { describe, expect, it } from 'vitest';
import { AgentFailedError, type RunEvent } from '@s2p/shared';
import { teamAgent } from '../../src/engine/agents';
import { runAgent } from '../../src/engine/run-agent';
import type { GenerateRequest, LLMProvider } from '../../src/engine/providers/types';

const good = { team: [{ role: 'qa', seniority: 'mid', allocation: 0.5, reason: 'r' }] };
const ctx = { input: { story: 'As a user I want a thing that works' } };

function setup(answers: Array<unknown | Error>) {
  const prompts: string[] = [];
  const events: RunEvent[] = [];
  let t = 0;
  const provider: LLMProvider = {
    name: 'fake',
    model: 'f',
    async generate(req: GenerateRequest) {
      prompts.push(req.prompt);
      const a = answers.shift();
      if (a instanceof Error) throw a;
      return a;
    },
  };
  const deps = { provider, emit: (e: RunEvent) => events.push(e), now: () => new Date(1_000_000 + 250 * t++) };
  return { prompts, events, deps };
}

describe('runAgent (Loop Guard)', () => {
  it('emits started then completed with durationMs on first-attempt success', async () => {
    const { events, deps } = setup([good]);
    expect(await runAgent(teamAgent, ctx, deps)).toEqual(good);
    expect(events.map((e) => e.type)).toEqual(['agent.started', 'agent.completed']);
    expect(events[1]).toMatchObject({ agent: 'team', durationMs: 250 });
  });

  it('retries once with the validation error appended, then succeeds', async () => {
    const { events, prompts, deps } = setup([{ team: 'nope' }, good]);
    expect(await runAgent(teamAgent, ctx, deps)).toEqual(good);
    expect(events.map((e) => e.type)).toEqual(['agent.started', 'agent.retrying', 'agent.completed']);
    expect(events[1]).toMatchObject({ attempt: 2 });
    expect(prompts[1]).toContain('previous answer was invalid');
    expect(prompts[1]).toContain(prompts[0]!);
  });

  it('parses string output as JSON', async () => {
    const { deps } = setup([JSON.stringify(good)]);
    expect(await runAgent(teamAgent, ctx, deps)).toEqual(good);
  });

  it('fails with AgentFailedError after the second invalid answer', async () => {
    const { events, prompts, deps } = setup(['not json', []]);
    const err = await runAgent(teamAgent, ctx, deps).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(AgentFailedError);
    expect((err as AgentFailedError).agent).toBe('team');
    expect(events.map((e) => e.type)).toEqual(['agent.started', 'agent.retrying', 'agent.failed']);
    expect(prompts).toHaveLength(2);
  });

  it('treats provider errors (including non-Error throws) as failed attempts', async () => {
    const { events, deps } = setup([new Error('network'), new Error('network again')]);
    await expect(runAgent(teamAgent, ctx, deps)).rejects.toThrow(/network again/);
    expect(events[1]).toMatchObject({ type: 'agent.retrying', reason: 'network' });

    const s = setup([]);
    s.deps.provider.generate = async () => Promise.reject('plain string');
    await expect(runAgent(teamAgent, ctx, s.deps)).rejects.toThrow(/plain string/);
  });
});
