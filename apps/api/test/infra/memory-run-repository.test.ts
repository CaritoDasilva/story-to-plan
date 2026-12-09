import { describe, expect, it } from 'vitest';
import { InMemoryRunRepository } from '../../src/infra/memory-run-repository';
import { makeRun } from './fixtures';

describe('InMemoryRunRepository', () => {
  it('creates and gets isolated copies', async () => {
    const repo = new InMemoryRunRepository();
    const run = makeRun();
    await repo.create(run);
    run.status = 'failed';
    const got = await repo.get('r1');
    expect(got?.status).toBe('queued');
    got!.status = 'running';
    expect((await repo.get('r1'))?.status).toBe('queued');
  });

  it('returns undefined for unknown ids', async () => {
    expect(await new InMemoryRunRepository().get('nope')).toBeUndefined();
  });

  it('rejects duplicate create', async () => {
    const repo = new InMemoryRunRepository();
    await repo.create(makeRun());
    await expect(repo.create(makeRun())).rejects.toThrow(/already exists/);
  });

  it('updates existing runs and rejects unknown ones', async () => {
    const repo = new InMemoryRunRepository();
    await repo.create(makeRun());
    await repo.update(makeRun('r1', { status: 'running' }));
    expect((await repo.get('r1'))?.status).toBe('running');
    await expect(repo.update(makeRun('x'))).rejects.toThrow(/not found/);
  });
});
