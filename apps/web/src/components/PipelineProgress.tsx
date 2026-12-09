import type { AgentState } from '@s2p/shared';

const LABELS: Record<string, string> = {
  discovery: 'Discovery',
  decomposer: 'Decomposer',
  estimator: 'Estimator',
  specWriter: 'Spec writer',
  team: 'Team',
};

export function PipelineProgress({ agents }: { agents: AgentState[] }) {
  return (
    <ol className="pipeline" aria-label="Pipeline progress">
      {agents.map((a) => {
        const label = LABELS[a.name] ?? a.name;
        return (
        <li key={a.name} className={`agent agent-${a.status}`}>
          <span className="agent-name">{label}</span>
          <span className={`badge badge-${a.status}`}>{a.status}</span>
          <span className="attempts">
            {a.attempts} {a.attempts === 1 ? 'attempt' : 'attempts'}
          </span>
          {a.error && (
            <span className="agent-error" role={a.status === 'failed' ? 'alert' : undefined}>
              {a.status === 'failed' ? `${label} failed: ${a.error}` : a.error}
            </span>
          )}
        </li>
        );
      })}
    </ol>
  );
}
