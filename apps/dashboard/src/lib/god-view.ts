import type { Edge, Node } from "reactflow";
import { MarkerType } from "reactflow";
import type { ReplayEvent } from "@guardian-mesh/contracts";
import {
  deriveBoundaryResponse,
  deriveExecutionResult,
  deriveFindings,
  derivePolicyDecision,
  derivePolicyResult,
  deriveRunOutcome,
  deriveStageSummaries,
  type BoundaryResponseView,
  type ExecutionResultView,
  type FindingView,
  type PolicyResultView
} from "./replay";

export type GodViewStatus = "allow" | "quarantine" | "block" | "neutral";
export type GodViewNodeKind =
  | "stage"
  | "artifact"
  | "segment"
  | "mesh"
  | "finding"
  | "policy"
  | "execution"
  | "replay";
export type GodViewNodeEmphasis = "stage" | "primary" | "supporting";
export type GodViewPlaybackState = "future" | "completed" | "active";
export type GodViewNodeImportance = "default" | "key" | "critical";
export type GodViewNodeFocusState = "default" | "muted";
export type GodViewSceneActivityState = "idle" | "active" | "completed";
export type GodViewSceneSemanticTag =
  | "decisive"
  | "withheld"
  | "isolated"
  | "denied"
  | "continuation"
  | "audit";
export type GodViewPathState =
  | "neutral"
  | "continuation"
  | "isolated"
  | "denied"
  | "audit";
export type GodViewEdgeRole =
  | "ingress"
  | "review"
  | "agent_reaction"
  | "signal"
  | "decision"
  | "continuation"
  | "isolation"
  | "denial"
  | "audit";
export type GodViewEdgeTone =
  | "neutral"
  | "allow"
  | "quarantine"
  | "block"
  | "key"
  | "critical";

export interface GodViewMetadataItem {
  label: string;
  value: string;
}

export type GodViewNodeChipTone =
  | "neutral"
  | "runtime"
  | "agent"
  | "key"
  | "critical";

export interface GodViewNodeChip {
  label: string;
  tone: GodViewNodeChipTone;
}

export interface GodViewDetailSection {
  title: string;
  items: GodViewMetadataItem[];
}

export interface GodViewEdgeData {
  emphasis: "main" | "supporting";
  role: GodViewEdgeRole;
  tone: GodViewEdgeTone;
  agentLabel?: string;
  sceneActivityState?: GodViewSceneActivityState;
  sceneTags?: GodViewSceneSemanticTag[];
}

export interface GodViewPlaybackBinding {
  nodeIds: string[];
  edgeIds: string[];
}

export interface GodViewPlaybackFrame {
  currentEvent?: ReplayEvent;
  currentEventIndex: number;
  activeNodeIds: string[];
  activeEdgeIds: string[];
  completedNodeIds: string[];
  completedEdgeIds: string[];
  progress: number;
}

export interface GodViewNodeData {
  title: string;
  summary: string;
  detail?: string;
  kind: GodViewNodeKind;
  status: GodViewStatus;
  emphasis: GodViewNodeEmphasis;
  severity?: "high" | "medium" | "low";
  relatedEvents: ReplayEvent[];
  entityRef?: string;
  metadata?: GodViewMetadataItem[];
  detailSections?: GodViewDetailSection[];
  chips?: GodViewNodeChip[];
  agentLabel?: string;
  agentLabels?: string[];
  pathState?: GodViewPathState;
  playbackState?: GodViewPlaybackState;
  playbackCue?: string;
  playbackCueTone?: GodViewNodeChipTone;
  importance?: GodViewNodeImportance;
  focusState?: GodViewNodeFocusState;
  turningPoint?: boolean;
  sceneActivityState?: GodViewSceneActivityState;
  sceneTags?: GodViewSceneSemanticTag[];
}

export interface GodViewGraph {
  nodes: Node<GodViewNodeData>[];
  edges: Edge<GodViewEdgeData>[];
  eventBindings: Record<string, GodViewPlaybackBinding>;
  defaultSelectedNodeId?: string;
}

export interface SelectedGodViewNode {
  id: string;
  data: GodViewNodeData;
}

const STAGE_COLUMNS: Record<ReplayEvent["stage"], number> = {
  ingress_gateway: 0,
  security_agent_mesh: 360,
  policy_coordinator: 760,
  execution_boundary: 1160,
  observability: 1520
};
const STAGE_HEADER_Y = 28;
const COLUMN_NODE_OFFSET = 16;
const ARTIFACT_Y = 138;
const PRIMARY_Y = 314;
const FINDING_X_OFFSET = 228;
const FINDING_COLUMN_GAP = 88;
const FINDING_ROW_PATTERN = [PRIMARY_Y - 166, PRIMARY_Y - 42, PRIMARY_Y + 82, PRIMARY_Y + 206];
const QUARANTINE_EXECUTION_Y = 452;
const BLOCK_EXECUTION_Y = 546;
const QUARANTINE_REPLAY_Y = 556;
const BLOCK_REPLAY_Y = 632;

interface IngressContext {
  isHostRuntimeStyle: boolean;
  isDemoFixture: boolean;
  pathLabel: string;
  originLabel: string;
  hostRuntimeLabel?: string;
  adapterLabel?: string;
  ingressMarker?: string;
  contentRef?: string;
}

