import { describe, expect, it } from 'vitest';
import { AGENT_NAMES } from '@s2p/shared';
import type { Discovery, Task } from '@s2p/shared';
import { AGENTS } from '../../src/engine/agents';
import { PROMPTS } from '../../src/engine/prompts';

const input = { story: 'As a user I want to do things with the app', context: 'ctx' };
const discovery = { risks: [{ description: 'r', impact: 'low' }] } as unknown as Discovery;
const tasks = [{ id: 'T-001' }] as unknown as Task[];

describe('agents', () => {
  it('has one agent per AGENT_NAMES entry with its own system prompt', () => {
    const names = Object.values(AGENTS).map((a) => a.name).sort();
    expect(names).toEqual([...AGENT_NAMES].sort());
    for (const a of Object.values(AGENTS)) expect(a.system).toBe(PROMPTS[a.name]);
  });

  it('gives each agent only the slice it needs', () => {
    const ctx = { input, discovery, tasks };
    expect(AGENTS.discoveryAgent.slice(ctx)).toEqual({ story: input.story, context: 'ctx' });
    expect(AGENTS.decomposerAgent.slice(ctx)).toEqual({ story: input.story, discovery });
    expect(AGENTS.estimatorAgent.slice(ctx)).toEqual({ tasks, risks: discovery.risks });
    expect(AGENTS.specWriterAgent.slice(ctx)).toEqual({ story: input.story, tasks });
    expect(AGENTS.teamAgent.slice(ctx)).toEqual({ tasks, discovery });
    expect(AGENTS.estimatorAgent.slice({ input, tasks })).toEqual({ tasks, risks: undefined });
  });
});
