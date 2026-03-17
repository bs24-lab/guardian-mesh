import type {
  BoundaryForwardingDisposition,
  OriginTrace,
  BoundaryRequestDisposition,
  BoundaryReturnedResponseKind,
  BoundaryResponseMode,
  ExecutionStatus,
  FindingEvidenceType,
  FindingSeverity,
  PolicyAction,
  PolicyMode,
  ProposalType,
  ReplayEvent
} from "@guardian-mesh/contracts";

export type DashboardSeverity = "high" | "medium" | "low";

export interface FindingView {
  event: ReplayEvent;
  category: string;
  categoryLabel: string;
  severity: FindingSeverity;
  displaySeverity: DashboardSeverity;
  confidence?: number;
  detail: string;
  agentLabel: string;
  evidenceRefs: string[];
  matchedPhrase?: string;
  sourceSegmentId?: string;
  evidenceType?: FindingEvidenceType;
  sourceType?: string;
  sourceRef?: string;
  carrierType?: string;
  carrierRef?: string;
  carrierArtifactId?: string;
  ingressPathHint?: string;
}

export interface OutcomeView {
  event: ReplayEvent;
  label: string;
  detail: string;
}

export interface PolicyResultView extends OutcomeView {
  action?: PolicyAction;
  mode?: PolicyMode;
  reasonCodes: string[];
  confidence?: number;
  inputFindingIds: string[];
  matchedFindingIds: string[];
}

export interface ExecutionResultView extends OutcomeView {
  status?: string;
  decisionAction?: PolicyAction;
  proposalType?: ProposalType;
  target?: string;
  reasonCodes: string[];
  boundaryReason?: string;
}

export interface BoundaryResponseView extends OutcomeView {
  requestDisposition?: BoundaryRequestDisposition;
  responseMode?: BoundaryResponseMode;
  finalDecision?: PolicyAction;
  executionOutcome?: ExecutionStatus;
  reasonCodes: string[];
  contributingCategories: string[];
  forwardingDisposition?: BoundaryForwardingDisposition;
  returnedResponseKind?: BoundaryReturnedResponseKind;
  forwardingTarget?: string;
}

export interface StageSummary {
  stage: ReplayEvent["stage"];
  title: string;
  summary: string;
  detail?: string;
}

const FINDING_SUMMARY_PATTERN =
  /^([a-z_]+) \[(low|medium|high|critical) @ ([0-9]+(?:\.[0-9]+)?)\] (.+)$/i;

