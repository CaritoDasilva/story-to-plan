import { AGENT_NAMES, AgentFailedError, type AgentState, type PlanPipeline, type Run, type RunEvent, type StoryInput } from '@s2p/shared';
import type { EventBus } from '../infra/event-bus';
import type { Clock, IdGenerator, JobQueue, RunRepository } from '../infra/ports';

export interface RunServiceDeps {
  pipeline: PlanPipeline;
  repo: RunRepository;
  queue: JobQueue;
  bus: EventBus;
  now: Clock;
  newId: IdGenerator;
  log?: (obj: Record<string, unknown>, msg: string) => void;
}

export class RunService {
  constructor(private readonly d: RunServiceDeps) {}

  async createRun(input: StoryInput): Promise<Run> {
    const at = this.d.now();
    const run: Run = {
      id: this.d.newId(),
      status: 'queued',
      input,
      agents: AGENT_NAMES.map((name): AgentState => ({ name, status: 'queued', attempts: 0 })),
      createdAt: at,
      updatedAt: at,
    };
    await this.d.repo.create(run);
    const working = structuredClone(run);
    this.d.queue.enqueue(() => this.execute(working));
    return run;
  }

  getRun(id: string): Promise<Run | undefined> {
    return this.d.repo.get(id);
  }

  private async save(run: Run): Promise<void> {
    run.updatedAt = this.d.now();
    await this.d.repo.update(structuredClone(run));
  }

  private applyEvent(run: Run, e: RunEvent): void {
    if (!('agent' in e)) return;
    const agent = run.agents.find((a) => a.name === e.agent)!;
    switch (e.type) {
      case 'agent.started':
        agent.status = 'running';
        agent.attempts = Math.max(agent.attempts, 1);
        agent.startedAt ??= e.at;
        break;
      case 'agent.retrying':
        agent.status = 'retrying';
        agent.attempts++;
        break;
      case 'agent.completed':
        agent.status = 'completed';
        agent.endedAt = e.at;
        break;
      case 'agent.failed':
        agent.status = 'failed';
        agent.endedAt = e.at;
        agent.error = e.error;
        break;
    }
  }

  private async execute(run: Run): Promise<void> {
    const log = (obj: Record<string, unknown>, msg: string) => this.d.log?.({ runId: run.id, ...obj }, msg);
    // Saves are chained so writes reach the repository in event order.
    let chain: Promise<void> = Promise.resolve();
    const persistLater = (): void => {
      chain = chain.then(() => this.save(run)).catch((err) => log({ err: String(err) }, 'persist failed'));
    };
    try {
      run.status = 'running';
      await this.save(run);
      log({}, 'run started');
      const plan = await this.d.pipeline.run(run.input, (e) => {
        this.applyEvent(run, e);
        this.d.bus.publish(run.id, e);
        persistLater();
      });
      await chain;
      run.plan = plan;
      run.status = 'completed';
      await this.save(run);
      this.d.bus.publish(run.id, { type: 'run.completed', at: this.d.now() });
      log({}, 'run completed');
    } catch (err) {
      await chain;
      const error =
        err instanceof AgentFailedError
          ? { code: 'AGENT_FAILED', message: err.message }
          : { code: 'INTERNAL', message: 'Unexpected error while generating the plan' };
      log({ err: err instanceof Error ? err.message : String(err), code: error.code }, 'run failed');
      run.status = 'failed';
      run.error = error;
      try {
        await this.save(run);
      } finally {
        this.d.bus.publish(run.id, { type: 'run.failed', at: this.d.now(), error });
      }
    }
  }
}
