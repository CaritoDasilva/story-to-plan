import { describe, expect, it } from 'vitest';
import { composeApp } from '../src/compose';

describe('composeApp', () => {
  it('defaults to the offline mock provider and in-memory persistence', async () => {
    const { app } = await composeApp({});
    expect((await app.inject({ method: 'GET', url: '/api/health' })).json()).toEqual({ status: 'ok' });
    await app.close();
  });

  it('fails fast on an unknown LLM_PROVIDER', async () => {
    await expect(composeApp({ LLM_PROVIDER: 'nope' })).rejects.toThrow();
  });
});
