import type { Run } from '@s2p/shared';
import type { RunRepository } from './ports';

export class InMemoryRunRepository implements RunRepository {
  private readonly runs = new Map<string, Run>();

  async create(run: Run): Promise<void> {
    if (this.runs.has(run.id)) throw new Error(`Run ${run.id} already exists`);
    this.runs.set(run.id, structuredClone(run));
  }

  async get(id: string): Promise<Run | undefined> {
    const run = this.runs.get(id);
    return run ? structuredClone(run) : undefined;
  }

  async update(run: Run): Promise<void> {
    if (!this.runs.has(run.id)) throw new Error(`Run ${run.id} not found`);
    this.runs.set(run.id, structuredClone(run));
  }
}
