import { AgentFailedError, type EmitEvent, type PlanPipeline, type Run } from '@s2p/shared';
import { describe, expect, it, vi } from 'vitest';
import { RunService } from '../../src/http/run-service';
import { EventBus } from '../../src/infra/event-bus';
import { InProcessJobQueue } from '../../src/infra/in-process-queue';
import { InMemoryRunRepository } from '../../src/infra/memory-run-repository';
import { makePlan } from '../infra/fixtures';

const input = { story: 'As a user I want to reset my password by email.' };
const at = '2026-01-01T00:00:00.000Z';

function setup(run: PlanPipeline['run'], withLog = true) {
  const repo = new InMemoryRunRepository();
  const queue = new InProcessJobQueue(1);
  const bus = new EventBus();
  const log = vi.fn();
  let n = 0;
  const service = new RunService({
    pipeline: { run },
    repo,
    queue,
    bus,
    now: () => at,
    newId: () => `run-${++n}`,
    ...(withLog ? { log } : {}),
  });
  return { service, repo, queue, bus, log };
}

describe('RunService', () => {
  it('creates a queued run with one queued state per agent', async () => {
    const { service, repo, queue } = setup(async () => makePlan());
    const run = await service.createRun(input);
    expect(run.status).toBe('queued');
    expect(run.agents.map((a) => [a.name, a.status, a.attempts])).toEqual([
      ['discovery', 'queued', 0],
      ['decomposer', 'queued', 0],
      ['estimator', 'queued', 0],
      ['specWriter', 'queued', 0],
      ['team', 'queued', 0],
    ]);
    expect(await service.getRun(run.id)).toBeDefined();
    await queue.idle();
    expect((await repo.get(run.id))?.status).toBe('completed');
    expect(await service.getRun('zzz')).toBeUndefined();
  });

  it('maps events onto agent states, stores the plan and emits run.completed', async () => {
    const plan = makePlan();
    const { service, repo, queue, bus } = setup(async (_i, emit: EmitEvent) => {
      emit({ type: 'agent.started', agent: 'discovery', at });
      emit({ type: 'agent.retrying', agent: 'discovery', attempt: 2, reason: 'bad json', at });
      emit({ type: 'agent.started', agent: 'discovery', at: 'later' });
      emit({ type: 'agent.completed', agent: 'discovery', at, durationMs: 5 });
      emit({ type: 'agent.started', agent: 'team', at });
      emit({ type: 'agent.failed', agent: 'team', at, error: 'nope' });
      emit({ type: 'run.completed', at });
      return plan;
    });
    const run = await service.createRun(input);
    const seen: string[] = [];
    bus.subscribe(run.id, (e) => seen.push(e.type));
    await queue.idle();
    const saved = (await repo.get(run.id)) as Run;
    expect(saved.status).toBe('completed');
    expect(saved.plan).toEqual(plan);
    const d = saved.agents.find((a) => a.name === 'discovery')!;
    expect(d).toMatchObject({ status: 'completed', attempts: 2, startedAt: at, endedAt: at });
    expect(saved.agents.find((a) => a.name === 'team')).toMatchObject({ status: 'failed', error: 'nope' });
    expect(seen.at(-1)).toBe('run.completed');
    expect(seen.filter((t) => t === 'run.completed')).toHaveLength(1);
  });

  it('fails the run with AGENT_FAILED naming the agent', async () => {
    const { service, repo, queue, bus, log } = setup(async () => {
      throw new AgentFailedError('estimator', 'invalid json');
    });
    const run = await service.createRun(input);
    await queue.idle();
    const saved = (await repo.get(run.id)) as Run;
    expect(saved.status).toBe('failed');
    expect(saved.error?.code).toBe('AGENT_FAILED');
    expect(saved.error?.message).toContain('estimator');
    expect(bus.isFinished(run.id)).toBe(true);
    expect(log).toHaveBeenCalledWith(expect.objectContaining({ runId: run.id, code: 'AGENT_FAILED' }), 'run failed');
  });

  it('maps unknown errors (including non-Error throws) to INTERNAL without leaking details', async () => {
    const { service, repo, queue } = setup(async () => {
      throw 'secret detail';
    }, false);
    const run = await service.createRun(input);
    await queue.idle();
    const saved = (await repo.get(run.id)) as Run;
    expect(saved.error).toEqual({ code: 'INTERNAL', message: expect.not.stringContaining('secret') });
    const s2 = setup(async () => {
      throw new Error('db down');
    });
    const r2 = await s2.service.createRun(input);
    await s2.queue.idle();
    expect((await s2.repo.get(r2.id))?.error?.code).toBe('INTERNAL');
  });

  it('logs persist failures during events and still publishes run.failed if the final save fails', async () => {
    const { service, repo, queue, bus, log } = setup(async (_i, emit) => {
      emit({ type: 'agent.started', agent: 'discovery', at });
      throw new Error('boom');
    });
    const real = repo.update.bind(repo);
    let calls = 0;
    repo.update = async (r) => {
      calls++;
      if (calls >= 2) throw new Error('disk full');
      return real(r);
    };
    const run = await service.createRun(input);
    const seen: string[] = [];
    bus.subscribe(run.id, (e) => seen.push(e.type));
    await queue.idle();
    expect(log).toHaveBeenCalledWith(expect.objectContaining({ runId: run.id }), 'persist failed');
    expect(seen).toContain('run.failed');
  });
});
