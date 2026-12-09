import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PipelineProgress } from '../src/components/PipelineProgress';
import { initialAgents } from '../src/useRun';

describe('PipelineProgress', () => {
  it('renders one queued row per agent', () => {
    render(<PipelineProgress agents={initialAgents()} />);
    const rows = within(screen.getByRole('list', { name: 'Pipeline progress' })).getAllByRole('listitem');
    expect(rows).toHaveLength(5);
    expect(rows[0]).toHaveTextContent('Finding what is unclear');
    expect(rows[0]).toHaveTextContent('Waiting');
    expect(rows[0]).toHaveTextContent('0 attempts');
    expect(rows[3]).toHaveTextContent('Writing what each person builds');
  });

  it('shows retry reason, attempts and failed agent message', () => {
    const agents = initialAgents();
    agents[1] = { name: 'decomposer', status: 'retrying', attempts: 2, error: 'invalid JSON' };
    agents[2] = { name: 'estimator', status: 'failed', attempts: 1, error: 'boom' };
    agents[0] = { name: 'discovery', status: 'completed', attempts: 1 };
    render(<PipelineProgress agents={agents} />);
    expect(screen.getByText('invalid JSON')).toBeInTheDocument();
    expect(screen.getByText('2 attempts')).toBeInTheDocument();
    expect(screen.getAllByText('1 attempt')).toHaveLength(2);
    expect(screen.getByRole('alert')).toHaveTextContent('We could not finish "Estimating time". Please try again; if it keeps happening, ask the engineering team.');
  });

  it('falls back to the raw agent name for unknown agents', () => {
    render(<PipelineProgress agents={[{ name: 'x' as never, status: 'running', attempts: 1, error: 'e' }]} />);
    expect(screen.getByText('x')).toBeInTheDocument();
  });
});
