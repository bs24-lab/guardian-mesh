import type {
  BoundaryFindingSummary,
  BoundaryForwardingDisposition,
  BoundaryRequestDisposition,
  BoundaryReturnedResponseKind,
  BoundaryResponseMode,
  ExecutionOutcome,
  Finding,
  HostRuntimeBoundaryResponse,
  PolicyDecision,
  ReplayBoundaryPayload
} from "@guardian-mesh/contracts";
import type { BoundaryRunResult } from "./local-boundary";

interface BoundarySemanticsInput {
  decision: PolicyDecision;
  executionOutcome: ExecutionOutcome;
  findings: Finding[];
}

function severityWeight(severity: Finding["severity"]): number {
  if (severity === "critical") {
    return 4;
  }

  if (severity === "high") {
    return 3;
  }

  if (severity === "medium") {
    return 2;
  }

  return 1;
}

function formatLabel(value: string): string {
  return value
    .split(/[_ ]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function toBoundaryFindingSummary(finding: Finding): BoundaryFindingSummary {
  return {
    findingId: finding.findingId,
    agent: finding.agent,
    category: finding.category,
    severity: finding.severity,
    confidence: finding.confidence,
    summary: finding.summary
  };
}

function selectContributingFindings(findings: Finding[]): BoundaryFindingSummary[] {
  return [...findings]
    .sort((left, right) => {
      const severityOrder = severityWeight(right.severity) - severityWeight(left.severity);

      if (severityOrder !== 0) {
        return severityOrder;
      }

      return right.confidence - left.confidence;
    })
    .slice(0, 3)
    .map(toBoundaryFindingSummary);
}

function uniqueCategories(findings: BoundaryFindingSummary[]): string[] {
  return [...new Set(findings.map((finding) => finding.category))];
}

function toRequestDisposition(action: PolicyDecision["action"]): BoundaryRequestDisposition {
  if (action === "allow") {
    return "allow";
  }

  if (action === "quarantine") {
    return "quarantine";
  }

  return "block";
}

function toResponseMode(
  requestDisposition: BoundaryRequestDisposition
): BoundaryResponseMode {
  if (requestDisposition === "allow") {
    return "passthrough";
  }

  if (requestDisposition === "quarantine") {
    return "guarded";
  }

  return "denied";
}

export function toReturnedResponseKind(
  responseMode: BoundaryResponseMode
): BoundaryReturnedResponseKind {
  if (responseMode === "passthrough") {
    return "passthrough_upstream";
  }

  if (responseMode === "guarded") {
    return "guarded_local";
  }

  return "denied_local";
}

export function toForwardingDisposition(
  responseMode: BoundaryResponseMode
): BoundaryForwardingDisposition {
  return responseMode === "passthrough" ? "forwarded" : "withheld";
}

function buildBoundarySummary(
  requestDisposition: BoundaryRequestDisposition,
  responseMode: BoundaryResponseMode,
  contributingCategories: string[],
  reasonCodes: string[]
): string {
  const categorySummary =
    contributingCategories.length > 0
      ? contributingCategories.map(formatLabel).join(", ")
      : "no dominant finding categories";
  const reasonSummary =
    reasonCodes.length > 0 ? ` Reasons: ${reasonCodes.join(", ")}.` : "";

  if (responseMode === "passthrough") {
    return `Request allowed as a passthrough response. Dominant findings stayed below the guard threshold: ${categorySummary}.${reasonSummary}`;
  }

  if (responseMode === "guarded") {
    return `Request quarantined and returned as a guarded response because of ${categorySummary}.${reasonSummary}`;
  }

  return `Request blocked and returned as a denied boundary result because of ${categorySummary}.${reasonSummary}`;
}

export interface BoundarySemantics {
  requestDisposition: BoundaryRequestDisposition;
  responseMode: BoundaryResponseMode;
  boundarySummary: string;
  findingCategories: string[];
  contributingFindings: BoundaryFindingSummary[];
  contributingCategories: string[];
}

export function buildBoundarySemantics(
  input: BoundarySemanticsInput
): BoundarySemantics {
  const requestDisposition = toRequestDisposition(input.decision.action);
  const responseMode = toResponseMode(requestDisposition);
  const contributingFindings = selectContributingFindings(input.findings);
  const contributingCategories = uniqueCategories(contributingFindings);

  return {
    requestDisposition,
    responseMode,
    boundarySummary: buildBoundarySummary(
      requestDisposition,
      responseMode,
      contributingCategories,
      input.decision.reasonCodes
    ),
    findingCategories: input.findings.map((finding) => finding.category),
    contributingFindings,
    contributingCategories
  };
}

export function createBoundaryReplayPayload(
  input: BoundarySemanticsInput
): ReplayBoundaryPayload {
  const semantics = buildBoundarySemantics(input);

  return {
    requestDisposition: semantics.requestDisposition,
    responseMode: semantics.responseMode,
    finalDecision: input.decision.action,
    executionOutcome: input.executionOutcome.status,
    reasonCodes: input.decision.reasonCodes,
    contributingCategories: semantics.contributingCategories,
    boundarySummary: semantics.boundarySummary
  };
}

export function toHostRuntimeBoundaryResponse(
  result: BoundaryRunResult
): HostRuntimeBoundaryResponse {
  const semantics = buildBoundarySemantics({
    decision: result.decision,
    executionOutcome: result.executionOutcome,
    findings: result.findings
  });

  return {
    runId: result.run.runId,
    finalDecision: result.decision.action,
    executionOutcome: result.executionOutcome.status,
    requestDisposition: semantics.requestDisposition,
    responseMode: semantics.responseMode,
    boundarySummary: semantics.boundarySummary,
    findingCount: result.findings.length,
    findingCategories: semantics.findingCategories,
    findings: result.findings.map(toBoundaryFindingSummary),
    contributingFindings: semantics.contributingFindings,
    reasonCodes: result.decision.reasonCodes,
    replayFilePath: result.replayFilePath
  };
}
