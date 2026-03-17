import type { ReplayEvent } from "@guardian-mesh/contracts";
import { readdir, readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";

interface RunListItem {
  runId: string;
  startedAt?: string;
  lastEventAt?: string;
  eventCount: number;
  findingCount: number;
}

interface ReplaySampleEntry {
  runId: string;
  mode: "fast" | "balanced" | "strict";
  fixturePath: string;
  replayFilePath: string;
  finalDecision: string;
  executionOutcome: string;
}

interface ReplaySampleManifest {
  generatedAt: string;
  allow: ReplaySampleEntry;
  quarantine: ReplaySampleEntry;
  block: ReplaySampleEntry;
}

const dashboardDir = dirname(fileURLToPath(import.meta.url));
const replayBasePath = resolve(dashboardDir, "..", "..", "runtime", "replay");
const replaySamplesPath = resolve(replayBasePath, "replay-samples.json");

async function readEventsForRun(runId: string): Promise<ReplayEvent[]> {
  const filePath = resolve(replayBasePath, `${runId}.jsonl`);
  const content = await readFile(filePath, "utf8");

  return content
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => JSON.parse(line) as ReplayEvent);
}

async function listRuns(): Promise<RunListItem[]> {
  let files;

  try {
    files = await readdir(replayBasePath, { withFileTypes: true });
  } catch (error) {
    const maybeNodeError = error as NodeJS.ErrnoException;

    if (maybeNodeError.code === "ENOENT") {
      return [];
    }

    throw error;
  }

  const runIds = files
    .filter((entry) => entry.isFile() && entry.name.endsWith(".jsonl"))
    .map((entry) => entry.name.replace(/\.jsonl$/, ""))
    .sort((left, right) => right.localeCompare(left));

  const runs = await Promise.all(
    runIds.map(async (runId) => {
      const events = await readEventsForRun(runId);
      const startedAt = events.find((event) => event.eventType === "run_started")?.timestamp;
      const lastEventAt = events.at(-1)?.timestamp;

      return {
        runId,
        startedAt,
        lastEventAt,
        eventCount: events.length,
        findingCount: events.filter((event) => event.eventType === "finding_emitted").length
      };
    })
  );

  return runs;
}

async function readReplaySamples(): Promise<ReplaySampleManifest | null> {
  try {
    const content = await readFile(replaySamplesPath, "utf8");
    return JSON.parse(content) as ReplaySampleManifest;
  } catch (error) {
    const maybeNodeError = error as NodeJS.ErrnoException;

    if (maybeNodeError.code === "ENOENT") {
      return null;
    }

    throw error;
  }
}

function createReplayApiPlugin(): Plugin {
  const attachReplayApi = (
    middlewares: {
      use: (
        handler: (
          request: { method?: string; url?: string },
          response: {
            statusCode?: number;
            setHeader: (name: string, value: string) => void;
            end: (body: string) => void;
          },
          next: (error?: unknown) => void
        ) => void
      ) => void;
    }
  ) => {
    middlewares.use(async (request, response, next) => {
      if (request.method !== "GET" || !request.url) {
        next();
        return;
      }

      const url = new URL(request.url, "http://localhost");

      try {
        if (url.pathname === "/api/runs") {
          const runs = await listRuns();

          response.setHeader("Content-Type", "application/json");
          response.end(JSON.stringify({ runs }));
          return;
        }

        if (url.pathname === "/api/replay-samples") {
          const samples = await readReplaySamples();

          response.setHeader("Content-Type", "application/json");
          response.end(JSON.stringify({ samples }));
          return;
        }

        const eventsMatch = url.pathname.match(/^\/api\/runs\/([^/]+)\/events$/);

        if (!eventsMatch) {
          next();
          return;
        }

        const requestedRunId = decodeURIComponent(eventsMatch[1]);
        const events = await readEventsForRun(requestedRunId);

        response.setHeader("Content-Type", "application/json");
        response.end(JSON.stringify({ runId: requestedRunId, events }));
      } catch (error) {
        const maybeNodeError = error as NodeJS.ErrnoException;
        const requestedRunId = decodeURIComponent(
          url.pathname.match(/^\/api\/runs\/([^/]+)\/events$/)?.[1] ?? "unknown"
        );

        if (maybeNodeError.code === "ENOENT") {
          response.statusCode = 404;
          response.setHeader("Content-Type", "application/json");
          response.end(
            JSON.stringify({ error: `Replay for ${requestedRunId} was not found.` })
          );
          return;
        }

        next(error);
      }
    });
  };

  return {
    name: "guardian-mesh-replay-api",
    configureServer(server) {
      attachReplayApi(server.middlewares);
    },
    configurePreviewServer(server) {
      attachReplayApi(server.middlewares);
    }
  };
}

export default defineConfig({
  plugins: [createReplayApiPlugin()],
  server: {
    host: "127.0.0.1",
    port: 4173,
    strictPort: true
  },
  preview: {
    host: "127.0.0.1",
    port: 4174,
    strictPort: true
  }
});
