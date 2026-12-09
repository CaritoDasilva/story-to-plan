import { afterEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { makeApp, validStory } from './helpers';

let app: FastifyInstance;
afterEach(() => app?.close());

describe('health, create and get', () => {
  it('GET /api/health', async () => {
    ({ app } = await makeApp());
    const res = await app.inject('/api/health');
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: 'ok' });
  });

  it('POST /api/runs accepts a valid story and the run completes', async () => {
    const ctx = await makeApp();
    app = ctx.app;
    const res = await app.inject({ method: 'POST', url: '/api/runs', payload: validStory });
    expect(res.statusCode).toBe(202);
    const { runId } = res.json();
    expect(runId).toBe('run-1');
    await ctx.queue.idle();
    const got = await app.inject(`/api/runs/${runId}`);
    expect(got.statusCode).toBe(200);
    expect(got.json()).toMatchObject({ id: runId, status: 'completed', input: validStory });
  });

  it('uses default clock and id generator when not injected', async () => {
    const { buildApp } = await import('../../src/http/app');
    const { InMemoryRunRepository } = await import('../../src/infra/memory-run-repository');
    const { InProcessJobQueue } = await import('../../src/infra/in-process-queue');
    const { stubPipeline } = await import('./helpers');
    const queue = new InProcessJobQueue();
    app = await buildApp({ pipeline: stubPipeline(), repo: new InMemoryRunRepository(), queue, logger: false });
    const res = await app.inject({ method: 'POST', url: '/api/runs', payload: validStory });
    await queue.idle();
    const run = (await app.inject(`/api/runs/${res.json().runId}`)).json();
    expect(run.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(new Date(run.createdAt).toString()).not.toBe('Invalid Date');
  });

  it('POST /api/runs rejects invalid stories with the error envelope', async () => {
    ({ app } = await makeApp());
    const res = await app.inject({ method: 'POST', url: '/api/runs', payload: { story: 'short' } });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('VALIDATION_ERROR');
    expect(res.json().error.message).toContain('story');
    const empty = await app.inject({ method: 'POST', url: '/api/runs' });
    expect(empty.statusCode).toBe(400);
    expect(empty.json().error.message).toContain('body');
  });

  it('rejects malformed JSON with VALIDATION_ERROR', async () => {
    ({ app } = await makeApp());
    const res = await app.inject({
      method: 'POST',
      url: '/api/runs',
      headers: { 'content-type': 'application/json' },
      payload: '{bad',
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('VALIDATION_ERROR');
  });

  it('GET unknown run and unknown route return NOT_FOUND', async () => {
    ({ app } = await makeApp());
    const res = await app.inject('/api/runs/nope');
    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({ error: { code: 'NOT_FOUND', message: 'Run not found' } });
    const route = await app.inject('/api/nothing');
    expect(route.statusCode).toBe(404);
    expect(route.json().error.code).toBe('NOT_FOUND');
  });

  it('unexpected errors become INTERNAL without leaking details', async () => {
    const ctx = await makeApp();
    app = ctx.app;
    ctx.repo.get = async () => {
      throw new Error('secret db password');
    };
    const res = await app.inject('/api/runs/x');
    expect(res.statusCode).toBe(500);
    expect(res.json()).toEqual({ error: { code: 'INTERNAL', message: 'Internal server error' } });
  });
});
