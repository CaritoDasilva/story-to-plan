import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { registerShutdown, startServer, type ProcessLike } from '../../src/http/server';
import { makeApp } from './helpers';

let app: FastifyInstance;
afterEach(() => app?.close());

const fakeProc = () => {
  const handlers: Record<string, () => void> = {};
  const proc: ProcessLike & { exit: ReturnType<typeof vi.fn> } = {
    on: (sig, h) => void (handlers[sig] = h),
    exit: vi.fn(),
  };
  return { proc, handlers };
};

describe('server', () => {
  it('startServer listens and returns the address (default host)', async () => {
    ({ app } = await makeApp());
    const addr = await startServer({ app, port: 0 });
    expect(addr).toMatch(/^http:\/\//);
    expect((await fetch(`${addr.replace('0.0.0.0', '127.0.0.1')}/api/health`)).status).toBe(200);
  });

  it('startServer honours an explicit host', async () => {
    ({ app } = await makeApp());
    expect(await startServer({ app, port: 0, host: '127.0.0.1' })).toContain('127.0.0.1');
  });

  it('SIGTERM and SIGINT close the app, drain the queue and exit 0 once', async () => {
    const ctx = await makeApp();
    app = ctx.app;
    const { proc, handlers } = fakeProc();
    const close = vi.spyOn(app, 'close');
    registerShutdown(app, proc, { queue: ctx.queue });
    handlers.SIGTERM!();
    handlers.SIGINT!();
    await vi.waitFor(() => expect(proc.exit).toHaveBeenCalled());
    expect(proc.exit).toHaveBeenCalledOnce();
    expect(proc.exit).toHaveBeenCalledWith(0);
    expect(close).toHaveBeenCalledOnce();
  });

  it('works without a queue and gives up draining after the timeout', async () => {
    ({ app } = await makeApp());
    const { proc } = fakeProc();
    await registerShutdown(app, proc)();
    expect(proc.exit).toHaveBeenCalledWith(0);

    const ctx = await makeApp();
    const stuck = { enqueue: () => undefined, idle: () => new Promise<void>(() => undefined) };
    const p2 = fakeProc();
    await registerShutdown(ctx.app, p2.proc, { queue: stuck, drainMs: 10 })();
    expect(p2.proc.exit).toHaveBeenCalledWith(0);

  });

  it('exits 1 when closing fails', async () => {
    const ctx = await makeApp();
    app = ctx.app;
    const realClose = ctx.app.close.bind(ctx.app);
    ctx.app.close = (async () => {
      throw new Error('close failed');
    }) as unknown as typeof ctx.app.close;
    const { proc } = fakeProc();
    await registerShutdown(ctx.app, proc)();
    expect(proc.exit).toHaveBeenCalledWith(1);
    ctx.app.close = realClose;
  });
});
