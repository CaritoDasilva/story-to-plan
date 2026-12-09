import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { ResultTabs } from '../src/components/ResultTabs';
import { plan } from './fakes';

describe('ResultTabs', () => {
  it('shows discovery with BLOCKING badge by default', () => {
    render(<ResultTabs plan={plan} />);
    expect(screen.getByRole('tablist')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'What we still need to know' })).toHaveAttribute('aria-selected', 'true');
    const panel = screen.getByRole('tabpanel');
    expect(within(panel).getByText('Reports already exist')).toBeInTheDocument();
    expect(within(panel).getByText('Permissions leak')).toBeInTheDocument();
    expect(within(panel).getByText('High risk')).toBeInTheDocument();
    expect(within(panel).getAllByText('Answer this first')).toHaveLength(1);
    expect(within(panel).getByText('Which formats?')).toBeInTheDocument();
  });

  it('shows tasks with PERT, totals and critical path', async () => {
    render(<ResultTabs plan={plan} />);
    await userEvent.click(screen.getByRole('tab', { name: 'Work and time' }));
    const rows = within(screen.getByRole('table')).getAllByRole('row');
    expect(rows[1]).toHaveTextContent('Share APIBack-end (server and data)Nothingok0.30.51.50.6');
    expect(rows[2]).toHaveTextContent('Share dialogFront-end (screens)Share API');
    expect(screen.getByTitle('12 hours')).toHaveTextContent('1.5');
    expect(screen.getByText(/Total: about/)).toHaveTextContent('about 1 person-days (between 1 and 3). Fastest possible with people working in parallel: about 1 days.');
  });

  it('renders placeholders for tasks without an estimate', async () => {
    render(<ResultTabs plan={{ ...plan, estimates: [] }} />);
    await userEvent.click(screen.getByRole('tab', { name: 'Work and time' }));
    expect(screen.getAllByText('-').length).toBeGreaterThanOrEqual(6);
  });

  it('shows one card per developer spec', async () => {
    render(<ResultTabs plan={plan} />);
    await userEvent.click(screen.getByRole('tab', { name: 'What each person builds' }));
    expect(screen.getAllByRole('article')).toHaveLength(2);
    expect(screen.getByText('Use ACLs')).toBeInTheDocument();
    expect(screen.getByText('Reviewed')).toBeInTheDocument();
  });

  it('shows the team and handles a spec without tasks', async () => {
    render(<ResultTabs plan={{ ...plan, devSpecs: [{ ...plan.devSpecs[0]!, taskIds: [] }] }} />);
    await userEvent.click(screen.getByRole('tab', { name: 'Who we need' }));
    expect(screen.getByText('Owns ACLs')).toBeInTheDocument();
    expect(screen.getByText('50% of their time')).toBeInTheDocument();
    expect(screen.getByText('Full-time')).toBeInTheDocument();
    expect(screen.getByText('Senior')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'What each person builds' }));
    expect(screen.getByText('Tasks: -')).toBeInTheDocument();
  });

  it('supports keyboard navigation between tabs', async () => {
    render(<ResultTabs plan={plan} />);
    screen.getByRole('tab', { name: 'What we still need to know' }).focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Work and time' })).toHaveFocus();
    await userEvent.keyboard('{End}');
    expect(screen.getByRole('tab', { name: 'Who we need' })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'What we still need to know' })).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}');
    expect(screen.getByRole('tab', { name: 'Who we need' })).toHaveFocus();
    await userEvent.keyboard('{Home}');
    expect(screen.getByRole('tab', { name: 'What we still need to know' })).toHaveFocus();
    await userEvent.keyboard('a');
    expect(screen.getByRole('tab', { name: 'What we still need to know' })).toHaveAttribute('aria-selected', 'true');
  });

  it('falls back to the raw id for unknown task references', async () => {
    const p = {
      ...plan,
      tasks: [{ ...plan.tasks[0]!, dependsOn: ['T-999'] }],
      devSpecs: [{ ...plan.devSpecs[0]!, taskIds: ['T-998'] }],
    };
    render(<ResultTabs plan={p} />);
    await userEvent.click(screen.getByRole('tab', { name: 'Work and time' }));
    expect(screen.getByText('T-999')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'What each person builds' }));
    expect(screen.getByText('Tasks: T-998')).toBeInTheDocument();
  });
});
