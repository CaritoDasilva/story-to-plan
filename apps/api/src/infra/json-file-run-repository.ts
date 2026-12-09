import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { RunSchema, type Run } from '@s2p/shared';
import type { RunRepository } from './ports';

const SAFE_ID = /^[A-Za-z0-9_-]+$/;

/** One JSON file per run; writes are atomic (temp file + rename). */
export class JsonFileRunRepository implements RunRepository {
  constructor(private readonly dir: string) {}

  private path(id: string): string {
    if (!SAFE_ID.test(id)) throw new Error(`Invalid run id: ${id}`);
    return join(this.dir, `${id}.json`);
  }

  private async write(run: Run): Promise<void> {
    const target = this.path(run.id);
    await mkdir(this.dir, { recursive: true });
    const tmp = `${target}.${randomUUID()}.tmp`;
    await writeFile(tmp, JSON.stringify(run, null, 2), 'utf8');
    await rename(tmp, target);
  }

  async create(run: Run): Promise<void> {
    if (await this.get(run.id)) throw new Error(`Run ${run.id} already exists`);
    await this.write(run);
  }

  async get(id: string): Promise<Run | undefined> {
    if (!SAFE_ID.test(id)) return undefined;
    try {
      return RunSchema.parse(JSON.parse(await readFile(this.path(id), 'utf8')));
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
      throw err;
    }
  }

  async update(run: Run): Promise<void> {
    if (!(await this.get(run.id))) throw new Error(`Run ${run.id} not found`);
    await this.write(run);
  }
}
