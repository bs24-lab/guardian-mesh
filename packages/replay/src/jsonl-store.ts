import type { ReplayEvent } from "@guardian-mesh/contracts";
import type { EventLogWriter, ReplayLoader } from "./event-log";
import { mkdir, readFile, appendFile } from "node:fs/promises";
import { join } from "node:path";

export class JsonlReplayStore implements EventLogWriter, ReplayLoader {
  constructor(private readonly basePath: string) {}

  getRunFilePath(runId: string): string {
    return join(this.basePath, `${runId}.jsonl`);
  }

  async append(event: ReplayEvent): Promise<void> {
    await mkdir(this.basePath, { recursive: true });
    const line = `${JSON.stringify(event)}\n`;
    await appendFile(this.getRunFilePath(event.runId), line, "utf8");
  }

  async listByRun(runId: string): Promise<ReplayEvent[]> {
    try {
      const content = await readFile(this.getRunFilePath(runId), "utf8");
      return content
        .split(/\r?\n/)
        .filter(Boolean)
        .map((line) => JSON.parse(line) as ReplayEvent);
    } catch (error) {
      const maybeNodeError = error as NodeJS.ErrnoException;

      if (maybeNodeError.code === "ENOENT") {
        return [];
      }

      throw error;
    }
  }
}
