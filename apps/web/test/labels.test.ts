import { describe, expect, it } from 'vitest';
import { allocationLabel, clarityLabel, impactLabel, roleLabel, seniorityLabel, statusLabel, stepLabel, toDays } from '../src/labels';

describe('labels', () => {
  it('translates roles, with a fallback', () => {
    expect(roleLabel('qa')).toBe('Quality testing');
    expect(roleLabel('product')).toBe('Product');
    expect(roleLabel('other')).toBe('other');
  });
  it('translates levels, time and risk', () => {
    expect(seniorityLabel('mid')).toBe('Experienced');
    expect(allocationLabel(1)).toBe('Full-time');
    expect(allocationLabel(0.25)).toBe('25% of their time');
    expect(impactLabel('low')).toBe('Low risk');
    expect(clarityLabel('medium')).toBe('Somewhat unclear');
    expect(toDays(20)).toBe('3');
    expect(toDays(20, 1)).toBe('2.5');
  });
  it('translates steps and statuses, with fallbacks', () => {
    expect(stepLabel('team')).toBe('Choosing the team');
    expect(stepLabel('x')).toBe('x');
    expect(statusLabel('retrying')).toBe('Trying again');
    expect(statusLabel('x')).toBe('x');
  });
});