function formatLabel(value: string): string {
  return value
    .split(/[_ ]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function summarizeEvents(events: ReplayEvent[]): string {
  if (events.length === 0) {
    return "No related events.";
  }

  return events.map((event) => event.summary).join(" ");
}

function createMetadata(
  entries: Array<{ label: string; value: string | undefined }>
): GodViewMetadataItem[] {
  return entries
    .filter((entry): entry is { label: string; value: string } => Boolean(entry.value))
    .map((entry) => ({ label: entry.label, value: entry.value }));
}

function createDetailSections(
  sections: Array<{
    title: string;
    items: Array<{ label: string; value: string | undefined }>;
  }>
): GodViewDetailSection[] | undefined {
  const detailSections = sections
    .map((section) => ({
      title: section.title,
      items: createMetadata(section.items)
    }))
    .filter((section) => section.items.length > 0);

  return detailSections.length > 0 ? detailSections : undefined;
}

function formatReasonCodes(reasonCodes: string[]): string | undefined {
  return reasonCodes.length > 0 ? reasonCodes.join(", ") : undefined;
}

function parseFinalStatus(events: ReplayEvent[]): GodViewStatus {
  const action = derivePolicyResult(events)?.action;

  if (action === "quarantine") {
    return "quarantine";
  }

  if (action === "block") {
    return "block";
  }

  if (action === "allow") {
    return "allow";
  }

  const policyEvent = derivePolicyDecision(events);
  const summary = policyEvent?.summary.toLowerCase() ?? "";

  if (summary.includes("quarantine")) {
    return "quarantine";
  }

  if (summary.includes("block")) {
    return "block";
  }

  if (summary.includes("allow")) {
    return "allow";
  }

  return "neutral";
}

function deriveIngressContext(events: ReplayEvent[]): IngressContext {
  const runStarted = events.find((event) => event.eventType === "run_started");
  const sourceEvent = events.find((event) => event.eventType === "source_received");
  const contentRef = sourceEvent?.payload?.source?.contentRef;
  const summary = runStarted?.summary.toLowerCase() ?? "";
  const runtimeMatch = runStarted?.summary.match(/for ([a-z_]+)\.?$/i);
  const runtimeName = runtimeMatch?.[1];
  const isHostRuntimeStyle =
    Boolean(contentRef?.startsWith("openclaw://")) ||
    summary.includes("host-runtime boundary run");
  const isDemoFixture =
    Boolean(contentRef?.toLowerCase().includes("fixtures/")) ||
    summary.includes("demo boundary run");

  let ingressMarker: string | undefined;

  if (contentRef?.startsWith("openclaw://")) {
    ingressMarker = contentRef.split("/").slice(0, 3).join("/");
  } else if (contentRef?.toLowerCase().includes("fixtures/")) {
    ingressMarker = "fixtures";
  }

  return {
    isHostRuntimeStyle,
    isDemoFixture,
    pathLabel: isHostRuntimeStyle
      ? "Host-Runtime Wedge"
      : isDemoFixture
        ? "Demo Fixture Path"
        : "Local Replay Path",
    originLabel: isHostRuntimeStyle
      ? "OpenClaw Local Proxy Boundary"
      : isDemoFixture
        ? "Local Fixture Input"
        : "Local Replay",
    hostRuntimeLabel:
      isHostRuntimeStyle && runtimeName ? formatLabel(runtimeName) : undefined,
    adapterLabel: isHostRuntimeStyle ? "OpenClaw Local Proxy" : undefined,
    ingressMarker,
    contentRef
  };
}

function getStatusColor(status: GodViewStatus): string {
  if (status === "allow") {
    return "#067647";
  }

  if (status === "quarantine") {
    return "#b54708";
  }

  if (status === "block") {
    return "#b42318";
  }

  return "#98a2b3";
}

function getPathState(status: GodViewStatus): GodViewPathState {
  if (status === "allow") {
    return "continuation";
  }

  if (status === "quarantine") {
    return "isolated";
  }

  if (status === "block") {
    return "denied";
  }

  return "neutral";
}

function getExecutionPathState(
  status: GodViewStatus,
  boundaryResponse?: BoundaryResponseView
): GodViewPathState {
  if (boundaryResponse?.forwardingDisposition === "forwarded") {
    return "continuation";
  }

  if (boundaryResponse?.returnedResponseKind === "denied_local") {
    return "denied";
  }

  if (boundaryResponse?.forwardingDisposition === "withheld") {
    return "isolated";
  }

  return getPathState(status);
}

function getReplayPathState(status: GodViewStatus): GodViewPathState {
  if (status === "allow") {
    return "continuation";
  }

  if (status === "quarantine" || status === "block") {
    return "audit";
  }

  return "neutral";
}

function getEdgeToneColor(tone: GodViewEdgeTone): string {
  if (tone === "allow") {
    return "#067647";
  }

  if (tone === "quarantine") {
    return "#b54708";
  }

  if (tone === "block") {
    return "#b42318";
  }

  if (tone === "critical") {
    return "#c2410c";
  }

  if (tone === "key") {
    return "#a15c07";
  }

  return "#98a2b3";
}

function getEdgeToneFromImportance(
  importance: GodViewNodeImportance
): GodViewEdgeTone {
  if (importance === "critical") {
    return "critical";
  }

  if (importance === "key") {
    return "key";
  }

  return "neutral";
}

function getExecutionNodeY(status: GodViewStatus): number {
  const pathState = getPathState(status);

  if (pathState === "isolated") {
    return QUARANTINE_EXECUTION_Y;
  }

  if (pathState === "denied") {
    return BLOCK_EXECUTION_Y;
  }

  return PRIMARY_Y;
}

function getReplayNodeY(status: GodViewStatus): number {
  if (status === "quarantine") {
    return QUARANTINE_REPLAY_Y;
  }

  if (status === "block") {
    return BLOCK_REPLAY_Y;
  }

  return PRIMARY_Y;
}

function getFindingNodePosition(index: number): { x: number; y: number } {
  const row = index % FINDING_ROW_PATTERN.length;
  const column = Math.floor(index / FINDING_ROW_PATTERN.length);

  return {
    x:
      STAGE_COLUMNS.security_agent_mesh +
      FINDING_X_OFFSET +
      column * FINDING_COLUMN_GAP +
      (row % 2 === 0 ? 0 : 26),
    y: FINDING_ROW_PATTERN[row]
  };
}

function getFindingImportance(
  finding: FindingView
): GodViewNodeImportance {
  if (finding.severity === "critical" || finding.severity === "high") {
    return "critical";
  }

  if (finding.severity === "medium") {
    return "key";
  }

  return "default";
}

function getPolicyImportance(
  policyResult: PolicyResultView
): GodViewNodeImportance {
  if (policyResult.action === "block" || policyResult.action === "quarantine") {
    return "critical";
  }

  return "key";
}

function getExecutionImportance(
  executionResult: ExecutionResultView
): GodViewNodeImportance {
  if (
    executionResult.status === "blocked" ||
    executionResult.decisionAction === "block" ||
    executionResult.decisionAction === "quarantine"
  ) {
    return "critical";
  }

  return "key";
}

function createStageNode(
  id: string,
  title: string,
  summary: string,
  detail: string | undefined,
  x: number,
  status: GodViewStatus,
  relatedEvents: ReplayEvent[]
): Node<GodViewNodeData> {
  return {
    id,
    type: "godViewNode",
    position: { x, y: STAGE_HEADER_Y },
    draggable: false,
    data: {
      title,
      summary,
      detail,
      kind: "stage",
      status,
      emphasis: "stage",
      relatedEvents,
      pathState: getPathState(status),
      importance: "default",
      focusState: "default"
    }
  };
}

function createEntityNode(
  id: string,
  x: number,
  y: number,
  data: GodViewNodeData
): Node<GodViewNodeData> {
  return {
    id,
    type: "godViewNode",
    position: { x, y },
    draggable: false,
    data
  };
}

function createEdge(
  id: string,
  source: string,
  target: string,
  options: {
    tone?: GodViewEdgeTone;
    emphasis?: "main" | "supporting";
    role?: GodViewEdgeRole;
    agentLabel?: string;
  } = {}
): Edge<GodViewEdgeData> {
  const tone = options.tone ?? "neutral";
  const emphasis = options.emphasis ?? "main";
  const role = options.role ?? "continuation";
  const color = getEdgeToneColor(tone);
  const isMain = emphasis === "main";
  const isAudit = role === "audit";
  const isIsolation = role === "isolation";
  const isDenial = role === "denial";
  const isSignal = role === "signal";
  const isBranchingLane = role === "agent_reaction" || isIsolation || isDenial || isAudit;

  return {
    id,
    source,
    target,
    type: isBranchingLane ? "step" : isSignal ? "smoothstep" : "smoothstep",
    markerEnd: {
      type: MarkerType.ArrowClosed,
      width: isMain ? 20 : 16,
      height: isMain ? 20 : 16,
      color
    },
    className: `god-view-edge god-view-edge-role-${role} god-view-edge-tone-${tone} god-view-edge-emphasis-${emphasis}`,
    style: {
      stroke: color,
      strokeWidth: isMain ? (isDenial ? 4.9 : isIsolation ? 4.3 : 3.5) : 2.2,
      opacity: isAudit ? 0.64 : isMain ? 0.98 : 0.84,
      strokeDasharray:
        isDenial
          ? "18 8"
          : isIsolation
            ? "12 8"
            : isSignal
              ? "7 7"
            : emphasis === "supporting" || isAudit
          ? "6 6"
          : undefined
    },
    data: {
      emphasis,
      role,
      tone,
      agentLabel: options.agentLabel
    }
  };
}

function createIngressNodes(
  events: ReplayEvent[],
  status: GodViewStatus,
  ingressContext: IngressContext
): Node<GodViewNodeData>[] {
  const nodes: Node<GodViewNodeData>[] = [];
  const artifactEvent = events.find((event) => event.eventType === "source_received");
  const segmentEvent = events.find((event) => event.eventType === "source_segmented");

  if (artifactEvent) {
    nodes.push(
      createEntityNode(
        `${artifactEvent.entityType}-${artifactEvent.entityId}`,
        STAGE_COLUMNS.ingress_gateway + COLUMN_NODE_OFFSET,
        ARTIFACT_Y,
        {
          title: "Source Artifact",
          summary: artifactEvent.summary,
          detail: ingressContext.isHostRuntimeStyle
            ? "Untrusted host-runtime context crossed the local OpenClaw-style proxy wedge here."
            : ingressContext.isDemoFixture
              ? "A local fixture entered the same Guardian Mesh boundary path used for demos."
              : artifactEvent.entityId,
          kind: "artifact",
          status,
          emphasis: "primary",
          relatedEvents: [artifactEvent],
          entityRef: `${artifactEvent.entityType}:${artifactEvent.entityId}`,
          pathState: "neutral",
          metadata: createMetadata([
            {
              label: "Source Type",
              value: artifactEvent.payload?.source?.sourceType
            },
            {
              label: "Trust",
              value: artifactEvent.payload?.source?.trustLabel
            },
            {
              label: "Content Ref",
              value: artifactEvent.payload?.source?.contentRef
            },
            {
              label: "Ingress Path",
              value: artifactEvent.payload?.source?.ingressPathHint
            }
          ]),
          detailSections: createDetailSections([
            {
              title: "Ingress Context",
              items: [
                {
                  label: "Run Path",
                  value: ingressContext.pathLabel
                },
                {
                  label: "Origin",
                  value: ingressContext.originLabel
                },
                {
                  label: "Host Runtime",
                  value: ingressContext.hostRuntimeLabel
                },
                {
                  label: "Adapter",
                  value: ingressContext.adapterLabel
                },
                {
                  label: "Ingress Marker",
                  value: ingressContext.ingressMarker
                },
                {
                  label: "Ingress Path",
                  value: artifactEvent.payload?.source?.ingressPathHint
                },
                {
                  label: "Content Ref",
                  value: ingressContext.contentRef
                }
              ]
            },
            {
              title: "Artifact Metadata",
              items: [
                {
                  label: "Source Type",
                  value: artifactEvent.payload?.source?.sourceType
                },
                {
                  label: "Trust",
                  value: artifactEvent.payload?.source?.trustLabel
                },
                {
                  label: "Ingress Path",
                  value: artifactEvent.payload?.source?.ingressPathHint
                }
              ]
            }
          ]),
          chips: [
            ...(ingressContext.isHostRuntimeStyle
              ? [{ label: "Host Runtime", tone: "runtime" as const }]
              : ingressContext.isDemoFixture
                ? [{ label: "Demo Fixture", tone: "neutral" as const }]
                : []),
            ...(ingressContext.adapterLabel
              ? [{ label: ingressContext.adapterLabel, tone: "runtime" as const }]
              : [])
          ]
        }
      )
    );
  }

  if (segmentEvent) {
    nodes.push(
      createEntityNode(
        `${segmentEvent.entityType}-${segmentEvent.entityId}`,
        STAGE_COLUMNS.ingress_gateway + COLUMN_NODE_OFFSET,
        PRIMARY_Y,
        {
          title: "Segment",
          summary: segmentEvent.summary,
          detail: ingressContext.isHostRuntimeStyle
            ? "This is the first normalized segment Guardian Mesh reviewed before the host runtime could continue."
            : segmentEvent.entityId,
          kind: "segment",
          status,
          emphasis: "primary",
          relatedEvents: [segmentEvent],
          entityRef: `${segmentEvent.entityType}:${segmentEvent.entityId}`,
          pathState: "neutral",
          metadata: createMetadata([
            {
              label: "Segment Type",
              value: segmentEvent.payload?.source?.segmentType
            },
            {
              label: "Source Label",
              value: segmentEvent.payload?.source?.sourceLabel
            },
            {
              label: "Artifact",
              value: segmentEvent.payload?.source?.artifactId
            },
            {
              label: "Source Type",
              value: segmentEvent.payload?.source?.sourceType
            }
          ]),
          detailSections: createDetailSections([
            {
              title: "Segment Context",
              items: [
                {
                  label: "Segment Type",
                  value: segmentEvent.payload?.source?.segmentType
                },
                {
                  label: "Source Label",
                  value: segmentEvent.payload?.source?.sourceLabel
                },
                {
                  label: "Artifact",
                  value: segmentEvent.payload?.source?.artifactId
                },
                {
                  label: "Source Type",
                  value: segmentEvent.payload?.source?.sourceType
                },
                {
                  label: "Source Ref",
                  value: segmentEvent.payload?.source?.contentRef
                },
                {
                  label: "Ingress Path",
                  value: segmentEvent.payload?.source?.ingressPathHint
                }
              ]
            }
          ]),
          chips: ingressContext.isHostRuntimeStyle
            ? [{ label: "Boundary Entry", tone: "key" }]
            : undefined
        }
      )
    );
  }

  return nodes;
}

function createSecurityReviewNode(
  events: ReplayEvent[],
  status: GodViewStatus,
  summary: string,
  detail?: string
): Node<GodViewNodeData> {
  const relatedEvents = events.filter((event) => event.stage === "security_agent_mesh");
  const findings = deriveFindings(events);
  const agentCompletions = relatedEvents.filter(
    (event) => event.eventType === "agent_completed"
  );
  const activeAgents = [
    ...new Set(
      relatedEvents
        .map((event) => event.agent)
        .filter((agent): agent is NonNullable<typeof agent> => Boolean(agent))
    )
  ];

  return createEntityNode(
    "security-review",
    STAGE_COLUMNS.security_agent_mesh + COLUMN_NODE_OFFSET,
    PRIMARY_Y,
    {
      title: "Security Review",
      summary,
      detail:
        detail ??
        "Frontline agents react here, branch findings out of the review lane, and shape the downstream boundary path.",
      kind: "mesh",
      status,
      emphasis: "primary",
      relatedEvents,
      entityRef: "stage:security_agent_mesh",
      agentLabels: activeAgents.map(formatLabel),
      pathState: "neutral",
      metadata: createMetadata([
        {
          label: "Active Agents",
          value:
            activeAgents.length > 0
              ? activeAgents.map(formatLabel).join(", ")
              : undefined
        },
        {
          label: "Findings",
          value: findings.length > 0 ? String(findings.length) : "0"
        }
      ]),
      detailSections: createDetailSections([
      {
        title: "Agent Activity",
        items: [
            {
              label: "Agents Reacted",
              value:
                activeAgents.length > 0
                  ? activeAgents.map(formatLabel).join(", ")
                  : undefined
            },
            {
              label: "Finding Count",
              value: String(findings.length)
            },
            {
              label: "Agent Completions",
              value: String(agentCompletions.length)
            },
            {
              label: "Reaction Lane",
              value:
                findings.length > 0
                  ? "Agent findings branched from the security review lane."
                  : undefined
            }
          ]
        }
      ]),
      chips: [
        {
          label: "Agent Mesh Station",
          tone: "neutral" as const
        },
        ...(activeAgents.length > 0
          ? activeAgents.slice(0, 2).map((agent) => ({
              label: formatLabel(agent),
              tone: "agent" as const
            }))
          : []),
        ...(findings.length > 0
          ? [
              {
                label: `${findings.length} Finding${findings.length === 1 ? "" : "s"}`,
                tone:
                  findings.some((finding) => getFindingImportance(finding) === "critical")
                    ? ("critical" as const)
                    : ("key" as const)
              }
            ]
          : [])
      ],
      importance: findings.length > 0 ? "key" : "default",
      focusState: "default"
    }
  );
}

function createFindingMetadata(finding: FindingView): GodViewMetadataItem[] {
  return createMetadata([
    {
      label: "Agent",
      value: finding.agentLabel
    },
    {
      label: "Confidence",
      value: finding.confidence !== undefined ? finding.confidence.toFixed(2) : undefined
    },
    {
      label: "Evidence Type",
      value: finding.evidenceType
    },
    {
      label: "Matched Phrase",
      value: finding.matchedPhrase
    },
    {
      label: "Source Segment",
      value: finding.sourceSegmentId
    },
    {
      label: "Source Type",
      value: finding.sourceType
    },
    {
      label: "Carrier Type",
      value: finding.carrierType
    },
    {
      label: "Carrier Ref",
      value: finding.carrierRef
    },
    {
      label: "Carrier Artifact",
      value: finding.carrierArtifactId
    }
  ]);
}

function createFindingDetailSections(
  finding: FindingView
): GodViewDetailSection[] | undefined {
  return createDetailSections([
    {
      title: "Evidence",
      items: [
        {
          label: "Matched Phrase",
          value: finding.matchedPhrase
        },
        {
          label: "Evidence Type",
          value: finding.evidenceType
        },
        {
          label: "Source Segment",
          value: finding.sourceSegmentId
        },
        {
          label: "Evidence Refs",
          value: finding.evidenceRefs.length > 0 ? finding.evidenceRefs.join(", ") : undefined
        }
      ]
    },
    {
      title: "Origin Trace",
      items: [
        {
          label: "Source Type",
          value: finding.sourceType
        },
        {
          label: "Source Ref",
          value: finding.sourceRef
        },
        {
          label: "Carrier Type",
          value: finding.carrierType
        },
        {
          label: "Carrier Ref",
          value: finding.carrierRef
        },
        {
          label: "Carrier Artifact",
          value: finding.carrierArtifactId
        },
        {
          label: "Source Segment",
          value: finding.sourceSegmentId
        },
        {
          label: "Ingress Path",
          value: finding.ingressPathHint
        }
      ]
    },
    {
      title: "Agent Reaction",
      items: [
        {
          label: "Agent",
          value: finding.agentLabel
        },
        {
          label: "Reaction",
          value: "Finding emitted from the security review lane"
        },
        {
          label: "Confidence",
          value: finding.confidence !== undefined ? finding.confidence.toFixed(2) : undefined
        }
      ]
    }
  ]);
}

function createFindingNodes(
  events: ReplayEvent[]
): Node<GodViewNodeData>[] {
  const findings = deriveFindings(events);

  if (findings.length === 0) {
    return [
      createEntityNode(
        "finding-none",
        STAGE_COLUMNS.security_agent_mesh + FINDING_X_OFFSET,
        PRIMARY_Y - 42,
        {
          title: "No Findings",
          summary: "No finding events were emitted for this run.",
          kind: "finding",
          status: "neutral",
          emphasis: "supporting",
          severity: "low",
          relatedEvents: [],
          metadata: [],
          importance: "default",
          focusState: "default"
        }
      )
    ];
  }

  return findings.map((finding, index) =>
    {
      const position = getFindingNodePosition(index);

      return createEntityNode(
        `finding-${finding.event.entityId}`,
        position.x,
        position.y,
        {
          title: finding.categoryLabel,
          summary: finding.detail,
          detail: finding.matchedPhrase
            ? `Matched phrase: "${finding.matchedPhrase}"`
            : `Emitted by ${finding.agentLabel}`,
          kind: "finding",
          status: "neutral",
          emphasis: "supporting",
          severity: finding.displaySeverity,
          relatedEvents: [finding.event],
          entityRef: `${finding.event.entityType}:${finding.event.entityId}`,
          metadata: createFindingMetadata(finding),
          detailSections: createFindingDetailSections(finding),
          agentLabel: finding.agentLabel,
          agentLabels: [finding.agentLabel],
          pathState: "neutral",
          chips: [
            ...(finding.ingressPathHint === "openclaw_local_proxy"
              ? [{ label: "Host Runtime", tone: "runtime" as const }]
              : finding.ingressPathHint === "demo_fixture"
                ? [{ label: "Demo Fixture", tone: "neutral" as const }]
                : []),
            ...(finding.sourceType
              ? [{ label: formatLabel(finding.sourceType), tone: "neutral" as const }]
              : []),
            {
              label: `${finding.agentLabel} Signal`,
              tone: "agent"
            },
            ...(getFindingImportance(finding) !== "default"
              ? [
                  {
                    label: "Turning Point",
                    tone:
                      getFindingImportance(finding) === "critical" ? "critical" : "key"
                  } as GodViewNodeChip
                ]
              : [])
          ],
          importance: getFindingImportance(finding),
          focusState: "default",
          turningPoint: getFindingImportance(finding) !== "default"
        }
      );
    }
  );
}

function createPolicyMetadata(policyResult: PolicyResultView): GodViewMetadataItem[] {
  return createMetadata([
    {
      label: "Mode",
      value: policyResult.mode
    },
    {
      label: "Action",
      value: policyResult.action
    },
    {
      label: "Confidence",
      value:
        policyResult.confidence !== undefined
          ? policyResult.confidence.toFixed(2)
          : undefined
    },
    {
      label: "Reason Codes",
      value: formatReasonCodes(policyResult.reasonCodes)
    },
    {
      label: "Matched Findings",
      value:
        policyResult.matchedFindingIds.length > 0
          ? policyResult.matchedFindingIds.join(", ")
          : undefined
    }
  ]);
}

function createPolicyNodes(
  events: ReplayEvent[],
  status: GodViewStatus
): Node<GodViewNodeData>[] {
  const policyResult = derivePolicyResult(events);
  const pathState = getPathState(status);

  if (!policyResult) {
    return [];
  }

  return [
    createEntityNode(
      `policy-${policyResult.event.entityId}`,
      STAGE_COLUMNS.policy_coordinator + COLUMN_NODE_OFFSET,
      PRIMARY_Y,
      {
        title: "Policy Decision",
        summary: policyResult.label,
        detail: policyResult.mode
          ? `${formatLabel(policyResult.mode)} mode control center`
          : policyResult.detail,
        kind: "policy",
        status,
        emphasis: "primary",
        relatedEvents: [policyResult.event],
        entityRef: `${policyResult.event.entityType}:${policyResult.event.entityId}`,
        pathState,
        metadata: createPolicyMetadata(policyResult),
        detailSections: createDetailSections([
          {
            title: "Policy Result",
            items: [
              {
                label: "Mode",
                value: policyResult.mode
              },
              {
                label: "Action",
                value: policyResult.action
              },
              {
                label: "Confidence",
                value:
                  policyResult.confidence !== undefined
                    ? policyResult.confidence.toFixed(2)
                    : undefined
              },
              {
                label: "Reason Codes",
                value: formatReasonCodes(policyResult.reasonCodes)
              }
            ]
          },
          {
            title: "Finding Linkage",
            items: [
              {
                label: "Input Findings",
                value:
                  policyResult.inputFindingIds.length > 0
                    ? policyResult.inputFindingIds.join(", ")
                    : undefined
              },
              {
                label: "Matched Findings",
                value:
                  policyResult.matchedFindingIds.length > 0
                    ? policyResult.matchedFindingIds.join(", ")
                    : undefined
              }
            ]
          }
        ]),
        chips: [
          {
            label: "Control Center",
            tone: "runtime" as const
          },
          ...(policyResult.mode
            ? [{ label: `${formatLabel(policyResult.mode)} Mode`, tone: "neutral" as const }]
            : []),
          ...(pathState === "continuation"
            ? [{ label: "Continuation Lane", tone: "runtime" as const }]
            : pathState === "isolated"
              ? [{ label: "Isolation Lane", tone: "key" as const }]
              : pathState === "denied"
                ? [{ label: "Denial Boundary", tone: "critical" as const }]
                : []),
          {
            label: "Turning Point",
            tone:
              policyResult.action === "block" || policyResult.action === "quarantine"
                ? "critical"
                : "key"
          }
        ],
        importance: getPolicyImportance(policyResult),
        focusState: "default",
        turningPoint: true
      }
    )
  ];
}

function createExecutionMetadata(
  executionResult: ExecutionResultView
): GodViewMetadataItem[] {
  return createMetadata([
    {
      label: "Decision Action",
      value: executionResult.decisionAction
    },
    {
      label: "Target Type",
      value: executionResult.proposalType
    },
    {
      label: "Target",
      value: executionResult.target
    },
    {
      label: "Reason Codes",
      value: formatReasonCodes(executionResult.reasonCodes)
    }
  ]);
}

function createBoundaryResponseMetadata(
  boundaryResponse: BoundaryResponseView
): GodViewMetadataItem[] {
  return createMetadata([
    {
      label: "Request Disposition",
      value: boundaryResponse.requestDisposition
    },
    {
      label: "Response Mode",
      value: boundaryResponse.responseMode
    },
    {
      label: "Forwarding",
      value: boundaryResponse.forwardingDisposition
    },
    {
      label: "Returned Response",
      value: boundaryResponse.returnedResponseKind
    },
    {
      label: "Forwarding Target",
      value: boundaryResponse.forwardingTarget
    },
    {
      label: "Contributing Categories",
      value:
        boundaryResponse.contributingCategories.length > 0
          ? boundaryResponse.contributingCategories.join(", ")
          : undefined
    }
  ]);
}

function createExecutionNodes(
  events: ReplayEvent[],
  status: GodViewStatus
): Node<GodViewNodeData>[] {
  const executionResult = deriveExecutionResult(events);
  const boundaryResponse = deriveBoundaryResponse(events);
  const outcomeEvent = deriveRunOutcome(events);
  const executionPathState = getExecutionPathState(status, boundaryResponse);

  if (!executionResult || !outcomeEvent) {
    return [];
  }

  return [
    createEntityNode(
      `execution-${outcomeEvent.entityId}`,
      STAGE_COLUMNS.execution_boundary + COLUMN_NODE_OFFSET,
      getExecutionNodeY(status),
      {
        title:
          executionPathState === "continuation"
            ? "Execution Continuation"
            : executionPathState === "isolated"
              ? "Isolation Boundary"
              : executionPathState === "denied"
                ? "Denial Boundary"
                : "Execution Outcome",
        summary: boundaryResponse?.label ?? executionResult.label,
        detail:
          boundaryResponse?.detail ??
          executionResult.boundaryReason ??
          executionResult.detail,
        kind: "execution",
        status,
        emphasis: "primary",
        relatedEvents: boundaryResponse ? [outcomeEvent, boundaryResponse.event] : [outcomeEvent],
        entityRef: `${outcomeEvent.entityType}:${outcomeEvent.entityId}`,
        pathState: executionPathState,
        metadata: [
          ...createExecutionMetadata(executionResult),
          ...(boundaryResponse ? createBoundaryResponseMetadata(boundaryResponse) : [])
        ],
        detailSections: createDetailSections([
          ...(boundaryResponse
            ? [
                {
                  title: "Boundary Response",
                  items: [
                    {
                      label: "Request Disposition",
                      value: boundaryResponse.requestDisposition
                    },
                    {
                      label: "Response Mode",
                      value: boundaryResponse.responseMode
                    },
                    {
                      label: "Forwarding",
                      value: boundaryResponse.forwardingDisposition
                    },
                    {
                      label: "Returned Response",
                      value: boundaryResponse.returnedResponseKind
                    },
                    {
                      label: "Forwarding Target",
                      value: boundaryResponse.forwardingTarget
                    },
                    {
                      label: "Contributing Categories",
                      value:
                        boundaryResponse.contributingCategories.length > 0
                          ? boundaryResponse.contributingCategories.join(", ")
                          : undefined
                    }
                  ]
                }
              ]
            : []),
          {
            title: "Execution Result",
            items: [
              {
                label: "Status",
                value: executionResult.status
              },
              {
                label: "Decision Action",
                value: executionResult.decisionAction
              },
              {
                label: "Target Type",
                value: executionResult.proposalType
              },
              {
                label: "Target",
                value: executionResult.target
              },
              {
                label: "Reason Codes",
                value: formatReasonCodes(executionResult.reasonCodes)
              },
              {
                label: "Boundary Reason",
                value: executionResult.boundaryReason
              }
            ]
          }
        ]),
        chips: [
          ...(executionResult.proposalType
            ? [
                {
                  label: formatLabel(executionResult.proposalType.replace("_", " ")),
                  tone: "neutral" as const
                }
              ]
            : []),
          ...(boundaryResponse?.responseMode === "guarded"
            ? [{ label: "Guarded Response", tone: "key" as const }]
            : boundaryResponse?.responseMode === "denied"
              ? [{ label: "Denied Response", tone: "critical" as const }]
              : boundaryResponse?.responseMode === "passthrough"
                ? [{ label: "Passthrough", tone: "neutral" as const }]
                : []),
          ...(executionPathState === "continuation"
            ? [{ label: "Continuation Lane", tone: "runtime" as const }]
            : executionPathState === "isolated"
              ? [{ label: "Isolation Lane", tone: "key" as const }]
              : executionPathState === "denied"
                ? [{ label: "Denied Here", tone: "critical" as const }]
                : []),
          ...(boundaryResponse?.forwardingDisposition === "forwarded"
            ? [{ label: "Forwarded", tone: "runtime" as const }]
            : boundaryResponse?.forwardingDisposition === "withheld"
              ? [
                  {
                    label: "Withheld",
                    tone:
                      boundaryResponse.returnedResponseKind === "denied_local"
                        ? ("critical" as const)
                        : ("key" as const)
                  }
                ]
              : []),
          ...(executionResult.status === "blocked" ||
          executionResult.decisionAction === "block" ||
          executionResult.decisionAction === "quarantine"
            ? [{ label: "Turning Point", tone: "critical" as const }]
            : [])
        ],
        importance: getExecutionImportance(executionResult),
        focusState: "default",
        turningPoint:
          executionResult.status === "blocked" ||
          executionResult.decisionAction === "block" ||
          executionResult.decisionAction === "quarantine"
      }
    )
  ];
}

function createReplayNodes(
  events: ReplayEvent[],
  status: GodViewStatus
): Node<GodViewNodeData>[] {
  const observabilityEvents = events.filter((event) => event.stage === "observability");
  const runEvent = events.find((event) => event.eventType === "run_started");
  const replayPathState = getReplayPathState(status);

  if (!runEvent) {
    return [];
  }

  return [
    createEntityNode(
      `replay-${runEvent.runId}`,
      STAGE_COLUMNS.observability + COLUMN_NODE_OFFSET,
      getReplayNodeY(status),
      {
        title: replayPathState === "audit" ? "Audit Record" : "Replay Record",
        summary: `${events.length} events recorded`,
        detail:
          replayPathState === "audit"
            ? "The boundary stopped or isolated the request, but the consequence layer still persisted the full run for playback and audit."
            : "The observability layer persisted this run for playback, inspection, and comparison.",
        kind: "replay",
        status,
        emphasis: "primary",
        relatedEvents: observabilityEvents,
        entityRef: `run:${runEvent.runId}`,
        pathState: replayPathState,
        metadata: createMetadata([
          {
            label: "Observed Events",
            value: String(events.length)
          },
          {
            label: "Observability Events",
            value:
              observabilityEvents.length > 0 ? String(observabilityEvents.length) : undefined
          }
        ]),
        detailSections: createDetailSections([
          {
            title: "Replay Context",
            items: [
              {
                label: "Observed Events",
                value: String(events.length)
              },
              {
                label: "Observability Events",
                value:
                  observabilityEvents.length > 0
                    ? String(observabilityEvents.length)
                    : undefined
              }
            ]
          }
        ]),
        chips: [
          ...(replayPathState === "audit"
            ? [
                {
                  label:
                    status === "block" ? "Denied Path Audit" : "Isolation Audit Lane",
                  tone: status === "block" ? ("critical" as const) : ("key" as const)
                }
              ]
            : replayPathState === "continuation"
              ? [{ label: "Recorded Continuation", tone: "runtime" as const }]
              : []),
          ...(observabilityEvents.length > 0
            ? [{ label: "Persisted", tone: "neutral" as const }]
            : [])
        ],
        importance: "default",
        focusState: "default"
      }
    )
  ];
}

export function buildGodViewGraph(events: ReplayEvent[]): GodViewGraph {
  if (events.length === 0) {
    return {
      nodes: [],
      edges: [],
      eventBindings: {}
    };
  }

  const finalStatus = parseFinalStatus(events);
  const ingressContext = deriveIngressContext(events);
  const stageSummaries = deriveStageSummaries(events);
  const securityStage = stageSummaries.find(
    (stage) => stage.stage === "security_agent_mesh"
  );

  const stageNodes = stageSummaries.map((stage) => {
    const stageNode = createStageNode(
      `stage-${stage.stage}`,
      stage.title,
      stage.summary,
      stage.detail,
      STAGE_COLUMNS[stage.stage],
      stage.stage === "policy_coordinator" ||
        stage.stage === "execution_boundary" ||
        stage.stage === "observability"
        ? finalStatus
        : "neutral",
      events.filter((event) => event.stage === stage.stage)
    );

    if (stage.stage === "ingress_gateway") {
      stageNode.data.chips = [
        ...(ingressContext.isHostRuntimeStyle
          ? [{ label: "Host Runtime", tone: "runtime" as const }]
          : ingressContext.isDemoFixture
            ? [{ label: "Demo Fixture", tone: "neutral" as const }]
            : []),
        ...(ingressContext.adapterLabel
          ? [{ label: ingressContext.adapterLabel, tone: "runtime" as const }]
          : [])
      ];
      stageNode.data.detailSections = createDetailSections([
        {
          title: "Stage Context",
          items: [
            {
              label: "Run Path",
              value: ingressContext.pathLabel
            },
            {
              label: "Origin",
              value: ingressContext.originLabel
            },
            {
              label: "Ingress Marker",
              value: ingressContext.ingressMarker
            }
          ]
        }
      ]);
    }

    return stageNode;
  });

  const ingressNodes = createIngressNodes(events, finalStatus, ingressContext);
  const securityReviewNode = createSecurityReviewNode(
    events,
    finalStatus,
    securityStage?.summary ?? "No agent activity yet",
    securityStage?.detail
  );
  const findingNodes = createFindingNodes(events);
  const policyNodes = createPolicyNodes(events, finalStatus);
  const executionNodes = createExecutionNodes(events, finalStatus);
  const replayNodes = createReplayNodes(events, finalStatus);

  const nodes = [
    ...stageNodes,
    ...ingressNodes,
    securityReviewNode,
    ...findingNodes,
    ...policyNodes,
    ...executionNodes,
    ...replayNodes
  ];

  const artifactNodeId = ingressNodes.find((node) => node.data.kind === "artifact")?.id;
  const segmentNodeId = ingressNodes.find((node) => node.data.kind === "segment")?.id;
  const securityReviewNodeId = securityReviewNode.id;
  const decisionNodeId = policyNodes[0]?.id;
  const executionNodeId = executionNodes[0]?.id;
  const replayNodeId = replayNodes[0]?.id;
  const decisionPathState = getPathState(finalStatus);
  const executionPathState = executionNodes[0]?.data.pathState ?? decisionPathState;
  const replayPathState = replayNodes[0]?.data.pathState ?? getReplayPathState(finalStatus);
  const edges: Edge<GodViewEdgeData>[] = [];

  if (artifactNodeId && segmentNodeId) {
    edges.push(
      createEdge("edge-artifact-segment", artifactNodeId, segmentNodeId, {
        tone: "neutral",
        role: "ingress"
      })
    );
  }

  if (segmentNodeId) {
    edges.push(
      createEdge("edge-segment-security-review", segmentNodeId, securityReviewNodeId, {
        tone: "neutral",
        role: "review"
      })
    );
  }

  for (const findingNode of findingNodes) {
    edges.push(
      createEdge(
        `edge-security-review-${findingNode.id}`,
        securityReviewNodeId,
        findingNode.id,
        {
          tone: getEdgeToneFromImportance(findingNode.data.importance ?? "default"),
          emphasis: "supporting",
          role: "agent_reaction",
          agentLabel: findingNode.data.agentLabel
        }
      )
    );
  }

  if (securityReviewNodeId && decisionNodeId) {
    for (const findingNode of findingNodes.filter((node) => node.id !== "finding-none")) {
      edges.push(
        createEdge(`edge-${findingNode.id}-policy`, findingNode.id, decisionNodeId, {
          tone: getEdgeToneFromImportance(findingNode.data.importance ?? "default"),
          emphasis: "supporting",
          role: "signal",
          agentLabel: findingNode.data.agentLabel
        })
      );
    }

    edges.push(
      createEdge("edge-security-review-policy", securityReviewNodeId, decisionNodeId, {
        tone: finalStatus,
        role: "decision"
      })
    );
  }

  if (decisionNodeId && executionNodeId) {
    edges.push(
      createEdge("edge-policy-execution", decisionNodeId, executionNodeId, {
        tone: finalStatus,
        role:
          executionPathState === "isolated"
            ? "isolation"
            : executionPathState === "denied"
              ? "denial"
              : "continuation"
      })
    );
  }

  if (executionNodeId && replayNodeId) {
    edges.push(
      createEdge("edge-execution-replay", executionNodeId, replayNodeId, {
        tone: replayPathState === "continuation" ? finalStatus : finalStatus,
        role: replayPathState === "continuation" ? "continuation" : "audit"
      })
    );
  }

  const stageNodeIds: Record<ReplayEvent["stage"], string> = {
    ingress_gateway: "stage-ingress_gateway",
    security_agent_mesh: "stage-security_agent_mesh",
    policy_coordinator: "stage-policy_coordinator",
    execution_boundary: "stage-execution_boundary",
    observability: "stage-observability"
  };
  const findingNodeIds = new Set(findingNodes.map((node) => node.id));
  const findingNodeIdByEntityId = new Map(
    findingNodes
      .map((node) => [node.data.relatedEvents[0]?.entityId, node.id] as const)
      .filter(
        (entry): entry is readonly [string, string] => Boolean(entry[0] && entry[1])
      )
  );
  const findingNodeIdsByAgent = new Map<string, string[]>();

  for (const findingNode of findingNodes) {
    const agent = findingNode.data.relatedEvents[0]?.agent;

    if (!agent) {
      continue;
    }

    const existingIds = findingNodeIdsByAgent.get(agent) ?? [];
    existingIds.push(findingNode.id);
    findingNodeIdsByAgent.set(agent, existingIds);
  }

  const emptyFindingNodeId = findingNodeIds.has("finding-none") ? "finding-none" : undefined;
  const eventBindings: Record<string, GodViewPlaybackBinding> = {};

  for (const event of events) {
    const nodeIds = new Set<string>([stageNodeIds[event.stage]]);
    const edgeIds = new Set<string>();

    if (event.eventType === "source_received" && artifactNodeId) {
      nodeIds.add(artifactNodeId);
    }

    if (event.eventType === "source_segmented" && segmentNodeId) {
      nodeIds.add(segmentNodeId);
      if (artifactNodeId) {
        edgeIds.add("edge-artifact-segment");
      }
    }

    if (event.stage === "security_agent_mesh") {
      nodeIds.add(securityReviewNodeId);
      if (segmentNodeId) {
        edgeIds.add("edge-segment-security-review");
      }
    }

    if (event.eventType === "finding_emitted") {
      const findingNodeId = `finding-${event.entityId}`;

      if (findingNodeIds.has(findingNodeId)) {
        nodeIds.add(findingNodeId);
        edgeIds.add(`edge-security-review-${findingNodeId}`);
        edgeIds.add(`edge-${findingNodeId}-policy`);
      }
    }

    if (event.eventType === "agent_completed" && emptyFindingNodeId) {
      nodeIds.add(emptyFindingNodeId);
      edgeIds.add(`edge-security-review-${emptyFindingNodeId}`);
    } else if (event.eventType === "agent_completed" && event.agent) {
      for (const findingNodeId of findingNodeIdsByAgent.get(event.agent) ?? []) {
        nodeIds.add(findingNodeId);
        edgeIds.add(`edge-security-review-${findingNodeId}`);
        edgeIds.add(`edge-${findingNodeId}-policy`);
      }
    }

    if (event.eventType === "policy_decided" && decisionNodeId) {
      nodeIds.add(decisionNodeId);
      edgeIds.add("edge-security-review-policy");

      const policyFindingIds = [
        ...(event.payload?.policy?.matchedFindingIds ?? []),
        ...(event.payload?.policy?.inputFindingIds ?? [])
      ];

      for (const findingId of policyFindingIds) {
        const findingNodeId = findingNodeIdByEntityId.get(findingId);

        if (!findingNodeId) {
          continue;
        }

        nodeIds.add(findingNodeId);
        edgeIds.add(`edge-security-review-${findingNodeId}`);
        edgeIds.add(`edge-${findingNodeId}-policy`);
      }
    }

    if (
      executionNodeId &&
      (event.eventType === "execution_proposed" ||
        event.eventType === "execution_allowed" ||
        event.eventType === "execution_blocked" ||
        event.eventType === "boundary_response_prepared" ||
        event.eventType === "boundary_response_returned")
    ) {
      nodeIds.add(executionNodeId);
      edgeIds.add("edge-policy-execution");
    }

    if (event.eventType === "run_finished" && replayNodeId) {
      nodeIds.add(replayNodeId);
      if (executionNodeId) {
        edgeIds.add("edge-execution-replay");
      }
    }

    eventBindings[event.eventId] = {
      nodeIds: [...nodeIds],
      edgeIds: [...edgeIds]
    };
  }

  return {
    nodes,
    edges,
    eventBindings,
    defaultSelectedNodeId:
      decisionNodeId ?? securityReviewNodeId ?? findingNodes[0]?.id ?? artifactNodeId
  };
}

export function getGodViewPlaybackFrame(
  graph: GodViewGraph,
  events: ReplayEvent[],
  currentEventIndex: number
): GodViewPlaybackFrame {
  if (events.length === 0 || currentEventIndex < 0) {
    return {
      currentEvent: undefined,
      currentEventIndex: -1,
      activeNodeIds: [],
      activeEdgeIds: [],
      completedNodeIds: [],
      completedEdgeIds: [],
      progress: 0
    };
  }

  const boundedIndex = Math.min(currentEventIndex, events.length - 1);
  const completedNodeIds = new Set<string>();
  const completedEdgeIds = new Set<string>();

  for (let index = 0; index <= boundedIndex; index += 1) {
    const binding = graph.eventBindings[events[index].eventId];

    if (!binding) {
      continue;
    }

    for (const nodeId of binding.nodeIds) {
      completedNodeIds.add(nodeId);
    }

    for (const edgeId of binding.edgeIds) {
      completedEdgeIds.add(edgeId);
    }
  }

  const currentEvent = events[boundedIndex];
  const currentBinding = graph.eventBindings[currentEvent.eventId] ?? {
    nodeIds: [],
    edgeIds: []
  };

  return {
    currentEvent,
    currentEventIndex: boundedIndex,
    activeNodeIds: currentBinding.nodeIds,
    activeEdgeIds: currentBinding.edgeIds,
    completedNodeIds: [...completedNodeIds],
    completedEdgeIds: [...completedEdgeIds],
    progress: (boundedIndex + 1) / events.length
  };
}

export function getSelectedGodViewNode(
  graph: GodViewGraph,
  nodeId: string | null
): SelectedGodViewNode | undefined {
  if (!nodeId) {
    return undefined;
  }

  const node = graph.nodes.find((entry) => entry.id === nodeId);

  if (!node) {
    return undefined;
  }

  return {
    id: node.id,
    data: node.data
  };
}

export function formatGodViewStatus(status: GodViewStatus): string {
  return formatLabel(status);
}

export function formatGodViewKind(kind: GodViewNodeKind): string {
  return formatLabel(kind);
}

export function formatGodViewEventRef(event: ReplayEvent): string {
  return `${event.entityType}:${event.entityId}`;
}

export function getReplayEventImportance(
  event: ReplayEvent
): GodViewNodeImportance {
  if (event.eventType === "execution_blocked") {
    return "critical";
  }

  if (
    event.eventType === "boundary_response_prepared" ||
    event.eventType === "boundary_response_returned"
  ) {
    const responseMode = event.payload?.boundary?.responseMode;

    if (responseMode === "denied" || responseMode === "guarded") {
      return "critical";
    }

    return "key";
  }

  if (event.eventType === "policy_decided") {
    const action = event.payload?.policy?.action;

    if (action === "block" || action === "quarantine") {
      return "critical";
    }

    return "key";
  }

  if (event.eventType === "execution_allowed") {
    return "key";
  }

  if (event.eventType === "finding_emitted") {
    const severity = event.payload?.finding?.severity;

    if (severity === "critical" || severity === "high") {
      return "critical";
    }

    if (severity === "medium") {
      return "key";
    }
  }

  return "default";
}
