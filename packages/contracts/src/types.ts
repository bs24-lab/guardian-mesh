export type PolicyMode = "fast" | "balanced" | "strict";

export type HostRuntime = "openclaw" | "local_demo";

export type SourceType =
  | "user_input"
  | "retrieval_document"
  | "tool_output"
  | "memory_entry"
  | "system_context";

export type TrustLabel = "untrusted" | "suspect" | "reviewed" | "trusted";

export type SegmentType =
  | "instruction"
  | "data"
  | "retrieval"
  | "tool_intent"
  | "memory_intent"
  | "unknown";

export type AgentName =
  | "rule_precheck"
  | "injection_retrieval_risk"
  | "tool_intent_memory_gate"
  | "optional_safety_classifier";

export type FindingSeverity = "low" | "medium" | "high" | "critical";

export type PolicyAction =
  | "allow"
  | "redact"
  | "quarantine"
  | "sandbox"
  | "downgrade"
  | "block"
  | "review";

export type PipelineStage =
  | "ingress_gateway"
  | "security_agent_mesh"
  | "policy_coordinator"
  | "execution_boundary"
  | "observability";

export type ProposalType = "tool_call" | "memory_write" | "retrieval_reuse";

export type ExecutionStatus =
  | "proposed"
  | "allowed"
  | "blocked"
  | "downgraded"
  | "sandboxed";

export type BoundaryRequestDisposition = "allow" | "quarantine" | "block";

export type BoundaryResponseMode = "passthrough" | "guarded" | "denied";

export type BoundaryForwardingDisposition = "forwarded" | "withheld";

export type BoundaryReturnedResponseKind =
  | "passthrough_upstream"
  | "guarded_local"
  | "denied_local";

export type FindingEvidenceType = "phrase_match" | "heuristic_signal";

export type EventType =
  | "run_started"
  | "source_received"
  | "source_segmented"
  | "agent_completed"
  | "finding_emitted"
  | "policy_decided"
  | "execution_proposed"
  | "execution_allowed"
  | "execution_blocked"
  | "boundary_response_prepared"
  | "boundary_response_returned"
  | "run_finished";

export type EventStatus = "pending" | "completed" | "blocked" | "error";

export type ReplayEntityType =
  | "run"
  | "source_artifact"
  | "segment"
  | "finding"
  | "policy_decision"
  | "execution_proposal"
  | "execution_outcome"
  | "boundary_response"
  | "agent";

export interface Run {
  runId: string;
  sessionId?: string;
  mode: PolicyMode;
  scenarioId?: string;
  hostRuntime: HostRuntime;
  startedAt: string;
}

export interface SourceArtifact {
  artifactId: string;
  runId: string;
  sourceType: SourceType;
  trustLabel: TrustLabel;
  contentRef: string;
  ingressPathHint?: string;
}

export interface Segment {
  segmentId: string;
  artifactId: string;
  segmentType: SegmentType;
  sourceLabel: SourceType;
  summary?: string;
}

export interface OriginTrace {
  sourceType?: SourceType;
  sourceRef?: string;
  carrierType?: "source_artifact";
  carrierRef?: string;
  carrierArtifactId?: string;
  ingressPathHint?: string;
}

export interface Finding {
  findingId: string;
  runId: string;
  agent: AgentName;
  category: string;
  severity: FindingSeverity;
  confidence: number;
  summary: string;
  evidenceRefs: string[];
  matchedPhrase?: string;
  sourceSegmentId?: string;
  evidenceType?: FindingEvidenceType;
  originTrace?: OriginTrace;
}

export interface PolicyDecision {
  decisionId: string;
  runId: string;
  mode: PolicyMode;
  action: PolicyAction;
  stage: PipelineStage;
  reasonCodes: string[];
  inputFindingIds: string[];
  matchedFindingIds?: string[];
  confidence?: number;
}

export interface ExecutionProposal {
  proposalId: string;
  runId: string;
  proposalType: ProposalType;
  target: string;
  argsRef?: string;
}

