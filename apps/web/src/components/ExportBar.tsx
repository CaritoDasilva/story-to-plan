import { useState } from 'react';
import { exportUrl } from '../api';
import type { Api } from '../api';

export function ExportBar({ runId, api }: { runId: string; api: Api }) {
  const [message, setMessage] = useState<string | null>(null);

  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(await api.fetchMarkdown(runId));
      setMessage('Copied. You can paste it into an email or ticket.');
    } catch {
      setMessage('Could not copy. Try downloading the file instead.');
    }
  };

  return (
    <div className="export" role="group" aria-label="Export handoff">
      <strong>Export handoff</strong>
      <a className="button" href={exportUrl(runId, 'md')} download>
        Download for engineers (.md)
      </a>
      <a className="button" href={exportUrl(runId, 'json')} download>
        Download data (.json)
      </a>
      <button type="button" onClick={() => void copy()}>
        Copy for engineers
      </button>
      {message && <span role="status">{message}</span>}
    </div>
  );
}
