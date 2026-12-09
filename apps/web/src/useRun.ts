import { AGENT_NAMES } from '@s2p/shared';
import type { AgentState, Plan, Run, RunEvent, StoryInput } from '@s2p/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, eventsUrl } from './api';
import type { Api } from './api';

export interface EventSourceLike {
  onmessage: ((e: MessageEvent) => void) | null;
  onerror: ((e: Event) => void) | null;
  close(): void;
}
export type EventSourceFactory = (url: string) => EventSourceLike;

export type Phase = 'idle' | 'submitting' | 'running' | 'completed' | 'failed';
export interface ErrorInfo {
  code: string;
  message: string;
}
export interface RunState {
  phase: Phase;
  runId: string | null;
  agents: AgentState[];
  plan: Plan | null;
  error: ErrorInfo | null;
}

export const initialAgents = (): AgentState[] =>
  AGENT_NAMES.map((name) => ({ name, status: 'queued', attempts: 0 }));

const initial: RunState = { phase: 'idle', runId: null, agents: initialAgents(), plan: null, error: null };

const patch = (agents: AgentState[], name: string, change: Partial<AgentState>): AgentState[] =>
  agents.map((a) => (a.name === name ? { ...a, ...change } : a));

/** Pure reducer for one SSE event. */
export function applyEvent(state: RunState, event: RunEvent): RunState {
  switch (event.type) {
    case 'agent.started':
      return {
        ...state,
        agents: state.agents.map((a) =>
          a.name === event.agent ? { ...a, status: 'running', attempts: Math.max(a.attempts, 1), startedAt: event.at } : a,
        ),
      };
    case 'agent.retrying':
      return { ...state, agents: patch(state.agents, event.agent, { status: 'retrying', attempts: event.attempt, error: event.reason }) };
    case 'agent.completed':
      return { ...state, agents: patch(state.agents, event.agent, { status: 'completed', endedAt: event.at, error: undefined }) };
    case 'agent.failed':
      return { ...state, agents: patch(state.agents, event.agent, { status: 'failed', endedAt: event.at, error: event.error }) };
    case 'run.completed':
      return { ...state, phase: 'completed' };
    case 'run.failed':
      return { ...state, phase: 'failed', error: event.error };
  }
}

const fromRun = (state: RunState, run: Run): RunState => ({
  ...state,
  agents: run.agents,
  plan: run.plan ?? null,
  phase: run.status === 'completed' ? 'completed' : run.status === 'failed' ? 'failed' : 'running',
  error: run.error ?? null,
});

export interface UseRunOptions {
  api: Api;
  createEventSource: EventSourceFactory;
  pollMs?: number;
}

export function useRun({ api, createEventSource, pollMs = 2000 }: UseRunOptions) {
  const [state, setState] = useState<RunState>(initial);
  const cleanup = useRef<() => void>(() => undefined);

  useEffect(() => () => cleanup.current(), []);

  const toError = (e: unknown): ErrorInfo =>
    e instanceof ApiError ? { code: e.code, message: e.message } : { code: 'unknown', message: String(e) };

  const watch = useCallback(
    (runId: string) => {
      let active = true;
      let timer: ReturnType<typeof setInterval> | undefined;
      let source: EventSourceLike | undefined;

      const stop = (): void => {
        active = false;
        source?.close();
        if (timer) clearInterval(timer);
      };
      cleanup.current = stop;

      // Fetch the authoritative run (agents + plan) and stop watching once it is final.
      const sync = async (): Promise<void> => {
        try {
          const run = await api.getRun(runId);
          if (!active) return;
          setState((s) => fromRun(s, run));
          if (run.status === 'completed' || run.status === 'failed') stop();
        } catch (e) {
          if (!active) return;
          stop();
          setState((s) => ({ ...s, phase: 'failed', error: toError(e) }));
        }
      };

      source = createEventSource(eventsUrl(runId));
      source.onmessage = (msg) => {
        const event = JSON.parse(msg.data) as RunEvent;
        setState((s) => applyEvent(s, event));
        if (event.type === 'run.completed' || event.type === 'run.failed') {
          source?.close();
          void sync();
        }
      };
      source.onerror = () => {
        source?.close();
        source = undefined;
        timer = setInterval(() => void sync(), pollMs);
        void sync();
      };
    },
    [api, createEventSource, pollMs],
  );

  const start = useCallback(
    async (input: StoryInput) => {
      cleanup.current();
      setState({ ...initial, agents: initialAgents(), phase: 'submitting' });
      try {
        const runId = await api.startRun(input);
        setState((s) => ({ ...s, phase: 'running', runId }));
        watch(runId);
      } catch (e) {
        setState((s) => ({ ...s, phase: 'idle', error: toError(e) }));
      }
    },
    [api, watch],
  );

  return { state, start };
}
