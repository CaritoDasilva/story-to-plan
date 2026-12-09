/** Plain-language labels for people who are not engineers. */
const ROLES: Record<string, string> = {
  frontend: 'Front-end (screens)',
  backend: 'Back-end (server and data)',
  qa: 'Quality testing',
  devops: 'Infrastructure and releases',
  design: 'Design',
  data: 'Data',
  security: 'Security',
  mobile: 'Mobile app',
  product: 'Product',
};
export const roleLabel = (role: string): string => ROLES[role] ?? role;

const SENIORITY = { junior: 'Junior', mid: 'Experienced', senior: 'Senior' } as const;
export const seniorityLabel = (s: keyof typeof SENIORITY): string => SENIORITY[s];

export const allocationLabel = (a: number): string => (a === 1 ? 'Full-time' : `${Math.round(a * 100)}% of their time`);

export const impactLabel = (i: string): string => `${i.charAt(0).toUpperCase()}${i.slice(1)} risk`;

const CLARITY = { high: 'Very unclear', medium: 'Somewhat unclear', low: 'Clear' } as const;
export const clarityLabel = (u: keyof typeof CLARITY): string => CLARITY[u];

/** Hours to person-days (8 h per day). */
export const toDays = (hours: number, digits = 0): string => {
  const f = 10 ** digits;
  return (Math.round((hours / 8) * f) / f).toString();
};

const STEPS: Record<string, string> = {
  discovery: 'Finding what is unclear',
  decomposer: 'Breaking the story into tasks',
  estimator: 'Estimating time',
  specWriter: 'Writing what each person builds',
  team: 'Choosing the team',
};
export const stepLabel = (name: string): string => STEPS[name] ?? name;

const STATUS: Record<string, string> = {
  queued: 'Waiting',
  running: 'Working on it',
  retrying: 'Trying again',
  completed: 'Done',
  failed: 'Problem',
};
export const statusLabel = (s: string): string => STATUS[s] ?? s;
