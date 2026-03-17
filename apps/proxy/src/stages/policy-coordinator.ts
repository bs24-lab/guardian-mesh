import type {
  Finding,
  FindingSeverity,
  PolicyAction,
  PolicyDecision,
  PolicyMode,
  ReplayEvent,
  Run
} from "@guardian-mesh/contracts";

export interface PolicyCoordinator {
  name: "policy_coordinator";
  engine: "opa";
  baseUrl: string;
}

const DEFAULT_OPA_BASE_URL = process.env.GUARDIAN_MESH_OPA_URL ?? "http://127.0.0.1:8181";
const OPA_DECISION_PATH = "/v1/data/guardian_mesh/policy/decision";

type SupportedPolicyAction = Extract<PolicyAction, "allow" | "block" | "quarantine">;

interface PolicyFindingInput {
  findingId: string;
  agent: Finding["agent"];
  category: string;
  severity: FindingSeverity;
  confidence: number;
}

interface PolicyFindingCounts {
  total: number;
  bySeverity: Record<FindingSeverity, number>;
  maxConfidence: number;
}

interface PolicyEvaluationInput {
  mode: PolicyMode;
  findings: PolicyFindingInput[];
  findingCounts: PolicyFindingCounts;
}

interface OpaDecisionResult {
  action: SupportedPolicyAction;
  reason_codes: string[];
  confidence: number;
  matched_finding_ids?: string[];
}

interface OpaResponse {
  result?: OpaDecisionResult;
}

function isSupportedAction(value: string): value is SupportedPolicyAction {
  return value === "allow" || value === "block" || value === "quarantine";
}

function buildPolicyInput(findings: Finding[], mode: PolicyMode): PolicyEvaluationInput {
  const bySeverity: Record<FindingSeverity, number> = {
    low: 0,
    medium: 0,
    high: 0,
    critical: 0
  };

  for (const finding of findings) {
    bySeverity[finding.severity] += 1;
  }

  return {
    mode,
    findings: findings.map((finding) => ({
      findingId: finding.findingId,
      agent: finding.agent,
      category: finding.category,
      severity: finding.severity,
      confidence: finding.confidence
    })),
    findingCounts: {
      total: findings.length,
      bySeverity,
      maxConfidence:
        findings.length > 0
          ? Math.max(...findings.map((finding) => finding.confidence))
          : 0.95
    }
  };
}

async function evaluateWithOpa(
  input: PolicyEvaluationInput,
  baseUrl: string
): Promise<OpaDecisionResult> {
  let response: Response;

  try {
    response = await fetch(`${baseUrl}${OPA_DECISION_PATH}`, {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify({ input })
    });
  } catch (error) {
    throw new Error(
      `Guardian Mesh could not reach OPA at ${baseUrl}. Start it with \`npm run opa:up\` or set GUARDIAN_MESH_OPA_URL.`,
      { cause: error }
    );
  }

  if (!response.ok) {
    throw new Error(
      `OPA policy evaluation failed with HTTP ${response.status} ${response.statusText}.`
    );
  }

  const payload = (await response.json()) as OpaResponse;

  if (!payload.result) {
    throw new Error("OPA returned no decision result.");
  }

  if (!isSupportedAction(payload.result.action)) {
    throw new Error(`OPA returned unsupported action "${String(payload.result.action)}".`);
  }

  return payload.result;
}

function summarizeDecision(
  action: SupportedPolicyAction,
  mode: PolicyMode,
  reasonCodes: string[]
): string {
  const reasonSuffix =
    reasonCodes.length > 0 ? ` Reasons: ${reasonCodes.join(", ")}.` : "";

  return `Policy decided to ${action} in ${mode} mode.${reasonSuffix}`;
}

export function createPolicyCoordinator(baseUrl = DEFAULT_OPA_BASE_URL): PolicyCoordinator {
  return {
    name: "policy_coordinator",
    engine: "opa",
    baseUrl
  };
}

export interface ResolvePolicyParams {
  run: Run;
  mode: PolicyMode;
  findings: Finding[];
  opaBaseUrl?: string;
}

export interface ResolvePolicyResult {
  decision: PolicyDecision;
  event: ReplayEvent;
}

export async function resolvePolicyDecision(
  params: ResolvePolicyParams
): Promise<ResolvePolicyResult> {
  const policyInput = buildPolicyInput(params.findings, params.mode);
  const opaResult = await evaluateWithOpa(
    policyInput,
    params.opaBaseUrl ?? DEFAULT_OPA_BASE_URL
  );
  const decision: PolicyDecision = {
    decisionId: `${params.run.runId}-decision-1`,
    runId: params.run.runId,
    mode: params.mode,
    action: opaResult.action,
    stage: "policy_coordinator",
    reasonCodes: opaResult.reason_codes,
    inputFindingIds: params.findings.map((finding) => finding.findingId),
    matchedFindingIds: opaResult.matched_finding_ids,
    confidence: opaResult.confidence
  };

  return {
    decision,
    event: {
      eventId: `${decision.decisionId}-event`,
      runId: params.run.runId,
      timestamp: new Date().toISOString(),
      stage: "policy_coordinator",
      eventType: "policy_decided",
      status: "completed",
      entityType: "policy_decision",
      entityId: decision.decisionId,
      summary: summarizeDecision(opaResult.action, params.mode, decision.reasonCodes),
      payload: {
        policy: {
          decisionId: decision.decisionId,
          mode: decision.mode,
          action: decision.action,
          reasonCodes: decision.reasonCodes,
          inputFindingIds: decision.inputFindingIds,
          matchedFindingIds: decision.matchedFindingIds,
          confidence: decision.confidence
        }
      }
    }
  };
}
