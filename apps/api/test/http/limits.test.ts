import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { makeApp, validStory } from './helpers';

let app: FastifyInstance;
afterEach(() => app?.close());

describe('limits', () => {
  it('rate limits with the RATE_LIMITED envelope', async () => {
    ({ app } = await makeApp({ rateLimit: { max: 2, timeWindow: '1 minute' } }));
    expect((await app.inject('/api/health')).statusCode).toBe(200);
    expect((await app.inject('/api/health')).statusCode).toBe(200);
    const res = await app.inject('/api/health');
    expect(res.statusCode).toBe(429);
    expect(res.json().error.code).toBe('RATE_LIMITED');
  });

  it('rejects bodies over the limit with 413 and the envelope', async () => {
    ({ app } = await makeApp());
    const res = await app.inject({
      method: 'POST',
      url: '/api/runs',
      payload: { ...validStory, context: 'x'.repeat(70 * 1024) },
    });
    expect(res.statusCode).toBe(413);
    expect(res.json().error.code).toBe('VALIDATION_ERROR');
  });

  it('honours a custom body limit', async () => {
    ({ app } = await makeApp({ bodyLimit: 20 }));
    const res = await app.inject({ method: 'POST', url: '/api/runs', payload: validStory });
    expect(res.statusCode).toBe(413);
  });
});
