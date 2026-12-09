import { describe, expect, it, vi } from 'vitest';
import { ApiError, createApi, eventsUrl, exportUrl } from '../src/api';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe('api client', () => {
  it('builds urls', () => {
    expect(eventsUrl('a b')).toBe('/api/runs/a%20b/events');
    expect(exportUrl('r1', 'md')).toBe('/api/runs/r1/export?format=md');
  });

  it('starts a run with a JSON POST', async () => {
    const f = vi.fn().mockResolvedValue(json({ runId: 'r1' }, 202));
    const id = await createApi(f).startRun({ story: 'x'.repeat(20) });
    expect(id).toBe('r1');
    expect(f).toHaveBeenCalledWith('/api/runs', expect.objectContaining({ method: 'POST' }));
  });

  it('gets a run and markdown', async () => {
    const f = vi.fn().mockResolvedValueOnce(json({ id: 'r1' })).mockResolvedValueOnce(new Response('# md'));
    const api = createApi(f);
    expect((await api.getRun('r1')).id).toBe('r1');
    expect(await api.fetchMarkdown('r1')).toBe('# md');
  });

  it('maps API error bodies', async () => {
    const f = vi.fn().mockResolvedValue(json({ error: { code: 'bad_input', message: 'Too short' } }, 400));
    await expect(createApi(f).getRun('r1')).rejects.toMatchObject({ code: 'bad_input', message: 'Too short' });
  });

  it('falls back to a generic http error', async () => {
    const f = vi.fn().mockResolvedValue(new Response('oops', { status: 500 }));
    await expect(createApi(f).getRun('r1')).rejects.toMatchObject({ code: 'http_error', message: 'Request failed (500)' });
  });

  it('reports network failures', async () => {
    const f = vi.fn().mockRejectedValue(new TypeError('down'));
    const err = await createApi(f).getRun('r1').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ code: 'network' });
  });
});
