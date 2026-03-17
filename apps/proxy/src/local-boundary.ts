import {
  createInjectionRetrievalRiskAgent,
  createRulePrecheckAgent,
  createToolIntentMemoryGateAgent
} from "@guardian-mesh/agents";
import type {
  DemoFixtureIngressRequest,
  ExecutionOutcome,
  Finding,
  HostRuntimeIngressRequest,
  PolicyDecision,
  ProxyIngressRequest,
  ReplayEvent,
  Run,
  Segment,
  SourceArtifact,
  SourceType
} from "@guardian-mesh/contracts";
import type { EventLogWriter } from "@guardian-mesh/replay";
import { readFile } from "node:fs/promises";
import { basename, extname } from "node:path";
import { createBoundaryReplayPayload } from "./boundary-semantics";
import { runFrontlineAgents } from "./stages/agent-orchestration";
import { evaluateExecutionBoundary } from "./stages/execution-boundary";
import { ingestTextInput } from "./stages/ingress";
import { resolvePolicyDecision } from "./stages/policy-coordinator";
import { persistReplayEvents } from "./stages/replay-logging";

export interface BoundaryRunResult {
  requestKind: ProxyIngressRequest["kind"];
  run: Run;
  sourceArtifact: SourceArtifact;
  segments: Segment[];
  findings: Finding[];
  decision: PolicyDecision;
  executionOutcome: ExecutionOutcome;
  replayFilePath: string;
  replayEvents: ReplayEvent[];
}

export interface LocalBoundaryOptions {
  replayStore: EventLogWriter;
  replayFilePathResolver?: (runId: string) => string;
  opaBaseUrl?: string;
}

interface ResolvedIngressSource {
  sourceText: string;
  contentRef: string;
  sourceType: SourceType;
  ingressPathHint?: string;
  sessionId?: string;
  scenarioId?: string;
  runStartedSummary: string;
  receivedSummary: string;
  segmentedSummary: string;
}

export interface CreateDemoFixtureRequestParams {
  fixturePath: string;
  mode: DemoFixtureIngressRequest["mode"];
  sourceType?: SourceType;
  sessionId?: string;
  scenarioId?: string;
}

function defaultScenarioIdFromFixture(fixturePath: string): string {
  const fileName = basename(fixturePath, extname(fixturePath));
  return `demo-${fileName}`;
}

function resolveReplayFilePath(
  runId: string,
  options: LocalBoundaryOptions
): string {
  return options.replayFilePathResolver?.(runId) ?? `memory://${runId}`;
}

async function resolveIngressSource(
  request: ProxyIngressRequest
): Promise<ResolvedIngressSource> {
  if (request.kind === "demo_fixture") {
    return {
      sourceText: await readFile(request.fixturePath, "utf8"),
      contentRef: request.fixturePath,
      sourceType: request.sourceType ?? "user_input",
      ingressPathHint: "demo_fixture",
      sessionId: request.sessionId ?? "demo-session",
      scenarioId: request.scenarioId ?? defaultScenarioIdFromFixture(request.fixturePath),
      runStartedSummary: "Started one local Guardian Mesh demo boundary run.",
      receivedSummary: "Received one local demo input artifact.",
      segmentedSummary: "Created one initial segment from the input artifact."
    };
  }

  return {
    sourceText: request.content,
    contentRef: request.contentRef,
    sourceType: request.sourceType,
    ingressPathHint: request.adapter,
    sessionId: request.sessionId ?? request.requestId,
    scenarioId: request.scenarioId,
    runStartedSummary: `Started one local Guardian Mesh host-runtime boundary run for ${request.hostRuntime}.`,
    receivedSummary:
      "Received one host-runtime input artifact through the local proxy boundary.",
    segmentedSummary:
      "Created one initial segment from the host-runtime input artifact."
  };
}

function createRun(
  request: ProxyIngressRequest,
  resolved: ResolvedIngressSource,
  startedAt: string
): Run {
  return {
    runId: `run-${startedAt.replace(/[:.]/g, "-")}`,
    sessionId: resolved.sessionId,
    mode: request.mode,
    scenarioId: resolved.scenarioId,
    hostRuntime: request.hostRuntime,
    startedAt
  };
}

