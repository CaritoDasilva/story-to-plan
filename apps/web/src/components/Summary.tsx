import type { Plan } from '@s2p/shared';
import { clarityLabel, toDays } from '../labels';

export function Summary({ plan }: { plan: Plan }) {
  const t = plan.totals;
  const blocking = plan.discovery.openQuestions.filter((q) => q.blocking).length;
  return (
    <section aria-label="At a glance" className="summary">
      <h2>At a glance</h2>
      <ul>
        <li>
          Total effort: about <strong>{toDays(t.expectedHours)} person-days</strong>, between {toDays(t.optimisticHours)} and{' '}
          {toDays(t.pessimisticHours)} days.
        </li>
        <li>Fastest possible if people work in parallel: about {toDays(t.criticalPathHours)} days.</li>
        <li>Story clarity: {clarityLabel(plan.discovery.uncertaintyLevel)}.</li>
        <li>
          {blocking} {blocking === 1 ? 'question' : 'questions'} must be answered first.
        </li>
        <li>
          {plan.team.length} {plan.team.length === 1 ? 'person' : 'people'} needed.
        </li>
      </ul>
    </section>
  );
}
