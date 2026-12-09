import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../src/api';
import { applyEvent, initialAgents, useRun } from '../src/useRun';
import type { RunState } from '../src/useRun';
import { FakeEventSource, agentsWith, at, makeApi, makeRun, plan } from './fakes';

const input = { story: 'x'.repeat(20) };
const create = (url: string) => new FakeEventSource(url);

beforeEach(() => {
  FakeEventSource.instances = [];
});
afterEach(() => vi.useRealTimers());

const base: RunState = { phase: 'running', runId: 'r1', agents: initialAgents(), plan: null, error: null };

describe('applyEvent', () => {
  it('walks an agent through its lifecycle', () => {
    let s = applyEvent(base, { type: 'agent.started', agent: 'discovery', at });
    expect(s.agents[0]).toMatchObject({ status: 'running', attempts: 1 });
    s = applyEvent(s, { type: 'agent.retrying', agent: 'discovery', attempt: 2, reason: 'bad json', at });
    expect(s.agents[0]).toMatchObject({ status: 'retrying', attempts: 2, error: 'bad json' });
    s = applyEvent(s, { type: 'agent.started', agent: 'discovery', at });
    expect(s.agents[0]).toMatchObject({ status: 'running', attempts: 2 });
    s = applyEvent(s, { type: 'agent.completed', agent: 'discovery', at, durationMs: 5 });
    expect(s.agents[0]).toMatchObject({ status: 'completed', error: undefined });
    s = applyEvent(s, { type: 'agent.failed', agent: 'team', at, error: 'boom' });
    expect(s.agents[4]).toMatchObject({ status: 'failed', error: 'boom' });
    expect(s.agents[1]!.status).toBe('queued');
  });

  it('handles run level events', () => {
    expect(applyEvent(base, { type: 'run.completed', at }).phase).toBe('completed');
    const failed = applyEvent(base, { type: 'run.failed', at, error: { code: 'x', message: 'y' } });
    expect(failed).toMatchObject({ phase: 'failed', error: { code: 'x', message: 'y' } });
  });
});

describe('useRun', () => {
  it('streams events then loads the final plan', async () => {
    const getRun = vi.fn().mockResolvedValue(makeRun({ status: 'completed', agents: agentsWith('completed'), plan }));
    const { result } = renderHook(() => useRun({ api: makeApi({ getRun }), createEventSource: create }));
    expect(result.current.state.phase).toBe('idle');
    await act(() => result.current.start(input));
    expect(result.current.state.phase).toBe('running');
    expect(FakeEventSource.last().url).toBe('/api/runs/r1/events');
    act(() => FakeEventSource.last().emit({ type: 'agent.started', agent: 'discovery', at }));
    expect(result.current.state.agents[0]!.status).toBe('running');
    act(() => FakeEventSource.last().emit({ type: 'run.completed', at }));
    await waitFor(() => expect(result.current.state.plan).toEqual(plan));
    expect(result.current.state.phase).toBe('completed');
    expect(FakeEventSource.last().closed).toBe(true);
  });

  it('reports a failed run from the stream', async () => {
    const getRun = vi.fn().mockResolvedValue(makeRun({ status: 'failed', error: { code: 'agent_failed', message: 'nope' } }));
    const { result } = renderHook(() => useRun({ api: makeApi({ getRun }), createEventSource: create }));
    await act(() => result.current.start(input));
    act(() => FakeEventSource.last().emit({ type: 'run.failed', at, error: { code: 'agent_failed', message: 'nope' } }));
    await waitFor(() => expect(result.current.state.phase).toBe('failed'));
    expect(result.current.state.error).toEqual({ code: 'agent_failed', message: 'nope' });
  });

  it('surfaces a submit error and stays idle', async () => {
    const startRun = vi.fn().mockRejectedValue(new ApiError('network', 'down'));
    const { result } = renderHook(() => useRun({ api: makeApi({ startRun }), createEventSource: create }));
    await act(() => result.current.start(input));
    expect(result.current.state).toMatchObject({ phase: 'idle', error: { code: 'network', message: 'down' } });
  });

  it('wraps unknown errors', async () => {
    const startRun = vi.fn().mockRejectedValue('weird');
    const { result } = renderHook(() => useRun({ api: makeApi({ startRun }), createEventSource: create }));
    await act(() => result.current.start(input));
    expect(result.current.state.error).toEqual({ code: 'unknown', message: 'weird' });
  });

  it('falls back to polling when the stream errors, until the run is final', async () => {
    vi.useFakeTimers();
    const getRun = vi
      .fn()
      .mockResolvedValueOnce(makeRun({ agents: agentsWith('running') }))
      .mockResolvedValue(makeRun({ status: 'completed', agents: agentsWith('completed'), plan }));
    const { result } = renderHook(() => useRun({ api: makeApi({ getRun }), createEventSource: create, pollMs: 1000 }));
    await act(() => result.current.start(input));
    await act(async () => FakeEventSource.last().fail());
    expect(FakeEventSource.last().closed).toBe(true);
    expect(result.current.state.agents[0]!.status).toBe('running');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(result.current.state.phase).toBe('completed');
    expect(result.current.state.plan).toEqual(plan);
    const calls = getRun.mock.calls.length;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(getRun.mock.calls.length).toBe(calls);
  });

  it('stops polling on a network error', async () => {
    const getRun = vi.fn().mockRejectedValue(new ApiError('network', 'offline'));
    const { result } = renderHook(() => useRun({ api: makeApi({ getRun }), createEventSource: create }));
    await act(() => result.current.start(input));
    await act(async () => FakeEventSource.last().fail());
    await waitFor(() => expect(result.current.state.phase).toBe('failed'));
    expect(result.current.state.error?.code).toBe('network');
  });

  it('ignores late responses after unmount and cleans up', async () => {
    let resolve!: (r: ReturnType<typeof makeRun>) => void;
    const getRun = vi.fn().mockReturnValueOnce(new Promise((r) => (resolve = r))).mockRejectedValue(new Error('late'));
    const { result, unmount } = renderHook(() => useRun({ api: makeApi({ getRun }), createEventSource: create }));
    await act(() => result.current.start(input));
    await act(async () => FakeEventSource.last().fail());
    unmount();
    await act(async () => resolve(makeRun()));
    expect(FakeEventSource.last().closed).toBe(true);
  });

  it('ignores late errors after unmount', async () => {
    let reject!: (e: Error) => void;
    const getRun = vi.fn().mockReturnValue(new Promise((_, r) => (reject = r)));
    const { result, unmount } = renderHook(() => useRun({ api: makeApi({ getRun }), createEventSource: create }));
    await act(() => result.current.start(input));
    await act(async () => FakeEventSource.last().fail());
    unmount();
    await act(async () => reject(new Error('late')));
    expect(getRun).toHaveBeenCalled();
  });

  it('closes the previous stream when a new run starts', async () => {
    const { result } = renderHook(() => useRun({ api: makeApi(), createEventSource: create }));
    await act(() => result.current.start(input));
    const first = FakeEventSource.last();
    await act(() => result.current.start(input));
    expect(first.closed).toBe(true);
    expect(FakeEventSource.instances).toHaveLength(2);
  });
});
