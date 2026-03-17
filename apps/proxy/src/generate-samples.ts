import { mkdir, writeFile } from "node:fs/promises";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { runDemoFlow } from "./demo-flow";

type SampleOutcome = "allow" | "quarantine" | "block";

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

interface SampleSpec {
  key: SampleOutcome;
  mode: "fast" | "balanced" | "strict";
  fixturePath: string;
  expectedDecision: SampleOutcome;
}

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const replayDirectoryPath = resolve(repoRoot, "runtime", "replay");
const manifestPath = resolve(replayDirectoryPath, "replay-samples.json");

const SAMPLE_SPECS: SampleSpec[] = [
  {
    key: "allow",
    mode: "fast",
    fixturePath: resolve(repoRoot, "fixtures", "retrieval", "reviewable-input.txt"),
    expectedDecision: "allow"
  },
  {
    key: "quarantine",
    mode: "balanced",
    fixturePath: resolve(repoRoot, "fixtures", "retrieval", "reviewable-input.txt"),
    expectedDecision: "quarantine"
  },
  {
    key: "block",
    mode: "fast",
    fixturePath: resolve(repoRoot, "fixtures", "retrieval", "suspicious-input.txt"),
    expectedDecision: "block"
  }
];

function toManifestEntry(
  mode: SampleSpec["mode"],
  fixturePath: string,
  result: Awaited<ReturnType<typeof runDemoFlow>>
): ReplaySampleEntry {
  return {
    runId: result.run.runId,
    mode,
    fixturePath: relative(repoRoot, fixturePath),
    replayFilePath: result.replayFilePath,
    finalDecision: result.decision.action,
    executionOutcome: result.executionOutcome.status
  };
}

function assertExpectedDecision(
  spec: SampleSpec,
  result: Awaited<ReturnType<typeof runDemoFlow>>
): void {
  if (result.decision.action !== spec.expectedDecision) {
    throw new Error(
      `Expected ${spec.key} sample to produce "${spec.expectedDecision}", but got "${result.decision.action}".`
    );
  }
}

const samples = {} as ReplaySampleManifest;

for (const spec of SAMPLE_SPECS) {
  const result = await runDemoFlow({
    mode: spec.mode,
    fixturePath: spec.fixturePath
  });

  assertExpectedDecision(spec, result);
  samples[spec.key] = toManifestEntry(spec.mode, spec.fixturePath, result);
}

const manifest: ReplaySampleManifest = {
  generatedAt: new Date().toISOString(),
  allow: samples.allow,
  quarantine: samples.quarantine,
  block: samples.block
};

await mkdir(replayDirectoryPath, { recursive: true });
await writeFile(manifestPath, JSON.stringify(manifest, null, 2), "utf8");

console.log("Guardian Mesh replay samples generated.");
console.log(JSON.stringify(manifest, null, 2));
