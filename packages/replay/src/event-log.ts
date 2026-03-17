import type { ReplayEvent } from "@guardian-mesh/contracts";

export interface EventLogWriter {
  append(event: ReplayEvent): Promise<void>;
}

export interface ReplayLoader {
  listByRun(runId: string): Promise<ReplayEvent[]>;
}

export class InMemoryReplayStore implements EventLogWriter, ReplayLoader {
  private readonly events: ReplayEvent[] = [];

  async append(event: ReplayEvent): Promise<void> {
    this.events.push(event);
  }

  async listByRun(runId: string): Promise<ReplayEvent[]> {
    return this.events.filter((event) => event.runId === runId);
  }
}
