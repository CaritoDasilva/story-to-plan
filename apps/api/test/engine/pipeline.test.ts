import { describe, expect, it } from 'vitest';
import { AgentFailedError, validatePlan, type AgentName, type RunEvent, type StoryInput } from '@s2p/shared';
import { createPipeline, PlanInvalidError, MockProvider } from '../../src/engine';
import type { GenerateRequest, LLMProvider } from '../../src/engine';

const stories: StoryInput[] = [
  { story: 'Let users reset their password somehow' },
  { title: 'Orders', story: 'As a customer I want to track my orders in a dashboard with filters by status and date. '.repeat(4), context: 'B2C shop' },
  { story: 'As an operator I want a reporting module with exports, scheduled emails, audit trails and role based access. '.repeat(8) },
];

const wrap = (inner: LLMProvider, hook: (req: GenerateRequest, out: unknown) => Promise<unknown> | unknown): LLMProvider => ({
  name: inner.name,
  model: inner.model,
  generate: async (req) => hook(req, await inner.generate(req)),
});

describe('createPipeline', () => {
  it.each(stories)('produces a valid plan with MockProvider (%#)', async (story) => {
    const events: RunEvent[] = [];
    const plan = await createPipeline({ provider: new MockProvider(), now: () => new Date('2026-01-01T00:00:00Z') }).run(story, (e) => events.push(e));
    expect(validatePlan(plan, { ambiguous: plan.discovery.uncertaintyLevel !== 'low' })).toEqual({ ok: true, violations: [] });
    expect(plan.meta).toEqual({ provider: 'mock', model: 'mock-1', generatedAt: '2026-01-01T00:00:00.000Z' });
    expect(plan.tasks.length).toBeGreaterThanOrEqual(4);
    expect(plan.totals.expectedHours).toBeGreaterThan(0);
  });

  it('works with the default clock', async () => {
    const plan = await createPipeline({ provider: new MockProvider() }).run(stories[0]!, () => undefined);
    expect(Number.isNaN(Date.parse(plan.meta.generatedAt))).toBe(false);
  });

  it('emits events in tier order: discovery, decomposer, then tier 2 in parallel', async () => {
    const events: RunEvent[] = [];
    await createPipeline({ provider: new MockProvider() }).run(stories[1]!, (e) => events.push(e));
    const seq = events.map((e) => `${e.type}:${'agent' in e ? e.agent : ''}`);
    expect(seq.slice(0, 4)).toEqual(['agent.started:discovery', 'agent.completed:discovery', 'agent.started:decomposer', 'agent.completed:decomposer']);
    const tier2 = seq.slice(4);
    expect(tier2.slice(0, 3).every((s) => s.startsWith('agent.started'))).toBe(true);
    expect(tier2.slice(3).every((s) => s.startsWith('agent.completed'))).toBe(true);
    expect(new Set(tier2.map((s) => s.split(':')[1]))).toEqual(new Set(['estimator', 'specWriter', 'team']));
  });

  it('runs tier 2 in parallel (total time < sum of delays)', async () => {
    const DELAY = 120;
    const slow = wrap(new MockProvider(), async (req, out) => {
      if (['estimator', 'specWriter', 'team'].includes(req.agent)) await new Promise((r) => setTimeout(r, DELAY));
      return out;
    });
    const t0 = Date.now();
    await createPipeline({ provider: slow }).run(stories[0]!, () => undefined);
    const elapsed = Date.now() - t0;
    expect(elapsed).toBeGreaterThanOrEqual(DELAY - 10);
    expect(elapsed).toBeLessThan(DELAY * 3);
  });

  it('retries once then succeeds, emitting agent.retrying before agent.completed', async () => {
    let bad = true;
    const flaky = wrap(new MockProvider(), (req, out) => {
      if (req.agent === 'decomposer' && bad) {
        bad = false;
        return { tasks: [] };
      }
      return out;
    });
    const events: RunEvent[] = [];
    const plan = await createPipeline({ provider: flaky }).run(stories[0]!, (e) => events.push(e));
    expect(plan.tasks.length).toBeGreaterThan(0);
    const dec = events.filter((e) => 'agent' in e && e.agent === 'decomposer').map((e) => e.type);
    expect(dec).toEqual(['agent.started', 'agent.retrying', 'agent.completed']);
  });

  it('rejects with AgentFailedError when an agent returns invalid JSON twice', async () => {
    const broken = wrap(new MockProvider(), (req, out) => (req.agent === 'estimator' ? { estimates: 'bad' } : out));
    const events: RunEvent[] = [];
    const err = await createPipeline({ provider: broken }).run(stories[0]!, (e) => events.push(e)).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(AgentFailedError);
    expect((err as AgentFailedError).agent).toBe('estimator' satisfies AgentName);
    const est = events.filter((e) => 'agent' in e && e.agent === 'estimator').map((e) => e.type);
    expect(est).toEqual(['agent.started', 'agent.retrying', 'agent.failed']);
  });

  it('throws PlanInvalidError when zod-valid output breaks invariants (I5)', async () => {
    const bad = wrap(new MockProvider(), (req, out) =>
      req.agent === 'specWriter'
        ? { devSpecs: (out as { devSpecs: { taskIds: string[] }[] }).devSpecs.map((d) => ({ ...d, taskIds: d.taskIds.slice(1) })) }
        : out,
    );
    const err = await createPipeline({ provider: bad }).run(stories[0]!, () => undefined).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(PlanInvalidError);
    expect((err as PlanInvalidError).violations.some((v) => v.code === 'I5')).toBe(true);
    expect((err as PlanInvalidError).message).toContain('I5');
  });

  it('reports dependency cycles as I2 instead of crashing on totals', async () => {
    const cyc = wrap(new MockProvider(), (req, out) =>
      req.agent === 'decomposer'
        ? { tasks: (out as { tasks: { dependsOn: string[] }[] }).tasks.map((t, i, all) => (i === 0 ? { ...t, dependsOn: [(all[1] as unknown as { id: string }).id] } : t)) }
        : out,
    );
    const err = await createPipeline({ provider: cyc }).run(stories[0]!, () => undefined).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(PlanInvalidError);
    expect((err as PlanInvalidError).violations.map((v) => v.code)).toContain('I2');
  });
});
