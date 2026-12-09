import { describe, expect, it } from 'vitest';
import { renderHandoffMarkdown } from '../src/handoff';
import { makePlan } from './fixtures';

const story = { title: 'Share reports', story: 'Users share reports\nwith their team' };

describe('renderHandoffMarkdown', () => {
  it('contains the five required sections', () => {
    const md = renderHandoffMarkdown(makePlan(), story);
    for (const heading of ['## Discovery', '## Tasks', '## Estimates', '## Developer Specs', '## Team']) {
      expect(md).toContain(heading);
    }
  });

  it('renders title, collapsed story, totals and PERT values', () => {
    const md = renderHandoffMarkdown(makePlan(), story);
    expect(md).toContain('# Share reports');
    expect(md).toContain('> Users share reports with their team');
    expect(md).toContain('**Expected effort:** 11 h (range 5-21 h)');
    expect(md).toContain('| T-001 | 2 | 4 | 12 | 5 | medium |');
  });

  it('marks blocking questions only', () => {
    const md = renderHandoffMarkdown(makePlan(), story);
    expect(md).toContain('Q-001 **[BLOCKING]** Who can share?');
    expect(md).toContain('Q-002 Which formats?');
  });

  it('falls back to a default title when no input or no title is given', () => {
    expect(renderHandoffMarkdown(makePlan())).toContain('# Development plan');
    expect(renderHandoffMarkdown(makePlan())).not.toContain('\n> ');
    expect(renderHandoffMarkdown(makePlan(), { story: 'Users share reports with team' })).toContain(
      '# Development plan',
    );
  });

  it('escapes table separators and flattens newlines in cells', () => {
    const plan = makePlan();
    plan.tasks[0]!.title = 'A | B\nC';
    expect(renderHandoffMarkdown(plan)).toContain('| T-001 | A \\| B C |');
  });

  it('shows placeholders for empty lists', () => {
    const plan = makePlan();
    plan.discovery.assumptions = [];
    plan.tasks[1]!.dependsOn = [];
    plan.devSpecs[0]!.taskIds = [];
    const md = renderHandoffMarkdown(plan);
    expect(md).toContain('### Assumptions\n_None._');
    expect(md).toContain('**Technical notes**\n_None._');
    expect(md).toContain('**Tasks:** -');
    expect(md).toContain('| T-002 | Build UI | frontend | - |');
  });
});
