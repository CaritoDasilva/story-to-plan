import type { FastifyInstance } from 'fastify';
import type { JobQueue } from '../infra/ports';

export interface ProcessLike {
  on(signal: 'SIGTERM' | 'SIGINT', handler: () => void): unknown;
  exit(code: number): void;
}

export async function startServer(opts: { app: FastifyInstance; port: number; host?: string }): Promise<string> {
  return opts.app.listen({ port: opts.port, host: opts.host ?? '0.0.0.0' });
}

/**
 * Closes the HTTP server on SIGTERM/SIGINT, then waits (up to `drainMs`) for running jobs.
 * Returns the shutdown function so it can be awaited in tests.
 */
export function registerShutdown(
  app: FastifyInstance,
  proc: ProcessLike,
  opts: { queue?: JobQueue; drainMs?: number } = {},
): () => Promise<void> {
  let shutting: Promise<void> | undefined;
  const shutdown = (): Promise<void> => {
    shutting ??= (async () => {
      let timer: NodeJS.Timeout | undefined;
      try {
        await app.close();
        if (opts.queue) {
          const timeout = new Promise<void>((resolve) => {
            timer = setTimeout(resolve, opts.drainMs ?? 10_000);
          });
          await Promise.race([opts.queue.idle(), timeout]);
        }
        proc.exit(0);
      } catch (err) {
        app.log.error({ err }, 'shutdown failed');
        proc.exit(1);
      } finally {
        clearTimeout(timer);
      }
    })();
    return shutting;
  };
  proc.on('SIGTERM', () => void shutdown());
  proc.on('SIGINT', () => void shutdown());
  return shutdown;
}
