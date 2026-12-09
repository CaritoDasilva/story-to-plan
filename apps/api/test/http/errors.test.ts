import { describe, expect, it } from 'vitest';
import { ApiError, conflict, toEnvelope } from '../../src/http/errors';

describe('toEnvelope', () => {
  it('keeps ApiError status and code', () => {
    expect(toEnvelope(conflict('nope'))).toEqual({
      statusCode: 409,
      body: { error: { code: 'CONFLICT', message: 'nope' } },
    });
    expect(toEnvelope(new ApiError(404, 'NOT_FOUND', 'x')).statusCode).toBe(404);
  });

  it('maps framework status codes', () => {
    expect(toEnvelope({ statusCode: 429 }).body.error.code).toBe('RATE_LIMITED');
    expect(toEnvelope({ statusCode: 413 })).toMatchObject({ statusCode: 413, body: { error: { code: 'VALIDATION_ERROR' } } });
    expect(toEnvelope(Object.assign(new Error('bad json'), { statusCode: 400 }))).toEqual({
      statusCode: 400,
      body: { error: { code: 'VALIDATION_ERROR', message: 'bad json' } },
    });
    expect(toEnvelope({ statusCode: 415 }).body.error.message).toBe('Bad request');
  });

  it('hides everything else behind INTERNAL', () => {
    for (const e of [new Error('secret'), null, 'str', { statusCode: 503 }]) {
      expect(toEnvelope(e)).toEqual({
        statusCode: 500,
        body: { error: { code: 'INTERNAL', message: 'Internal server error' } },
      });
    }
  });
});
