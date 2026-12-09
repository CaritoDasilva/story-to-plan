import type { FastifyInstance } from 'fastify';
import { createPipeline, createProvider, type LLMProvider } from './engine';
import { buildApp } from './http/app';
import { InProcessJobQueue } from './infra/in-process-queue';
import { JsonFileRunRepository } from './infra/json-file-run-repository';
import { InMemoryRunRepository } from './infra/memory-run-repository';
import type { JobQueue } from './infra/ports';

export type Env = Record<string, string | undefined>;

export interface Composed {
  app: FastifyInstance;
  queue: JobQueue;
}

/**
 * Composition root: the only place that knows which adapters are used.
 * LLM_PROVIDER picks the model adapter, DATA_DIR switches persistence to JSON files,
 * RUN_CONCURRENCY bounds how many plans are generated at once, LOG_REQUESTS=true turns on
 * structured request logs.
 */
export async function composeApp(env: Env, overrides: { provider?: LLMProvider } = {}): Promise<Composed> {
  const provider = overrides.provider ?? createProvider(env);
  const repo = env.DATA_DIR ? new JsonFileRunRepository(env.DATA_DIR) : new InMemoryRunRepository();
  const queue = new InProcessJobQueue(Number(env.RUN_CONCURRENCY ?? 2));
  const app = await buildApp({
    pipeline: createPipeline({ provider }),
    repo,
    queue,
    logger: env.LOG_REQUESTS === 'true',
  });
  return { app, queue };
}
