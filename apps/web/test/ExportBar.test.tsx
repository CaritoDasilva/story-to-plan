import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ExportBar } from '../src/components/ExportBar';
import { makeApi } from './fakes';

describe('ExportBar', () => {
  it('links to md and json downloads', () => {
    render(<ExportBar runId="r1" api={makeApi()} />);
    expect(screen.getByRole('link', { name: 'Download for engineers (.md)' })).toHaveAttribute('href', '/api/runs/r1/export?format=md');
    expect(screen.getByRole('link', { name: 'Download data (.json)' })).toHaveAttribute('href', '/api/runs/r1/export?format=json');
  });

  it('copies the markdown to the clipboard', async () => {
    const user = userEvent.setup();
    render(<ExportBar runId="r1" api={makeApi()} />);
    await user.click(screen.getByRole('button', { name: 'Copy for engineers' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Copied');
    expect(await navigator.clipboard.readText()).toBe('# handoff');
  });

  it('reports a copy failure', async () => {
    const user = userEvent.setup();
    const fetchMarkdown = vi.fn().mockRejectedValue(new Error('x'));
    render(<ExportBar runId="r1" api={makeApi({ fetchMarkdown })} />);
    await user.click(screen.getByRole('button', { name: 'Copy for engineers' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Could not copy');
  });
});