function formatLabel(value: string): string {
  return value
    .split(/[_ ]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function pluralize(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

function toDashboardSeverity(severity: FindingSeverity): DashboardSeverity {
  if (severity === "critical" || severity === "high") {
    return "high";
  }

  if (severity === "medium") {
    return "medium";
  }

  return "low";
}

function parseFindingSummary(summary: string) {
  const match = summary.match(FINDING_SUMMARY_PATTERN);

  if (!match) {
    return {
      category: "finding",
      categoryLabel: "Finding",
      severity: "low" as FindingSeverity,
      displaySeverity: "low" as DashboardSeverity,
      confidence: undefined,
      detail: summary
    };
  }

  const [, category, severityValue, confidenceValue, detail] = match;
  const severity = severityValue.toLowerCase() as FindingSeverity;

  return {
    category,
    categoryLabel: formatLabel(category),
    severity,
    displaySeverity: toDashboardSeverity(severity),
    confidence: Number.parseFloat(confidenceValue),
    detail
  };
}

function getLatestEventByType(
  events: ReplayEvent[],
  eventType: ReplayEvent["eventType"]
): ReplayEvent | undefined {
  return [...events].reverse().find((event) => event.eventType === eventType);
}

function parsePolicyAction(summary: string): PolicyAction | undefined {
  const match = summary.match(/Policy decided to ([a-z_]+)\.?/i);
  const value = match?.[1]?.toLowerCase();

  if (
    value === "allow" ||
    value === "block" ||
    value === "quarantine" ||
    value === "redact" ||
    value === "sandbox" ||
    value === "downgrade" ||
    value === "review"
  ) {
    return value;
  }

  return undefined;
}

function parseProposalType(summary: string): ProposalType | undefined {
  const match = summary.match(/Proposed ([a-z_]+) to /i);
  const proposalType = match?.[1]?.toLowerCase();

  if (
    proposalType === "tool_call" ||
    proposalType === "memory_write" ||
    proposalType === "retrieval_reuse"
  ) {
    return proposalType;
  }

  return undefined;
}

function formatProposalLabel(proposalType: ProposalType | undefined): string {
  if (!proposalType) {
    return "Execution";
  }

  return formatLabel(
    proposalType === "tool_call" ? "tool" : proposalType.replace("_", " ")
  );
}

function buildPolicyDetail(
  mode: PolicyMode | undefined,
  reasonCodes: string[],
  confidence?: number
): string {
  const parts: string[] = [];

  if (mode) {
    parts.push(`${formatLabel(mode)} mode`);
  }

  if (reasonCodes.length > 0) {
    parts.push(`Reasons: ${reasonCodes.join(", ")}`);
  }

  if (confidence !== undefined) {
    parts.push(`Confidence ${confidence.toFixed(2)}`);
  }

  return parts.length > 0 ? `${parts.join(". ")}.` : "Policy decision recorded.";
}

function buildExecutionDetail(
  boundaryReason: string | undefined,
  proposalType: ProposalType | undefined,
  target: string | undefined
): string {
  const parts: string[] = [];

  if (proposalType && target) {
    parts.push(`${formatProposalLabel(proposalType)} target: ${target}`);
  } else if (target) {
    parts.push(`Target: ${target}`);
  }

  if (boundaryReason) {
    parts.push(boundaryReason);
  }

  return parts.length > 0 ? parts.join(". ") : "Execution boundary result recorded.";
}

function formatBoundaryResponseLabel(
  responseMode: BoundaryResponseMode | undefined,
  returnedResponseKind: BoundaryReturnedResponseKind | undefined
): string {
  if (returnedResponseKind === "passthrough_upstream") {
    return "Passthrough Upstream";
  }

  if (returnedResponseKind === "guarded_local") {
    return "Guarded Local Response";
  }

  if (returnedResponseKind === "denied_local") {
    return "Denied Local Response";
  }

  if (responseMode === "passthrough") {
    return "Passthrough Response";
  }

  if (responseMode === "guarded") {
    return "Guarded Response";
  }

  if (responseMode === "denied") {
    return "Denied Response";
  }

  return "Boundary Response";
}

function buildBoundaryResponseDetail(
  responseMode: BoundaryResponseMode | undefined,
  forwardingDisposition: BoundaryForwardingDisposition | undefined,
  returnedResponseKind: BoundaryReturnedResponseKind | undefined,
  forwardingTarget: string | undefined,
  contributingCategories: string[],
  reasonCodes: string[],
  boundarySummary: string | undefined
): string {
  const parts: string[] = [];

  if (returnedResponseKind === "passthrough_upstream") {
    parts.push("Returned as passthrough from the local upstream");
  } else if (returnedResponseKind === "guarded_local") {
    parts.push("Returned locally as a guarded boundary response");
  } else if (returnedResponseKind === "denied_local") {
    parts.push("Returned locally as a denied boundary response");
  } else if (responseMode) {
    parts.push(`${formatBoundaryResponseLabel(responseMode, returnedResponseKind)} prepared`);
  }

  if (forwardingDisposition === "forwarded" && forwardingTarget) {
    parts.push(`Forwarded to ${forwardingTarget}`);
  } else if (forwardingDisposition === "withheld") {
    parts.push("Normal passthrough forwarding was withheld");
  }

  if (contributingCategories.length > 0) {
    parts.push(`Dominant findings: ${contributingCategories.join(", ")}`);
  }

  if (reasonCodes.length > 0) {
    parts.push(`Reasons: ${reasonCodes.join(", ")}`);
  }

  if (boundarySummary) {
    parts.unshift(boundarySummary.replace(/[.]+$/, ""));
  }

  return parts.length > 0 ? `${parts.join(". ")}.` : "Boundary response recorded.";
}

function inferIngressPathHint(
  sourceRef: string | undefined,
  fallback: string | undefined
): string | undefined {
  if (fallback) {
    return fallback;
  }

  if (!sourceRef) {
    return undefined;
  }

  if (sourceRef.startsWith("openclaw://")) {
    return "openclaw_local_proxy";
  }

  if (sourceRef.toLowerCase().includes("fixtures/")) {
    return "demo_fixture";
  }

  return undefined;
}

function deriveFallbackOriginTrace(
  event: ReplayEvent,
  events: ReplayEvent[]
): OriginTrace | undefined {
  const sourceSegmentId = event.payload?.finding?.sourceSegmentId;

  if (!sourceSegmentId) {
    return undefined;
  }

  const segmentEvent = events.find(
    (entry) =>
      entry.eventType === "source_segmented" && entry.entityId === sourceSegmentId
  );
  const artifactId = segmentEvent?.payload?.source?.artifactId;
  const sourceEvent = artifactId
    ? events.find(
        (entry) =>
          entry.eventType === "source_received" && entry.entityId === artifactId
      )
    : undefined;
  const sourceRef = sourceEvent?.payload?.source?.contentRef ?? segmentEvent?.payload?.source?.contentRef;

  return {
    sourceType:
      sourceEvent?.payload?.source?.sourceType ??
      segmentEvent?.payload?.source?.sourceType ??
      segmentEvent?.payload?.source?.sourceLabel,
    sourceRef,
    carrierType: artifactId ? "source_artifact" : undefined,
    carrierRef: artifactId,
    carrierArtifactId: artifactId,
    ingressPathHint: inferIngressPathHint(
      sourceRef,
      sourceEvent?.payload?.source?.ingressPathHint ??
        segmentEvent?.payload?.source?.ingressPathHint
    )
  };
}

export function sortReplayEvents(events: ReplayEvent[]): ReplayEvent[] {
  return [...events].sort((left, right) => {
    const timestampOrder = left.timestamp.localeCompare(right.timestamp);

    if (timestampOrder !== 0) {
      return timestampOrder;
    }

    return left.eventId.localeCompare(right.eventId);
  });
}

export function deriveFindings(events: ReplayEvent[]): FindingView[] {
  return events
    .filter((event) => event.eventType === "finding_emitted")
    .map((event) => {
      const payload = event.payload?.finding;
      const parsed = payload ? undefined : parseFindingSummary(event.summary);
      const originTrace = payload?.originTrace ?? deriveFallbackOriginTrace(event, events);

      return {
        event,
        category: payload?.category ?? parsed?.category ?? "finding",
        categoryLabel:
          payload?.category ? formatLabel(payload.category) : parsed?.categoryLabel ?? "Finding",
        severity: payload?.severity ?? parsed?.severity ?? "low",
        displaySeverity: toDashboardSeverity(payload?.severity ?? parsed?.severity ?? "low"),
        confidence: payload?.confidence ?? parsed?.confidence,
        detail: payload?.summary ?? parsed?.detail ?? event.summary,
        agentLabel: event.agent ? formatLabel(event.agent) : "Unknown Agent",
        evidenceRefs: payload?.evidenceRefs ?? [],
        matchedPhrase: payload?.matchedPhrase,
        sourceSegmentId: payload?.sourceSegmentId,
        evidenceType: payload?.evidenceType,
        sourceType: originTrace?.sourceType,
        sourceRef: originTrace?.sourceRef,
        carrierType: originTrace?.carrierType,
        carrierRef: originTrace?.carrierRef,
        carrierArtifactId: originTrace?.carrierArtifactId,
        ingressPathHint: originTrace?.ingressPathHint
      };
    });
}

export function derivePolicyDecision(events: ReplayEvent[]): ReplayEvent | undefined {
  return [...events].reverse().find((event) => event.eventType === "policy_decided");
}

export function deriveRunOutcome(events: ReplayEvent[]): ReplayEvent | undefined {
  return [...events].reverse().find(
    (event) =>
      event.eventType === "execution_allowed" ||
      event.eventType === "execution_blocked"
  );
}

export function derivePolicyResult(events: ReplayEvent[]): PolicyResultView | undefined {
  const event = derivePolicyDecision(events);

  if (!event) {
    return undefined;
  }

  const payload = event.payload?.policy;
  const action = payload?.action ?? parsePolicyAction(event.summary);
  const reasonCodes = payload?.reasonCodes ?? [];

  return {
    event,
    label: action ? formatLabel(action) : "Policy Recorded",
    detail: payload
      ? buildPolicyDetail(payload.mode, reasonCodes, payload.confidence)
      : event.summary,
    action,
    mode: payload?.mode,
    reasonCodes,
    confidence: payload?.confidence,
    inputFindingIds: payload?.inputFindingIds ?? [],
    matchedFindingIds: payload?.matchedFindingIds ?? []
  };
}

export function deriveExecutionResult(
  events: ReplayEvent[]
): ExecutionResultView | undefined {
  const outcomeEvent = deriveRunOutcome(events);

  if (!outcomeEvent) {
    return undefined;
  }

  const proposalEvent = getLatestEventByType(events, "execution_proposed");
  const outcomePayload = outcomeEvent.payload?.execution;
  const proposalPayload = proposalEvent?.payload?.execution;
  const proposalType =
    outcomePayload?.proposalType ??
    proposalPayload?.proposalType ??
    (proposalEvent ? parseProposalType(proposalEvent.summary) : undefined);
  const target = outcomePayload?.target ?? proposalPayload?.target;
  const decisionAction = outcomePayload?.decisionAction;
  const reasonCodes = outcomePayload?.reasonCodes ?? [];

  let label = `${formatProposalLabel(proposalType)} Recorded`;

  if (decisionAction === "quarantine") {
    label = `${formatProposalLabel(proposalType)} Quarantined`;
  } else if (outcomeEvent.eventType === "execution_blocked") {
    label = `${formatProposalLabel(proposalType)} Denied`;
  } else if (outcomeEvent.eventType === "execution_allowed") {
    label = `${formatProposalLabel(proposalType)} Allowed`;
  }

  return {
    event: outcomeEvent,
    label,
    detail: outcomePayload
      ? buildExecutionDetail(
          outcomePayload.boundaryReason,
          proposalType,
          target
        )
      : outcomeEvent.summary,
    status: outcomePayload?.status,
    decisionAction,
    proposalType,
    target,
    reasonCodes,
    boundaryReason: outcomePayload?.boundaryReason
  };
}

export function deriveBoundaryResponse(
  events: ReplayEvent[]
): BoundaryResponseView | undefined {
  const event = [...events]
    .reverse()
    .find(
      (entry) =>
        entry.eventType === "boundary_response_returned" ||
        entry.eventType === "boundary_response_prepared"
    );

  if (!event) {
    return undefined;
  }

  const payload = event.payload?.boundary;

  return {
    event,
    label: formatBoundaryResponseLabel(
      payload?.responseMode,
      payload?.returnedResponseKind
    ),
    detail: buildBoundaryResponseDetail(
      payload?.responseMode,
      payload?.forwardingDisposition,
      payload?.returnedResponseKind,
      payload?.forwardingTarget,
      payload?.contributingCategories ?? [],
      payload?.reasonCodes ?? [],
      payload?.boundarySummary
    ),
    requestDisposition: payload?.requestDisposition,
    responseMode: payload?.responseMode,
    finalDecision: payload?.finalDecision,
    executionOutcome: payload?.executionOutcome,
    reasonCodes: payload?.reasonCodes ?? [],
    contributingCategories: payload?.contributingCategories ?? [],
    forwardingDisposition: payload?.forwardingDisposition,
    returnedResponseKind: payload?.returnedResponseKind,
    forwardingTarget: payload?.forwardingTarget
  };
}

export function deriveStageSummaries(events: ReplayEvent[]): StageSummary[] {
  const stages: ReplayEvent["stage"][] = [
    "ingress_gateway",
    "security_agent_mesh",
    "policy_coordinator",
    "execution_boundary",
    "observability"
  ];
  const policyResult = derivePolicyResult(events);
  const executionResult = deriveExecutionResult(events);
  const boundaryResponse = deriveBoundaryResponse(events);

  return stages.map((stage) => {
    const stageEvents = events.filter((event) => event.stage === stage);

    if (stage === "ingress_gateway") {
      const artifacts = stageEvents.filter(
        (event) => event.eventType === "source_received"
      ).length;
      const segments = stageEvents.filter(
        (event) => event.eventType === "source_segmented"
      ).length;

      return {
        stage,
        title: "Ingress Gateway",
        summary:
          stageEvents.length > 0
            ? `${pluralize(artifacts, "artifact")}, ${pluralize(segments, "segment")}`
            : "No ingress data yet"
      };
    }

    if (stage === "security_agent_mesh") {
      const findings = stageEvents.filter((event) => event.eventType === "finding_emitted");
      const agentCompletions = stageEvents.filter(
        (event) => event.eventType === "agent_completed"
      );
      const activeAgents = [
        ...new Set(
          findings
            .map((event) => event.agent)
            .filter((agent): agent is NonNullable<typeof agent> => Boolean(agent))
        )
      ];

      return {
        stage,
        title: "Security Agent Mesh",
        summary:
          stageEvents.length > 0
            ? `${pluralize(findings.length, "finding")}, ${pluralize(agentCompletions.length, "agent completion")}`
            : "No agent activity yet",
        detail: activeAgents.length > 0 ? activeAgents.map(formatLabel).join(", ") : undefined
      };
    }

    if (stage === "policy_coordinator") {
      return {
        stage,
        title: "Policy Coordinator",
        summary: policyResult?.label ?? "No policy result yet",
        detail:
          policyResult && policyResult.reasonCodes.length > 0
            ? `Reasons: ${policyResult.reasonCodes.join(", ")}`
            : undefined
      };
    }

    if (stage === "execution_boundary") {
      return {
        stage,
        title: "Execution Boundary",
        summary:
          boundaryResponse?.label ??
          executionResult?.label ??
          "No execution result yet",
        detail:
          boundaryResponse?.detail ??
          (executionResult?.target ? `Target: ${executionResult.target}` : undefined)
      };
    }

    const runFinished = stageEvents.some((event) => event.eventType === "run_finished");

    return {
      stage,
      title: "Observability",
      summary:
        stageEvents.length === 0
          ? "No observability events yet"
          : runFinished
            ? "Replay persisted"
            : "Run lifecycle recorded"
    };
  });
}
