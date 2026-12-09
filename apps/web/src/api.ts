import type { Run, StoryInput } from '@s2p/shared';

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export class ApiError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
  }
}

export interface Api {
  startRun(input: StoryInput): Promise<string>;
  getRun(id: string): Promise<Run>;
  fetchMarkdown(id: string): Promise<string>;
}

export const eventsUrl = (id: string): string => `/api/runs/${encodeURIComponent(id)}/events`;
export const exportUrl = (id: string, format: 'md' | 'json'): string =>
  `/api/runs/${encodeURIComponent(id)}/export?format=${format}`;

async function failure(res: Response): Promise<ApiError> {
  try {
    const body = (await res.json()) as { error: { code: string; message: string } };
    return new ApiError(body.error.code, body.error.message);
  } catch {
    return new ApiError('http_error', `Request failed (${res.status})`);
  }
}

/** Typed API client. `fetchImpl` is injectable so tests need no network. */
export function createApi(fetchImpl: FetchLike): Api {
  const call = async (url: string, init?: RequestInit): Promise<Response> => {
    let res: Response;
    try {
      res = await fetchImpl(url, init);
    } catch {
      throw new ApiError('network', 'Network error: could not reach the server.');
    }
    if (!res.ok) throw await failure(res);
    return res;
  };

  return {
    async startRun(input) {
      const res = await call('/api/runs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      return ((await res.json()) as { runId: string }).runId;
    },
    async getRun(id) {
      return (await (await call(`/api/runs/${encodeURIComponent(id)}`)).json()) as Run;
    },
    async fetchMarkdown(id) {
      return (await call(exportUrl(id, 'md'))).text();
    },
  };
}
