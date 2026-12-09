import type { RunEvent } from '@s2p/shared';
import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/infra/event-bus';

const started: RunEvent = { type: 'agent.started', agent: 'discovery', at: 't' };
const completed: RunEvent = { type: 'run.completed', at: 't' };
const failed: RunEvent = { type: 'run.failed', at: 't', error: { code: 'INTERNAL', message: 'x' } };

describe('EventBus', () => {
  it('replays history then streams live events and flags the terminal one', () => {
    const bus = new EventBus();
    bus.publish('r', started);
    const seen: Array<[string, boolean]> = [];
    bus.subscribe('r', (e, done) => seen.push([e.type, done]));
    bus.publish('r', completed);
    expect(seen).toEqual([
      ['agent.started', false],
      ['run.completed', true],
    ]);
    expect(bus.isFinished('r')).toBe(true);
  });

  it('replays a finished run with done on the last event only and ignores later publishes', () => {
    const bus = new EventBus();
    bus.publish('r', started);
    bus.publish('r', failed);
    bus.publish('r', started);
    const seen: boolean[] = [];
    const unsub = bus.subscribe('r', (_e, done) => seen.push(done));
    expect(seen).toEqual([false, true]);
    unsub();
  });

  it('unsubscribe stops delivery and isolates runs', () => {
    const bus = new EventBus();
    let n = 0;
    const unsub = bus.subscribe('a', () => n++);
    bus.publish('a', started);
    unsub();
    bus.publish('a', started);
    bus.publish('b', started);
    expect(n).toBe(1);
    expect(bus.isFinished('a')).toBe(false);
    expect(bus.isFinished('unknown')).toBe(false);
  });

  it('drops a listener that throws without affecting others', () => {
    const bus = new EventBus();
    let n = 0;
    bus.subscribe('r', () => {
      throw new Error('bad');
    });
    bus.subscribe('r', () => n++);
    bus.publish('r', started);
    bus.publish('r', started);
    expect(n).toBe(2);
  });
});
