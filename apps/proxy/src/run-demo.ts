import { resolve } from "node:path";
import { runDemoFlow } from "./demo-flow";

function readArgument(flag: string): string | undefined {
  const index = process.argv.indexOf(flag);

  if (index === -1) {
    return undefined;
  }

  return process.argv[index + 1];
}

function readMode() {
  const rawMode = readArgument("--mode");

  if (
    rawMode === undefined ||
    rawMode === "fast" ||
    rawMode === "balanced" ||
    rawMode === "strict"
  ) {
    return rawMode;
  }

  throw new Error(
    `Unsupported mode "${rawMode}". Use --mode fast, --mode balanced, or --mode strict.`
  );
}

const mode = readMode();
const fixtureArgument = readArgument("--fixture");
const opaBaseUrl = readArgument("--opa-url");

const result = await runDemoFlow({
  mode,
  fixturePath: fixtureArgument ? resolve(process.cwd(), fixtureArgument) : undefined,
  opaBaseUrl
});

console.log("Guardian Mesh demo flow completed.");
console.log(
  JSON.stringify(
    {
      runId: result.run.runId,
      mode: result.run.mode,
      sourceArtifact: result.sourceArtifact.artifactId,
      segments: result.segments.length,
      findings: result.findings.map((finding) => ({
        id: finding.findingId,
        agent: finding.agent,
        category: finding.category,
        severity: finding.severity,
        confidence: finding.confidence
      })),
      decision: result.decision.action,
      reasonCodes: result.decision.reasonCodes,
      decisionConfidence: result.decision.confidence,
      executionOutcome: result.executionOutcome.status,
      replayFilePath: result.replayFilePath
    },
    null,
    2
  )
);
