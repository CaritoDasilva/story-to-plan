import { randomUUID } from 'node:crypto';
import rateLimit from '@fastify/rate-limit';
import Fastify, { type FastifyInstance } from 'fastify';
import { StoryInputSchema, renderHandoffMarkdown, type PlanPipeline, type RunEvent } from '@s2p/shared';
import { EventBus } from '../infra/event-bus';
import type { Clock, IdGenerator, JobQueue, RunRepository } from '../infra/ports';
import { conflict, invalid, notFound, toEnvelope } from './errors';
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
  const app = Fastify({ logger: deps.logger ?? false, bodyLimit: deps.bodyLimit ?? 64 * 1024, forceCloseConnections: true });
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

  await app.register(rateLimit, {
    max: deps.rateLimit?.max ?? 120,
    timeWindow: deps.rateLimit?.timeWindow ?? '1 minute',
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

  app.get<{ Params: { id: string }; Querystring: { format?: string } }>(
    '/api/runs/:id/export',
    async (req, reply) => {
      const format = req.query.format ?? 'md';
      if (format !== 'md' && format !== 'json') throw invalid('format must be "md" or "json"');
      const run = await service.getRun(req.params.id);
      if (!run) throw notFound('Run');
      if (run.status !== 'completed' || !run.plan) throw conflict(`Run is ${run.status}; export needs a completed run`);
      if (format === 'json') {
        return reply
          .header('content-disposition', `attachment; filename="plan-${run.id}.json"`)
          .type('application/json; charset=utf-8')
          .send(run.plan);
      }
      return reply
        .header('content-disposition', `attachment; filename="plan-${run.id}.md"`)
        .type('text/markdown; charset=utf-8')
        .send(renderHandoffMarkdown(run.plan, run.input));
    },
  );

  const openStreams = new Set<() => void>();
  app.addHook('preClose', async () => {
    for (const end of [...openStreams]) end();
  });

  app.get<{ Params: { id: string } }>('/api/runs/:id/events', async (req, reply) => {
    const run = await service.getRun(req.params.id);
    if (!run) throw notFound('Run');

    reply.hijack();
    const raw = reply.raw;
    raw.writeHead(200, {
      'content-type': 'text/event-stream',
      'cache-control': 'no-cache, no-transform',
      connection: 'keep-alive',
      'x-accel-buffering': 'no',
    });
    raw.flushHeaders();

    let unsubscribe = (): void => undefined;
    let ended = false;
    const end = (): void => {
      if (ended) return;
      ended = true;
      unsubscribe();
      openStreams.delete(end);
      raw.end();
    };
    const send = (e: RunEvent): void => {
      raw.write(`data: ${JSON.stringify(e)}\n\n`);
    };
    openStreams.add(end);
    req.raw.on('close', end);

    if (!bus.isFinished(run.id) && (run.status === 'completed' || run.status === 'failed')) {
      // Finished before this process started (history is in-memory only): synthesize the terminal event.
      send(
        run.status === 'completed'
          ? { type: 'run.completed', at: run.updatedAt }
          : { type: 'run.failed', at: run.updatedAt, error: run.error ?? { code: 'INTERNAL', message: 'Run failed' } },
      );
      return end();
    }
    unsubscribe = bus.subscribe(run.id, (e, done) => {
      send(e);
      if (done) end();
    });
    if (ended) unsubscribe();
  });

  return app;
}
