import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { ApiError } from '../src/api';
import { FakeEventSource, agentsWith, at, makeApi, makeRun, plan } from './fakes';

const create = (url: string) => new FakeEventSource(url);
beforeEach(() => {
  FakeEventSource.instances = [];
});

async function submitSample(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Use sample story' }));
  await user.click(screen.getByRole('button', { name: 'Generate plan' }));
}

describe('App', () => {
  it('shows the empty state and validates before calling the API', async () => {
    const startRun = vi.fn();
    const user = userEvent.setup();
    render(<App api={makeApi({ startRun })} createEventSource={create} />);
    expect(screen.getByText(/No run yet/)).toBeInTheDocument();
    expect(screen.queryByRole('tablist')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Generate plan' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/20/);
    expect(startRun).not.toHaveBeenCalled();
  });

  it('updates agents live and renders the plan when completed', async () => {
    const getRun = vi.fn().mockResolvedValue(makeRun({ status: 'completed', agents: agentsWith('completed'), plan }));
    const user = userEvent.setup();
    render(<App api={makeApi({ getRun })} createEventSource={create} />);
    await submitSample(user);
    await screen.findByRole('status');
    expect(screen.getByRole('button', { name: 'Generating...' })).toBeDisabled();
    const rows = () => within(screen.getByRole('list', { name: 'Pipeline progress' })).getAllByRole('listitem');
    expect(rows()[0]).toHaveTextContent('Waiting');

    act(() => FakeEventSource.last().emit({ type: 'agent.started', agent: 'discovery', at }));
    expect(rows()[0]).toHaveTextContent('Working on it');
    act(() => FakeEventSource.last().emit({ type: 'agent.completed', agent: 'discovery', at, durationMs: 1 }));
    expect(rows()[0]).toHaveTextContent('Done');
    act(() => FakeEventSource.last().emit({ type: 'run.completed', at }));

    expect(await screen.findByRole('tablist')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Download for engineers (.md)' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'At a glance' })).toHaveTextContent('1 question must be answered first');
    for (const name of ['What we still need to know', 'Work and time', 'What each person builds', 'Who we need']) {
      await user.click(screen.getByRole('tab', { name }));
      expect(screen.getByRole('tabpanel')).toBeInTheDocument();
    }
    expect(screen.queryByText('Generating your plan...')).toBeNull();
  });

  it('names the agent that failed and the run error', async () => {
    const getRun = vi.fn().mockResolvedValue(
      makeRun({ status: 'failed', agents: agentsWith('queued'), error: { code: 'agent_failed', message: 'Agent "estimator" failed: boom' } }),
    );
    const user = userEvent.setup();
    render(<App api={makeApi({ getRun })} createEventSource={create} />);
    await submitSample(user);
    act(() => FakeEventSource.last().emit({ type: 'agent.failed', agent: 'estimator', at, error: 'boom' }));
    expect(screen.getByRole('alert')).toHaveTextContent('We could not finish "Estimating time"');
    act(() => FakeEventSource.last().emit({ type: 'run.failed', at, error: { code: 'agent_failed', message: 'Agent "estimator" failed: boom' } }));
    expect(await screen.findByText(/Run failed: Agent "estimator" failed: boom/)).toBeInTheDocument();
    expect(screen.queryByRole('tablist')).toBeNull();
  });

  it('shows a network error when the run cannot be created', async () => {
    const startRun = vi.fn().mockRejectedValue(new ApiError('network', 'Network error: could not reach the server.'));
    const user = userEvent.setup();
    render(<App api={makeApi({ startRun })} createEventSource={create} />);
    await submitSample(user);
    expect(await screen.findByText(/Error: Network error/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Generate plan' })).toBeEnabled();
  });

  it('keeps going via polling when the stream drops', async () => {
    const getRun = vi.fn().mockResolvedValue(makeRun({ status: 'completed', agents: agentsWith('completed'), plan }));
    const user = userEvent.setup();
    render(<App api={makeApi({ getRun })} createEventSource={create} pollMs={10} />);
    await submitSample(user);
    act(() => FakeEventSource.last().fail());
    await waitFor(() => expect(screen.getByRole('tablist')).toBeInTheDocument());
  });
});