export function createDemoFixtureRequest(
  params: CreateDemoFixtureRequestParams
): DemoFixtureIngressRequest {
  return {
    kind: "demo_fixture",
    hostRuntime: "local_demo",
    mode: params.mode,
    fixturePath: params.fixturePath,
    sourceType: params.sourceType,
    sessionId: params.sessionId,
    scenarioId: params.scenarioId ?? defaultScenarioIdFromFixture(params.fixturePath)
  };
}

export async function processLocalBoundaryRequest(
  request: ProxyIngressRequest,
  options: LocalBoundaryOptions
): Promise<BoundaryRunResult> {
  const startedAt = new Date().toISOString();
  const resolved = await resolveIngressSource(request);
  const run = createRun(request, resolved, startedAt);

  const replayEvents: ReplayEvent[] = [
    {
      eventId: `${run.runId}-event-run-started`,
      runId: run.runId,
      timestamp: startedAt,
      stage: "observability",
      eventType: "run_started",
      status: "completed",
      entityType: "run",
      entityId: run.runId,
      summary: resolved.runStartedSummary
    }
  ];

  const ingested = ingestTextInput({
    run,
    sourceText: resolved.sourceText,
    contentRef: resolved.contentRef,
    sourceType: resolved.sourceType,
    ingressPathHint: resolved.ingressPathHint,
    now: new Date().toISOString(),
    receivedSummary: resolved.receivedSummary,
    segmentedSummary: resolved.segmentedSummary
  });

  replayEvents.push(...ingested.events);

  const agentResults = await runFrontlineAgents({
    run,
    mode: run.mode,
    sourceArtifacts: [ingested.sourceArtifact],
    segments: ingested.segments,
    agents: [
      createRulePrecheckAgent(),
      createInjectionRetrievalRiskAgent(),
      createToolIntentMemoryGateAgent()
    ]
  });

  replayEvents.push(...agentResults.events);

  const policy = await resolvePolicyDecision({
    run,
    mode: run.mode,
    findings: agentResults.findings,
    opaBaseUrl: options.opaBaseUrl
  });

  replayEvents.push(policy.event);

  const execution = evaluateExecutionBoundary({
    run,
    mode: run.mode,
    decision: policy.decision
  });
  const boundaryReplayPayload = createBoundaryReplayPayload({
    decision: policy.decision,
    executionOutcome: execution.outcome,
    findings: agentResults.findings
  });

  replayEvents.push(...execution.events);
  replayEvents.push({
    eventId: `${run.runId}-event-boundary-response`,
    runId: run.runId,
    timestamp: new Date().toISOString(),
    stage: "execution_boundary",
    eventType: "boundary_response_prepared",
    status:
      policy.decision.action === "allow"
        ? "completed"
        : policy.decision.action === "quarantine"
          ? "blocked"
          : "blocked",
    entityType: "boundary_response",
    entityId: `${run.runId}-boundary-response`,
    summary: boundaryReplayPayload.boundarySummary,
    payload: {
      boundary: boundaryReplayPayload
    }
  });
  replayEvents.push({
    eventId: `${run.runId}-event-run-finished`,
    runId: run.runId,
    timestamp: new Date().toISOString(),
    stage: "observability",
    eventType: "run_finished",
    status: "completed",
    entityType: "run",
    entityId: run.runId,
    summary: "Finished the local Guardian Mesh boundary run."
  });

  await persistReplayEvents(options.replayStore, replayEvents);

  return {
    requestKind: request.kind,
    run,
    sourceArtifact: ingested.sourceArtifact,
    segments: agentResults.segments,
    findings: agentResults.findings,
    decision: policy.decision,
    executionOutcome: execution.outcome,
    replayFilePath: resolveReplayFilePath(run.runId, options),
    replayEvents
  };
}

export function createHostRuntimeInput(
  input: HostRuntimeIngressRequest
): HostRuntimeIngressRequest {
  return input;
}
