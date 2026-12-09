import { pertExpected } from '@s2p/shared';
import type { Plan } from '@s2p/shared';
import { useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';

const TABS = ['Discovery', 'Tasks & Estimates', 'Developer Specs', 'Team'] as const;
const h = (n: number): string => (Math.round(n * 10) / 10).toString();

function Discovery({ plan }: { plan: Plan }) {
  const d = plan.discovery;
  return (
    <div>
      <p>
        Uncertainty: <strong>{d.uncertaintyLevel}</strong>
      </p>
      <h3>Assumptions</h3>
      <ul>
        {d.assumptions.map((a) => (
          <li key={a}>{a}</li>
        ))}
      </ul>
      <h3>Risks</h3>
      <ul>
        {d.risks.map((r) => (
          <li key={r.description}>
            {r.description} <span className={`badge badge-${r.impact}`}>{r.impact}</span>
          </li>
        ))}
      </ul>
      <h3>Open questions</h3>
      <ul>
        {d.openQuestions.map((q) => (
          <li key={q.id}>
            {q.blocking && <span className="badge badge-blocking">BLOCKING</span>} <strong>{q.id}</strong> {q.question}
            <div className="muted">
              Owner: {q.suggestedOwner}. Why: {q.why}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Tasks({ plan }: { plan: Plan }) {
  const est = new Map(plan.estimates.map((e) => [e.taskId, e]));
  const t = plan.totals;
  return (
    <div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Task</th>
              <th>Role</th>
              <th>Depends on</th>
              <th>Optimistic</th>
              <th>Likely</th>
              <th>Pessimistic</th>
              <th>Expected</th>
            </tr>
          </thead>
          <tbody>
            {plan.tasks.map((task) => {
              const e = est.get(task.id);
              return (
                <tr key={task.id}>
                  <td>{task.id}</td>
                  <td>{task.title}</td>
                  <td>{task.role}</td>
                  <td>{task.dependsOn.join(', ') || '-'}</td>
                  <td>{e?.optimisticH ?? '-'}</td>
                  <td>{e?.likelyH ?? '-'}</td>
                  <td>{e?.pessimisticH ?? '-'}</td>
                  <td>{e ? h(pertExpected(e)) : '-'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="totals">
        Total expected: <strong>{t.expectedHours} h</strong> (range {t.optimisticHours}-{t.pessimisticHours} h). Critical
        path: <strong>{t.criticalPathHours} h</strong>
      </p>
    </div>
  );
}

function Specs({ plan }: { plan: Plan }) {
  return (
    <div className="cards">
      {plan.devSpecs.map((s) => (
        <article key={s.role} className="card">
          <h3>{s.role}</h3>
          <p>{s.summary}</p>
          <p className="muted">Tasks: {s.taskIds.join(', ') || '-'}</p>
          <h4>Technical notes</h4>
          <ul>
            {s.technicalNotes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
          <h4>Definition of done</h4>
          <ul>
            {s.definitionOfDone.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </article>
      ))}
    </div>
  );
}

function Team({ plan }: { plan: Plan }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Role</th>
            <th>Seniority</th>
            <th>Allocation (FTE)</th>
            <th>Reason</th>
          </tr>
        </thead>
        <tbody>
          {plan.team.map((m) => (
            <tr key={m.role}>
              <td>{m.role}</td>
              <td>{m.seniority}</td>
              <td>{m.allocation}</td>
              <td>{m.reason}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ResultTabs({ plan }: { plan: Plan }) {
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (e: KeyboardEvent): void => {
    const next: Record<string, number> = {
      ArrowRight: (active + 1) % TABS.length,
      ArrowLeft: (active + TABS.length - 1) % TABS.length,
      Home: 0,
      End: TABS.length - 1,
    };
    const target = next[e.key];
    if (target === undefined) return;
    e.preventDefault();
    setActive(target);
    refs.current[target]?.focus();
  };

  const panels = [Discovery, Tasks, Specs, Team];
  const Panel = panels[active]!;

  return (
    <section aria-label="Results">
      <div role="tablist" aria-label="Plan sections" onKeyDown={onKeyDown}>
        {TABS.map((label, i) => (
          <button
            key={label}
            ref={(el) => {
              refs.current[i] = el;
            }}
            role="tab"
            id={`tab-${i}`}
            aria-selected={active === i}
            aria-controls="tabpanel"
            tabIndex={active === i ? 0 : -1}
            onClick={() => setActive(i)}
          >
            {label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id="tabpanel" aria-labelledby={`tab-${active}`} tabIndex={0}>
        <Panel plan={plan} />
      </div>
    </section>
  );
}
