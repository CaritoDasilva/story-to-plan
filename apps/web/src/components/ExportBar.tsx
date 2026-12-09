import { useState } from 'react';
import { exportUrl } from '../api';
import type { Api } from '../api';

export function ExportBar({ runId, api }: { runId: string; api: Api }) {
  const [message, setMessage] = useState<string | null>(null);

  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(await api.fetchMarkdown(runId));
      setMessage('Markdown copied to clipboard.');
    } catch {
      setMessage('Could not copy the Markdown. Try downloading it instead.');
    }
  };

  return (
    <div className="export" role="group" aria-label="Export handoff">
      <strong>Export handoff</strong>
      <a className="button" href={exportUrl(runId, 'md')} download>
        Download .md
      </a>
      <a className="button" href={exportUrl(runId, 'json')} download>
        Download .json
      </a>
      <button type="button" onClick={() => void copy()}>
        Copy Markdown
      </button>
      {message && <span role="status">{message}</span>}
    </div>
  );
}
