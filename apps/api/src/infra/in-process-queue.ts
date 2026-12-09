import type { JobQueue } from './ports';

type Job = () => Promise<void>;

/** FIFO queue with bounded concurrency. Job errors are reported, never thrown. */
export class InProcessJobQueue implements JobQueue {
  private readonly waiting: Job[] = [];
  private running = 0;
  private waiters: Array<() => void> = [];

  constructor(
    private readonly concurrency = 2,
    private readonly onError: (err: unknown) => void = () => undefined,
  ) {
    if (!Number.isInteger(concurrency) || concurrency < 1) throw new Error('concurrency must be >= 1');
  }

  enqueue(job: Job): void {
    this.waiting.push(job);
    this.pump();
  }

  idle(): Promise<void> {
    if (this.running === 0 && this.waiting.length === 0) return Promise.resolve();
    return new Promise((resolve) => this.waiters.push(resolve));
  }

  private pump(): void {
    while (this.running < this.concurrency && this.waiting.length > 0) {
      const job = this.waiting.shift()!;
      this.running++;
      void this.execute(job);
    }
  }

  private async execute(job: Job): Promise<void> {
    try {
      await job();
    } catch (err) {
      try {
        this.onError(err);
      } catch {
        // an error handler must never crash the process
      }
    } finally {
      this.running--;
      this.pump();
      if (this.running === 0 && this.waiting.length === 0) {
        const waiters = this.waiters;
        this.waiters = [];
        waiters.forEach((w) => w());
      }
    }
  }
}
