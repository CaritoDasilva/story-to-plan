import { describe, expect, it, vi } from 'vitest';
import { InProcessJobQueue } from '../../src/infra/in-process-queue';

const deferred = () => {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => (resolve = r));
  return { promise, resolve };
};

describe('InProcessJobQueue', () => {
  it('idle resolves immediately when empty', async () => {
    await new InProcessJobQueue().idle();
  });

  it('respects the concurrency bound and runs everything', async () => {
    const q = new InProcessJobQueue(2);
    let active = 0;
    let peak = 0;
    let done = 0;
    const gates = [deferred(), deferred(), deferred()];
    for (const g of gates) {
      q.enqueue(async () => {
        active++;
        peak = Math.max(peak, active);
        await g.promise;
        active--;
        done++;
      });
    }
    expect(active).toBe(2);
    const idle = q.idle();
    gates.forEach((g) => g.resolve());
    await idle;
    expect(peak).toBe(2);
    expect(done).toBe(3);
  });

  it('catches job errors, reports them and keeps working', async () => {
    const onError = vi.fn();
    const q = new InProcessJobQueue(1, onError);
    const ok = vi.fn(async () => undefined);
    q.enqueue(async () => {
      throw new Error('boom');
    });
    q.enqueue(ok);
    await q.idle();
    expect(onError).toHaveBeenCalledOnce();
    expect(ok).toHaveBeenCalledOnce();
  });

  it('survives a throwing error handler and the default handler', async () => {
    const q = new InProcessJobQueue(1, () => {
      throw new Error('handler');
    });
    q.enqueue(async () => {
      throw new Error('boom');
    });
    await q.idle();
    const d = new InProcessJobQueue();
    d.enqueue(async () => {
      throw new Error('boom');
    });
    await d.idle();
  });

  it('rejects invalid concurrency', () => {
    expect(() => new InProcessJobQueue(0)).toThrow(/concurrency/);
    expect(() => new InProcessJobQueue(1.5)).toThrow(/concurrency/);
  });
});
