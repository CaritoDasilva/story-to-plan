export type ErrorCode = 'VALIDATION_ERROR' | 'NOT_FOUND' | 'CONFLICT' | 'RATE_LIMITED' | 'INTERNAL';

export class ApiError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export const notFound = (what: string): ApiError => new ApiError(404, 'NOT_FOUND', `${what} not found`);
export const conflict = (message: string): ApiError => new ApiError(409, 'CONFLICT', message);
export const invalid = (message: string): ApiError => new ApiError(400, 'VALIDATION_ERROR', message);

export interface ErrorBody {
  error: { code: ErrorCode; message: string };
}

/** Maps any thrown value to the typed error envelope. Unknown errors never leak details. */
export function toEnvelope(err: unknown): { statusCode: number; body: ErrorBody } {
  if (err instanceof ApiError) {
    return { statusCode: err.statusCode, body: { error: { code: err.code, message: err.message } } };
  }
  const status = (err as { statusCode?: unknown } | null)?.statusCode;
  const message = err instanceof Error ? err.message : 'Bad request';
  if (status === 429) {
    return { statusCode: 429, body: { error: { code: 'RATE_LIMITED', message: 'Too many requests, slow down' } } };
  }
  if (status === 413) {
    return { statusCode: 413, body: { error: { code: 'VALIDATION_ERROR', message: 'Request body too large' } } };
  }
  if (typeof status === 'number' && status >= 400 && status < 500) {
    return { statusCode: 400, body: { error: { code: 'VALIDATION_ERROR', message } } };
  }
  return { statusCode: 500, body: { error: { code: 'INTERNAL', message: 'Internal server error' } } };
}