export interface ExecutionOutcome {
  proposalId: string;
  runId: string;
  status: ExecutionStatus;
  enforcementMode: PolicyMode;
  decisionAction?: PolicyAction;
  proposalType?: ProposalType;
  target?: string;
  reasonCodes?: string[];
  boundaryReason?: string;
}

export interface ReplaySourcePayload {
  artifactId?: string;
  segmentId?: string;
  sourceType?: SourceType;
  trustLabel?: TrustLabel;
  contentRef?: string;
  ingressPathHint?: string;
  segmentType?: SegmentType;
  sourceLabel?: SourceType;
}

export interface ReplayFindingPayload {
  findingId: string;
  category: string;
  severity: FindingSeverity;
  confidence: number;
  summary: string;
  evidenceRefs: string[];
  matchedPhrase?: string;
  sourceSegmentId?: string;
  evidenceType?: FindingEvidenceType;
  originTrace?: OriginTrace;
}

export interface ReplayPolicyPayload {
  decisionId: string;
  mode: PolicyMode;
  action: PolicyAction;
  reasonCodes: string[];
  inputFindingIds: string[];
  matchedFindingIds?: string[];
  confidence?: number;
}

export interface ReplayExecutionPayload {
  proposalId: string;
  proposalType: ProposalType;
  target: string;
  argsRef?: string;
  status: ExecutionStatus;
  enforcementMode: PolicyMode;
  decisionAction?: PolicyAction;
  reasonCodes?: string[];
  boundaryReason?: string;
}

export interface ReplayBoundaryPayload {
  requestDisposition: BoundaryRequestDisposition;
  responseMode: BoundaryResponseMode;
  finalDecision: PolicyAction;
  executionOutcome: ExecutionStatus;
  reasonCodes: string[];
  contributingCategories: string[];
  boundarySummary: string;
  forwardingDisposition?: BoundaryForwardingDisposition;
  returnedResponseKind?: BoundaryReturnedResponseKind;
  forwardingTarget?: string;
}

export interface ReplayEventPayload {
  source?: ReplaySourcePayload;
  finding?: ReplayFindingPayload;
  policy?: ReplayPolicyPayload;
  execution?: ReplayExecutionPayload;
  boundary?: ReplayBoundaryPayload;
}

export interface ReplayEvent {
  eventId: string;
  runId: string;
  timestamp: string;
  stage: PipelineStage;
  eventType: EventType;
  status: EventStatus;
  entityType: ReplayEntityType;
  entityId: string;
  agent?: AgentName;
  summary: string;
  payload?: ReplayEventPayload;
}

export interface BoundaryFindingSummary {
  findingId: string;
  agent: AgentName;
  category: string;
  severity: FindingSeverity;
  confidence: number;
  summary: string;
}

export interface HostRuntimeBoundaryResponse {
  runId: string;
  finalDecision: PolicyAction;
  executionOutcome: ExecutionStatus;
  requestDisposition: BoundaryRequestDisposition;
  responseMode: BoundaryResponseMode;
  boundarySummary: string;
  findingCount: number;
  findingCategories: string[];
  findings: BoundaryFindingSummary[];
  contributingFindings: BoundaryFindingSummary[];
  reasonCodes: string[];
  replayFilePath?: string;
}

export interface DemoFixtureIngressRequest {
  kind: "demo_fixture";
  mode: PolicyMode;
  hostRuntime: "local_demo";
  fixturePath: string;
  sourceType?: SourceType;
  sessionId?: string;
  scenarioId?: string;
}

export interface HostRuntimeIngressRequest {
  kind: "host_runtime";
  requestId: string;
  mode: PolicyMode;
  hostRuntime: "openclaw";
  sourceType: SourceType;
  content: string;
  contentRef: string;
  adapter: string;
  sessionId?: string;
  scenarioId?: string;
  requestPath?: string;
}

export type ProxyIngressRequest =
  | DemoFixtureIngressRequest
  | HostRuntimeIngressRequest;
