import { describe, expect, it } from 'vitest';
import * as shared from '../src';

describe('public API', () => {
  it('re-exports the contracts, domain functions and port helpers', () => {
    for (const name of [
      'PlanSchema',
      'StoryInputSchema',
      'AgentFailedError',
      'computeTotals',
      'criticalPathHours',
      'detectCycle',
      'pertExpected',
      'validatePlan',
      'renderHandoffMarkdown',
    ]) {
      expect(shared).toHaveProperty(name);
    }
  });
});
