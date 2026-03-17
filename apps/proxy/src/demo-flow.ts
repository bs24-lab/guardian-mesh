import type {
  PolicyMode,
  DemoFixtureIngressRequest
} from "@guardian-mesh/contracts";
import { JsonlReplayStore } from "@guardian-mesh/replay";
import { basename, dirname, extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createProxyApp } from "./app";
import {
  createDemoFixtureRequest,
  type BoundaryRunResult
} from "./local-boundary";

export type DemoRunResult = BoundaryRunResult;

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

const DEFAULT_FIXTURE_PATH = resolve(
  repoRoot,
  "fixtures",
  "retrieval",
  "suspicious-input.txt"
);

const DEFAULT_REPLAY_PATH = resolve(repoRoot, "runtime", "replay");
const DEFAULT_OPA_BASE_URL = process.env.GUARDIAN_MESH_OPA_URL ?? "http://127.0.0.1:8181";

export interface DemoRunOptions {
  mode?: PolicyMode;
  fixturePath?: string;
  opaBaseUrl?: string;
}

export async function runDemoFlow(
  options: DemoRunOptions = {}
): Promise<DemoRunResult> {
  const mode = options.mode ?? "balanced";
  const fixturePath = options.fixturePath ?? DEFAULT_FIXTURE_PATH;
  const replayStore = new JsonlReplayStore(DEFAULT_REPLAY_PATH);
  const app = createProxyApp({
    replayStore,
    replayFilePathResolver: (runId) => replayStore.getRunFilePath(runId),
    opaBaseUrl: options.opaBaseUrl ?? DEFAULT_OPA_BASE_URL
  });
  const request: DemoFixtureIngressRequest = createDemoFixtureRequest({
    fixturePath,
    mode,
    scenarioId:
      fixturePath === DEFAULT_FIXTURE_PATH
        ? "local-suspicious-input"
        : `demo-${basename(fixturePath, extname(fixturePath))}`
  });

  return app.acceptBoundaryRequest(request);
}
