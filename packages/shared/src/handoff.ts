import { pertExpected } from './compute';
import type { Plan, StoryInput } from './schemas';

const cell = (s: string): string => s.replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' ');
const bullets = (items: readonly string[]): string[] =>
  items.length > 0 ? items.map((i) => `- ${i}`) : ['_None._'];
const round1 = (n: number): number => Math.round(n * 10) / 10;

/** Markdown handoff for the engineering team. Contains the five required sections. */
export function renderHandoffMarkdown(plan: Plan, input?: StoryInput): string {
  const t = plan.totals;
  const lines: string[] = [`# ${input?.title ?? 'Development plan'}`];

  if (input) lines.push('', `> ${input.story.replace(/\s*\n\s*/g, ' ')}`);

  lines.push(
    '',
    `**Expected effort:** ${t.expectedHours} h (range ${t.optimisticHours}-${t.pessimisticHours} h) | ` +
      `**Critical path:** ${t.criticalPathHours} h | **Uncertainty:** ${plan.discovery.uncertaintyLevel}`,
    '',
    '## Discovery',
    '',
    '### Assumptions',
    ...bullets(plan.discovery.assumptions),
    '',
    '### Risks',
    ...bullets(plan.discovery.risks.map((r) => `(${r.impact}) ${r.description}`)),
    '',
    '### Open questions',
    ...bullets(
      plan.discovery.openQuestions.map(
        (q) => `${q.id}${q.blocking ? ' **[BLOCKING]**' : ''} ${q.question} (owner: ${q.suggestedOwner}). Why: ${q.why}`,
      ),
    ),
    '',
    '## Tasks',
    '',
    '| ID | Title | Role | Depends on | Acceptance criteria |',
    '|----|-------|------|------------|---------------------|',
    ...plan.tasks.map(
      (k) =>
        `| ${k.id} | ${cell(k.title)} | ${k.role} | ${k.dependsOn.join(', ') || '-'} | ${cell(k.acceptanceCriteria.join('; '))} |`,
    ),
    '',
    '## Estimates',
    '',
    '| Task | Optimistic | Likely | Pessimistic | Expected (PERT) | Confidence |',
    '|------|-----------:|-------:|------------:|----------------:|------------|',
    ...plan.estimates.map(
      (e) =>
        `| ${e.taskId} | ${e.optimisticH} | ${e.likelyH} | ${e.pessimisticH} | ${round1(pertExpected(e))} | ${e.confidence} |`,
    ),
    '',
    '## Developer Specs',
  );

  for (const spec of plan.devSpecs) {
    lines.push(
      '',
      `### ${spec.role}`,
      '',
      spec.summary,
      '',
      `**Tasks:** ${spec.taskIds.join(', ') || '-'}`,
      '',
      '**Technical notes**',
      ...bullets(spec.technicalNotes),
      '',
      '**Definition of done**',
      ...bullets(spec.definitionOfDone),
    );
  }

  lines.push(
    '',
    '## Team',
    '',
    '| Role | Seniority | Allocation (FTE) | Why |',
    '|------|-----------|-----------------:|-----|',
    ...plan.team.map((m) => `| ${m.role} | ${m.seniority} | ${m.allocation} | ${cell(m.reason)} |`),
    '',
  );

  return lines.join('\n');
}
