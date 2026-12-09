import { randomUUID } from 'node:crypto';
import Fastify, { type FastifyInstance } from 'fastify';
import { StoryInputSchema, type PlanPipeline } from '@s2p/shared';
import { EventBus } from '../infra/event-bus';
import type { Clock, IdGenerator, JobQueue, RunRepository } from '../infra/ports';
import { invalid, notFound, toEnvelope } from './errors';
import { RunService } from './run-service';

export interface AppDeps {
  pipeline: PlanPipeline;
  repo: RunRepository;
  queue: JobQueue;
  bus?: EventBus;
  now?: Clock;
  newId?: IdGenerator;
  rateLimit?: { max: number; timeWindow: number | string };
  bodyLimit?: number;
  logger?: boolean;
}

export async function buildApp(deps: AppDeps): Promise<FastifyInstance> {
  const app = Fastify({ logger: deps.logger ?? false, bodyLimit: deps.bodyLimit ?? 64 * 1024 });
  const bus = deps.bus ?? new EventBus();
  const service = new RunService({
    pipeline: deps.pipeline,
    repo: deps.repo,
    queue: deps.queue,
    bus,
    now: deps.now ?? (() => new Date().toISOString()),
    newId: deps.newId ?? randomUUID,
    log: (obj, msg) => app.log.info(obj, msg),
  });

  app.setErrorHandler((err, req, reply) => {
    const { statusCode, body } = toEnvelope(err);
    if (statusCode >= 500) req.log.error({ err }, 'unhandled error');
    return reply.status(statusCode).send(body);
  });
  app.setNotFoundHandler((_req, reply) => reply.status(404).send(toEnvelope(notFound('Route')).body));

  app.get('/api/health', async () => ({ status: 'ok' }));

  app.post('/api/runs', async (req, reply) => {
    const parsed = StoryInputSchema.safeParse(req.body);
    if (!parsed.success) {
      throw invalid(parsed.error.issues.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`).join('; '));
    }
    const run = await service.createRun(parsed.data);
    req.log.info({ runId: run.id }, 'run accepted');
    return reply.status(202).send({ runId: run.id });
  });

  app.get<{ Params: { id: string } }>('/api/runs/:id', async (req) => {
    const run = await service.getRun(req.params.id);
    if (!run) throw notFound('Run');
    return run;
  });

  return app;
}
