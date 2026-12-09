import type { RunEvent } from '@s2p/shared';

export type RunListener = (event: RunEvent, done: boolean) => void;

interface Channel {
  history: RunEvent[];
  listeners: Set<RunListener>;
  finished: boolean;
}

const isTerminal = (e: RunEvent): boolean => e.type === 'run.completed' || e.type === 'run.failed';

/** Per-run event history with live subscribers. Subscribers get a replay first. */
export class EventBus {
  private readonly channels = new Map<string, Channel>();

  private channel(runId: string): Channel {
    let c = this.channels.get(runId);
    if (!c) {
      c = { history: [], listeners: new Set(), finished: false };
      this.channels.set(runId, c);
    }
    return c;
  }

  publish(runId: string, event: RunEvent): void {
    const c = this.channel(runId);
    if (c.finished) return;
    const done = isTerminal(event);
    c.history.push(event);
    c.finished = done;
    for (const l of [...c.listeners]) {
      try {
        l(event, done);
      } catch {
        c.listeners.delete(l);
      }
    }
    if (done) c.listeners.clear();
  }

  /** Replays history to `listener`, then streams live events. `done` is true on the last one. */
  subscribe(runId: string, listener: RunListener): () => void {
    const c = this.channel(runId);
    for (const [i, e] of c.history.entries()) listener(e, c.finished && i === c.history.length - 1);
    if (c.finished) return () => undefined;
    c.listeners.add(listener);
    return () => {
      c.listeners.delete(listener);
    };
  }

  isFinished(runId: string): boolean {
    return this.channels.get(runId)?.finished ?? false;
  }
}
