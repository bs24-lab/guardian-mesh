import { JsonlReplayStore } from "@guardian-mesh/replay";
import { readdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const replayBasePath = resolve(repoRoot, "runtime", "replay");

async function getLatestRunId(): Promise<string> {
  let files;

  try {
    files = await readdir(replayBasePath, { withFileTypes: true });
  } catch (error) {
    const maybeNodeError = error as NodeJS.ErrnoException;

    if (maybeNodeError.code === "ENOENT") {
      throw new Error(
        "No replay directory exists yet. Run `npm run demo:run` first."
      );
    }

    throw error;
  }

  const runFiles = files
    .filter((entry) => entry.isFile() && entry.name.endsWith(".jsonl"))
    .map((entry) => entry.name);

  if (runFiles.length === 0) {
    throw new Error("No replay output files were found. Run the demo first.");
  }

  runFiles.sort((left, right) => right.localeCompare(left));

  return runFiles[0].replace(/\.jsonl$/, "");
}

const runId = process.argv[2] ?? (await getLatestRunId());
const store = new JsonlReplayStore(replayBasePath);
const events = await store.listByRun(runId);

console.log(`Replay for ${runId}`);

for (const event of events) {
  const agentLabel =
    event.agent && !(event.entityType === "agent" && event.entityId === event.agent)
      ? ` | agent:${event.agent}`
      : "";

  console.log(
    `${event.timestamp} | ${event.stage} | ${event.eventType} | ${event.status} | ${event.entityType}:${event.entityId}${agentLabel} | ${event.summary}`
  );
}
