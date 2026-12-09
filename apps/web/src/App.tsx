import type { Api } from './api';
import { ExportBar } from './components/ExportBar';
import { PipelineProgress } from './components/PipelineProgress';
import { Summary } from './components/Summary';
import { ResultTabs } from './components/ResultTabs';
import { StoryForm } from './components/StoryForm';
import { useRun } from './useRun';
import type { EventSourceFactory } from './useRun';

interface Props {
  api: Api;
  createEventSource: EventSourceFactory;
  pollMs?: number;
}

export function App({ api, createEventSource, pollMs }: Props) {
  const { state, start } = useRun({ api, createEventSource, pollMs });
  const hasRun = state.runId !== null;

  return (
    <main>
      <header>
        <h1>Story to Plan</h1>
        <p className="muted">Turn a user story into an engineering-ready plan.</p>
      </header>

      <section aria-labelledby="h-story">
        <h2 id="h-story">1. Your story</h2>
        <StoryForm submitting={state.phase === 'submitting' || state.phase === 'running'} onSubmit={(i) => void start(i)} />
      </section>

      {state.error && (
        <p role="alert" className="error banner">
          {state.phase === 'failed' ? 'Run failed' : 'Error'}: {state.error.message}
        </p>
      )}

      <section aria-labelledby="h-progress">
        <h2 id="h-progress">2. Pipeline</h2>
        {hasRun ? (
          <PipelineProgress agents={state.agents} />
        ) : (
          <p className="empty">No run yet. Write a story and press Generate plan.</p>
        )}
      </section>

      {state.phase === 'running' && (
        <p role="status" className="muted">
          Generating your plan...
        </p>
      )}

      {state.phase === 'completed' && state.plan && state.runId && (
        <section aria-labelledby="h-result">
          <h2 id="h-result">3. Plan</h2>
          <Summary plan={state.plan} />
          <ExportBar runId={state.runId} api={api} />
          <ResultTabs plan={state.plan} />
        </section>
      )}
    </main>
  );
}
