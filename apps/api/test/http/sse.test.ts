import type { AddressInfo } from 'node:net';
import type { EmitEvent, PlanPipeline } from '@s2p/shared';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { EventBus } from '../../src/infra/event-bus';
import { makePlan, makeRun } from '../infra/fixtures';
import { at, makeApp, validStory } from './helpers';

let app: FastifyInstance;
afterEach(() => app?.close());

const listen = async (): Promise<string> => {
  await app.listen({ port: 0, host: '127.0.0.1' });
  return `http://127.0.0.1:${(app.server.address() as AddressInfo).port}`;
};

const parse = (text: string) =>
  text
    .split('\n\n')
    .filter(Boolean)
    .map((c) => JSON.parse(c.replace(/^data: /, '')));

const gate = () => {
  let open!: () => void;
  const promise = new Promise<void>((r) => (open = r));
  return { promise, open };
};

describe('GET /api/runs/:id/events', () => {
  it('404s for unknown runs', async () => {
    ({ app } = await makeApp());
    const res = await app.inject('/api/runs/nope/events');
    expect(res.statusCode).toBe(404);
    expect(res.json().error.code).toBe('NOT_FOUND');
  });

  it('replays past events and closes when the run is already finished', async () => {
    const ctx = await makeApp({
      pipeline: {
        run: async (_i, emit: EmitEvent) => {
          emit({ type: 'agent.started', agent: 'discovery', at });
          emit({ type: 'agent.completed', agent: 'discovery', at, durationMs: 1 });
          return makePlan();
        },
      },
    });
    app = ctx.app;
    const { runId } = (await app.inject({ method: 'POST', url: '/api/runs', payload: validStory })).json();
    await ctx.queue.idle();
    const base = await listen();
    const res = await fetch(`${base}/api/runs/${runId}/events`);
    expect(res.headers.get('content-type')).toBe('text/event-stream');
    const events = parse(await res.text());
    expect(events.map((e) => e.type)).toEqual(['agent.started', 'agent.completed', 'run.completed']);
  });

  it('streams live events then closes at run end', async () => {
    const g = gate();
    const pipeline: PlanPipeline = {
      run: async (_i, emit) => {
        emit({ type: 'agent.started', agent: 'discovery', at });
        await g.promise;
        return makePlan();
      },
    };
    const ctx = await makeApp({ pipeline });
    app = ctx.app;
    const base = await listen();
    const { runId } = (await app.inject({ method: 'POST', url: '/api/runs', payload: validStory })).json();
    const res = await fetch(`${base}/api/runs/${runId}/events`);
    const reader = res.body!.getReader();
    const dec = new TextDecoder();
    let buf = '';
    const first = await reader.read();
    buf += dec.decode(first.value);
    expect(parse(buf)[0].type).toBe('agent.started');
    g.open();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += dec.decode(value);
    }
    expect(parse(buf).map((e) => e.type)).toEqual(['agent.started', 'run.completed']);
  });

  it('removes the subscriber when the client disconnects', async () => {
    const bus = new EventBus();
    let subs = 0;
    let unsubs = 0;
    const orig = bus.subscribe.bind(bus);
    bus.subscribe = (id, l) => {
      subs++;
      const un = orig(id, l);
      return () => {
        unsubs++;
        un();
      };
    };
    const g = gate();
    const ctx = await makeApp({ bus, pipeline: { run: async () => (await g.promise, makePlan()) } });
    app = ctx.app;
    const base = await listen();
    const { runId } = (await app.inject({ method: 'POST', url: '/api/runs', payload: validStory })).json();
    const ac = new AbortController();
    const res = await fetch(`${base}/api/runs/${runId}/events`, { signal: ac.signal });
    expect(res.status).toBe(200);
    ac.abort();
    await expect.poll(() => unsubs).toBe(1);
    expect(subs).toBe(1);
    g.open();
    await ctx.queue.idle();
  });

  it('closes open streams when the app shuts down', async () => {
    const g = gate();
    const ctx = await makeApp({ pipeline: { run: async () => (await g.promise, makePlan()) } });
    app = ctx.app;
    const base = await listen();
    const { runId } = (await app.inject({ method: 'POST', url: '/api/runs', payload: validStory })).json();
    const res = await fetch(`${base}/api/runs/${runId}/events`);
    const reading = res.text();
    await app.close();
    await expect(reading).resolves.toBe('');
    g.open();
  });

  it('synthesizes a terminal event for finished runs with no in-memory history', async () => {
    const ctx = await makeApp();
    app = ctx.app;
    await ctx.repo.create(makeRun('done', { status: 'completed', plan: makePlan() }));
    await ctx.repo.create(makeRun('bad', { status: 'failed', error: { code: 'AGENT_FAILED', message: 'x' } }));
    await ctx.repo.create(makeRun('bad2', { status: 'failed' }));
    const base = await listen();
    expect(parse(await (await fetch(`${base}/api/runs/done/events`)).text())).toEqual([
      { type: 'run.completed', at: '2026-01-01T00:00:00.000Z' },
    ]);
    expect(parse(await (await fetch(`${base}/api/runs/bad/events`)).text())[0].error.code).toBe('AGENT_FAILED');
    expect(parse(await (await fetch(`${base}/api/runs/bad2/events`)).text())[0].error.code).toBe('INTERNAL');
  });
});
