import { describe, expect, it } from 'vitest';
import { AgentFailedError } from '../src/events';

describe('AgentFailedError', () => {
  it('carries the failing agent and a readable message', () => {
    const err = new AgentFailedError('estimator', 'invalid JSON twice');
    expect(err).toBeInstanceOf(Error);
    expect(err.name).toBe('AgentFailedError');
    expect(err.agent).toBe('estimator');
    expect(err.message).toBe('Agent "estimator" failed: invalid JSON twice');
  });
});
