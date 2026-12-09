import { pertExpected } from '@s2p/shared';
import { allocationLabel, impactLabel, roleLabel, seniorityLabel, toDays } from '../labels';
import type { Plan } from '@s2p/shared';
import { useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';

const TABS = ['What we still need to know', 'Work and time', 'What each person builds', 'Who we need'] as const;
const d1 = (n: number) => <span title={`${n} hours`}>{toDays(n, 1)}</span>;

function Discovery({ plan }: { plan: Plan }) {
  const d = plan.discovery;
  return (
    <div>
      <h3>What we assumed</h3>
      <ul>
        {d.assumptions.map((a) => (
          <li key={a}>{a}</li>
        ))}
      </ul>
      <h3>Things that could go wrong</h3>
      <ul>
        {d.risks.map((r) => (
          <li key={r.description}>
            {r.description} <span className={`badge badge-${r.impact}`}>{impactLabel(r.impact)}</span>
          </li>
        ))}
      </ul>
      <h3>Questions to answer before building</h3>
      <ul>
        {d.openQuestions.map((q) => (
          <li key={q.id}>
            {q.blocking && <span className="badge badge-blocking">Answer this first</span>} <strong>{q.id}</strong> {q.question}
            <div className="muted">
              Who should answer: {roleLabel(q.suggestedOwner)}. Why it matters: {q.why}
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
  const titles = new Map(plan.tasks.map((k) => [k.id, k.title]));
  return (
    <div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Task</th>
              <th>Who</th>
              <th>Needs first</th>
              <th>Done when</th>
              <th>Best case (days)</th>
              <th>Most likely (days)</th>
              <th>Worst case (days)</th>
              <th>Realistic estimate (days)</th>
            </tr>
          </thead>
          <tbody>
            {plan.tasks.map((task) => {
              const e = est.get(task.id);
              return (
                <tr key={task.id}>
                  <td>{task.title}</td>
                  <td>{roleLabel(task.role)}</td>
                  <td>{task.dependsOn.map((id) => titles.get(id) ?? id).join(', ') || 'Nothing'}</td>
                  <td>{task.acceptanceCriteria.join('; ')}</td>
                  <td>{e ? d1(e.optimisticH) : '-'}</td>
                  <td>{e ? d1(e.likelyH) : '-'}</td>
                  <td>{e ? d1(e.pessimisticH) : '-'}</td>
                  <td>{e ? d1(pertExpected(e)) : '-'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="totals">
        Total: about <strong>{toDays(t.expectedHours)} person-days</strong> (between {toDays(t.optimisticHours)} and{' '}
        {toDays(t.pessimisticHours)}). Fastest possible with people working in parallel: about{' '}
        <strong>{toDays(t.criticalPathHours)} days</strong>.
      </p>
    </div>
  );
}

function Specs({ plan }: { plan: Plan }) {
  const titles = new Map(plan.tasks.map((k) => [k.id, k.title]));
  return (
    <div className="cards">
      {plan.devSpecs.map((s) => (
        <article key={s.role} className="card">
          <h3>{roleLabel(s.role)}</h3>
          <h4>What they build</h4>
          <p>{s.summary}</p>
          <p className="muted">Tasks: {s.taskIds.map((id) => titles.get(id) ?? id).join(', ') || '-'}</p>
          <h4>Notes for the developer</h4>
          <ul>
            {s.technicalNotes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
          <h4>Done when</h4>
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
            <th>Who</th>
            <th>Level</th>
            <th>Time needed</th>
            <th>Why</th>
          </tr>
        </thead>
        <tbody>
          {plan.team.map((m) => (
            <tr key={m.role}>
              <td>{roleLabel(m.role)}</td>
              <td>{seniorityLabel(m.seniority)}</td>
              <td>{allocationLabel(m.allocation)}</td>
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
