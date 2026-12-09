import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { ResultTabs } from '../src/components/ResultTabs';
import { plan } from './fakes';

describe('ResultTabs', () => {
  it('shows discovery with BLOCKING badge by default', () => {
    render(<ResultTabs plan={plan} />);
    expect(screen.getByRole('tablist')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Discovery' })).toHaveAttribute('aria-selected', 'true');
    const panel = screen.getByRole('tabpanel');
    expect(within(panel).getByText('Reports already exist')).toBeInTheDocument();
    expect(within(panel).getByText('Permissions leak')).toBeInTheDocument();
    expect(within(panel).getAllByText('BLOCKING')).toHaveLength(1);
    expect(within(panel).getByText('Which formats?')).toBeInTheDocument();
  });

  it('shows tasks with PERT, totals and critical path', async () => {
    render(<ResultTabs plan={plan} />);
    await userEvent.click(screen.getByRole('tab', { name: 'Tasks & Estimates' }));
    const rows = within(screen.getByRole('table')).getAllByRole('row');
    expect(rows[1]).toHaveTextContent('T-001Share APIbackend-24125');
    expect(rows[2]).toHaveTextContent('T-002Share dialogfrontendT-001'); expect(rows[2]).toHaveTextContent('6');
    expect(screen.getByText(/Total expected/)).toHaveTextContent('11 h');
    expect(screen.getByText(/Critical/)).toHaveTextContent('11 h');
  });

  it('renders placeholders for tasks without an estimate', async () => {
    render(<ResultTabs plan={{ ...plan, estimates: [] }} />);
    await userEvent.click(screen.getByRole('tab', { name: 'Tasks & Estimates' }));
    expect(screen.getAllByText('-').length).toBeGreaterThanOrEqual(6);
  });

  it('shows one card per developer spec', async () => {
    render(<ResultTabs plan={plan} />);
    await userEvent.click(screen.getByRole('tab', { name: 'Developer Specs' }));
    expect(screen.getAllByRole('article')).toHaveLength(2);
    expect(screen.getByText('Use ACLs')).toBeInTheDocument();
    expect(screen.getByText('Reviewed')).toBeInTheDocument();
  });

  it('shows the team and handles a spec without tasks', async () => {
    render(<ResultTabs plan={{ ...plan, devSpecs: [{ ...plan.devSpecs[0]!, taskIds: [] }] }} />);
    await userEvent.click(screen.getByRole('tab', { name: 'Team' }));
    expect(screen.getByText('Owns ACLs')).toBeInTheDocument();
    expect(screen.getByText('senior')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'Developer Specs' }));
    expect(screen.getByText('Tasks: -')).toBeInTheDocument();
  });

  it('supports keyboard navigation between tabs', async () => {
    render(<ResultTabs plan={plan} />);
    screen.getByRole('tab', { name: 'Discovery' }).focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Tasks & Estimates' })).toHaveFocus();
    await userEvent.keyboard('{End}');
    expect(screen.getByRole('tab', { name: 'Team' })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Discovery' })).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}');
    expect(screen.getByRole('tab', { name: 'Team' })).toHaveFocus();
    await userEvent.keyboard('{Home}');
    expect(screen.getByRole('tab', { name: 'Discovery' })).toHaveFocus();
    await userEvent.keyboard('a');
    expect(screen.getByRole('tab', { name: 'Discovery' })).toHaveAttribute('aria-selected', 'true');
  });
});
