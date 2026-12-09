import { PlanSchema } from '@s2p/shared';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { makeRun } from '../infra/fixtures';
import { makeApp, stubPipeline, validStory } from './helpers';

let app: FastifyInstance;
afterEach(() => app?.close());

async function completedRun() {
  const ctx = await makeApp();
  app = ctx.app;
  const { runId } = (await app.inject({ method: 'POST', url: '/api/runs', payload: validStory })).json();
  await ctx.queue.idle();
  return { ...ctx, runId };
}

describe('GET /api/runs/:id/export', () => {
  it('exports Markdown with the five sections as an attachment (default format)', async () => {
    const { runId } = await completedRun();
    for (const url of [`/api/runs/${runId}/export`, `/api/runs/${runId}/export?format=md`]) {
      const res = await app.inject(url);
      expect(res.statusCode).toBe(200);
      expect(res.headers['content-type']).toContain('text/markdown');
      expect(res.headers['content-disposition']).toBe(`attachment; filename="plan-${runId}.md"`);
      for (const h of ['## Discovery', '## Tasks', '## Estimates', '## Developer Specs', '## Team']) {
        expect(res.body).toContain(h);
      }
      expect(res.body).toContain('# Reset');
    }
  });

  it('exports the Plan as JSON that validates against the schema', async () => {
    const { runId } = await completedRun();
    const res = await app.inject(`/api/runs/${runId}/export?format=json`);
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-disposition']).toContain('.json');
    expect(PlanSchema.safeParse(res.json()).success).toBe(true);
  });

  it('rejects unknown formats with 400', async () => {
    const { runId } = await completedRun();
    const res = await app.inject(`/api/runs/${runId}/export?format=pdf`);
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('VALIDATION_ERROR');
  });

  it('404s for unknown runs', async () => {
    ({ app } = await makeApp());
    const res = await app.inject('/api/runs/nope/export');
    expect(res.statusCode).toBe(404);
  });

  it('409s when the run is not completed', async () => {
    const ctx = await makeApp({ pipeline: stubPipeline(async () => Promise.reject(new Error('x'))) });
    app = ctx.app;
    await ctx.repo.create(makeRun('queued-run'));
    const res = await app.inject('/api/runs/queued-run/export');
    expect(res.statusCode).toBe(409);
    expect(res.json()).toMatchObject({ error: { code: 'CONFLICT' } });
    await ctx.repo.create(makeRun('weird', { status: 'completed' }));
    expect((await app.inject('/api/runs/weird/export')).statusCode).toBe(409);
  });
});
