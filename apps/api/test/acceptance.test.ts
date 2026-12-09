import { readFileSync } from 'node:fs';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PlanSchema, RunSchema, validatePlan, type Plan } from '@s2p/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { composeApp, type Composed } from '../src/compose';
import type { LLMProvider } from '../src/engine';

const story = readFileSync(new URL('../../../fixtures/ambiguous-story.txt', import.meta.url), 'utf8');

let composed: Composed | undefined;
afterEach(async () => {
  await composed?.app.close();
  composed = undefined;
});

async function generate(c: Composed, body: unknown) {
  const res = await c.app.inject({ method: 'POST', url: '/api/runs', payload: body as object });
  expect(res.statusCode).toBe(202);
  const { runId } = res.json() as { runId: string };
  await c.queue.idle();
  const run = RunSchema.parse((await c.app.inject({ method: 'GET', url: `/api/runs/${runId}` })).json());
  return { runId, run };
}

describe('acceptance: an ambiguous story becomes a validated plan (AC-1, AC-2, AC-5)', () => {
  it('returns discovery, tasks, estimates, developer specs and team that satisfy I1-I7', async () => {
    composed = await composeApp({ LLM_PROVIDER: 'mock' });
    const { runId, run } = await generate(composed, { story });

    expect(run.status).toBe('completed');
    expect(run.agents.map((a) => a.status)).toEqual(Array(5).fill('completed'));
    const plan = run.plan as Plan;
    expect(validatePlan(plan, { ambiguous: true })).toEqual({ ok: true, violations: [] });
    expect(plan.discovery.openQuestions.length).toBeGreaterThanOrEqual(3);
    expect(plan.tasks.length).toBeGreaterThan(0);
    expect(plan.devSpecs.length).toBeGreaterThan(0);
    expect(plan.team.length).toBeGreaterThan(0);

    const json = await composed.app.inject({ method: 'GET', url: `/api/runs/${runId}/export?format=json` });
    expect(PlanSchema.safeParse(json.json()).success).toBe(true);

    const md = await composed.app.inject({ method: 'GET', url: `/api/runs/${runId}/export?format=md` });
    for (const heading of ['## Discovery', '## Tasks', '## Estimates', '## Developer Specs', '## Team']) {
      expect(md.body).toContain(heading);
    }
  });

  it('works with file persistence enabled', async () => {
    const dir = mkdtempSync(join(tmpdir(), 's2p-'));
    try {
      composed = await composeApp({ LLM_PROVIDER: 'mock', DATA_DIR: dir, RUN_CONCURRENCY: '1' });
      const { run } = await generate(composed, { story });
      expect(run.status).toBe('completed');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('rejects a story that is too short with the error envelope', async () => {
    composed = await composeApp({});
    const res = await composed.app.inject({ method: 'POST', url: '/api/runs', payload: { story: 'short' } });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('VALIDATION_ERROR');
  });
});

describe('acceptance: a broken model fails the run clearly (AC-3)', () => {
  it('ends failed and names the agent after two invalid answers', async () => {
    const broken: LLMProvider = { name: 'broken', model: 'x', generate: async () => ({ nonsense: true }) };
    composed = await composeApp({}, { provider: broken });
    const { run } = await generate(composed, { story });

    expect(run.status).toBe('failed');
    expect(run.error?.code).toBe('AGENT_FAILED');
    expect(run.error?.message).toContain('discovery');
    expect(run.agents.find((a) => a.name === 'discovery')?.status).toBe('failed');
  });
});
