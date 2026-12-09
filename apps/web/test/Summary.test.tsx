import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Summary } from '../src/components/Summary';
import { plan } from './fakes';

describe('Summary', () => {
  it('summarises effort, clarity, questions and people in plain words', () => {
    render(<Summary plan={plan} />);
    const card = screen.getByRole('region', { name: 'At a glance' });
    expect(card).toHaveTextContent('about 1 person-days, between 1 and 3 days');
    expect(card).toHaveTextContent('about 1 days');
    expect(card).toHaveTextContent('Story clarity: Very unclear.');
    expect(card).toHaveTextContent('1 question must be answered first.');
    expect(card).toHaveTextContent('2 people needed.');
  });

  it('uses singular and plural forms', () => {
    const p = { ...plan, discovery: { ...plan.discovery, uncertaintyLevel: 'low' as const, openQuestions: [] }, team: [plan.team[0]!] };
    render(<Summary plan={p} />);
    expect(screen.getByText(/0 questions must/)).toBeInTheDocument();
    expect(screen.getByText(/1 person needed/)).toBeInTheDocument();
    expect(screen.getByText(/Story clarity: Clear/)).toBeInTheDocument();
  });
});
