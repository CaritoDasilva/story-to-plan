import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { JsonFileRunRepository } from '../../src/infra/json-file-run-repository';
import { makeRun } from './fixtures';

let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'runs-'));
});
afterEach(() => rm(dir, { recursive: true, force: true }));

describe('JsonFileRunRepository', () => {
  it('persists, reads back and updates a run without leaving temp files', async () => {
    const repo = new JsonFileRunRepository(join(dir, 'nested'));
    await repo.create(makeRun());
    expect(await repo.get('r1')).toEqual(makeRun());
    await repo.update(makeRun('r1', { status: 'running' }));
    expect((await new JsonFileRunRepository(join(dir, 'nested')).get('r1'))?.status).toBe('running');
    expect(await readdir(join(dir, 'nested'))).toEqual(['r1.json']);
  });

  it('returns undefined for unknown or unsafe ids', async () => {
    const repo = new JsonFileRunRepository(dir);
    expect(await repo.get('missing')).toBeUndefined();
    expect(await repo.get('../etc/passwd')).toBeUndefined();
  });

  it('rejects duplicate create, unknown update and unsafe ids on write', async () => {
    const repo = new JsonFileRunRepository(dir);
    await repo.create(makeRun());
    await expect(repo.create(makeRun())).rejects.toThrow(/already exists/);
    await expect(repo.update(makeRun('nope'))).rejects.toThrow(/not found/);
    await expect(repo.create(makeRun('../x'))).rejects.toThrow(/Invalid run id/);
  });

  it('propagates corrupt-file errors', async () => {
    await writeFile(join(dir, 'bad.json'), '{not json');
    await expect(new JsonFileRunRepository(dir).get('bad')).rejects.toThrow();
  });
});
