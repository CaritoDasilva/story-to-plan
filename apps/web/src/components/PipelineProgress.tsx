import type { AgentState } from '@s2p/shared';
import { statusLabel, stepLabel } from '../labels';

export function PipelineProgress({ agents }: { agents: AgentState[] }) {
  return (
    <ol className="pipeline" aria-label="Pipeline progress">
      {agents.map((a) => {
        const label = stepLabel(a.name);
        return (
        <li key={a.name} className={`agent agent-${a.status}`}>
          <span className="agent-name">{label}</span>
          <span className={`badge badge-${a.status}`}>{statusLabel(a.status)}</span>
          <span className="attempts">
            {a.attempts} {a.attempts === 1 ? 'attempt' : 'attempts'}
          </span>
          {a.error && (
            <span className="agent-error" role={a.status === 'failed' ? 'alert' : undefined}>
              {a.status === 'failed' ? `We could not finish "${label}". Please try again; if it keeps happening, ask the engineering team.` : a.error}
            </span>
          )}
        </li>
        );
      })}
    </ol>
  );
}
