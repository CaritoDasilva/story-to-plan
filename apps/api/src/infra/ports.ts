import type { Run } from '@s2p/shared';

export interface RunRepository {
  create(run: Run): Promise<void>;
  get(id: string): Promise<Run | undefined>;
  update(run: Run): Promise<void>;
}

export interface JobQueue {
  enqueue(job: () => Promise<void>): void;
  /** Resolves when no job is running or waiting. */
  idle(): Promise<void>;
}

export type Clock = () => string;
export type IdGenerator = () => string;
