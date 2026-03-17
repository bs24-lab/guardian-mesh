import type { ReplayEvent } from "@guardian-mesh/contracts";
import type { EventLogWriter } from "@guardian-mesh/replay";

export interface ReplayLoggingStage {
  name: "replay_logging";
}

export function createReplayLoggingStage(): ReplayLoggingStage {
  return {
    name: "replay_logging"
  };
}

export async function persistReplayEvents(
  writer: EventLogWriter,
  events: ReplayEvent[]
): Promise<void> {
  for (const event of events) {
    await writer.append(event);
  }
}
