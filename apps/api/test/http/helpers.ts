import type { Plan, PlanPipeline } from '@s2p/shared';
import { buildApp, type AppDeps } from '../../src/http/app';
import { InProcessJobQueue } from '../../src/infra/in-process-queue';
import { InMemoryRunRepository } from '../../src/infra/memory-run-repository';
import { makePlan } from '../infra/fixtures';

export const validStory = { title: 'Reset', story: 'As a user I want to reset my password by email.' };
export const at = '2026-01-01T00:00:00.000Z';

export const stubPipeline = (impl?: PlanPipeline['run']): PlanPipeline => ({
  run: impl ?? (async (): Promise<Plan> => makePlan()),
});

export async function makeApp(over: Partial<AppDeps> = {}) {
  const repo = new InMemoryRunRepository();
  const queue = new InProcessJobQueue(2);
  let n = 0;
  const app = await buildApp({
    pipeline: stubPipeline(),
    repo,
    queue,
    now: () => at,
    newId: () => `run-${++n}`,
    ...over,
  });
  return { app, repo, queue };
}
