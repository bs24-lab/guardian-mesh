import {
  Background,
  Controls,
  ReactFlow,
  type Edge,
  type Node
} from "reactflow";
import type { ReplayEvent } from "@guardian-mesh/contracts";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent
} from "react";
import { createPortal } from "react-dom";
import { GodViewNode } from "../components/GodViewNode";
import { HeroSceneNode } from "../components/HeroSceneNode";
import {
  formatGodViewEventRef,
  formatGodViewKind,
  formatGodViewStatus,
  getReplayEventImportance,
  type GodViewEdgeData,
  type GodViewNodeData
} from "../lib/god-view";
import {
  buildGodViewSceneModel,
  type GodViewFocusMode
} from "../lib/god-view-scene";
import { buildGodViewHeroScene } from "../lib/hero-view";
import { deriveBoundaryResponse, derivePolicyResult } from "../lib/replay";
import type { ReplaySampleEntry, SampleOutcome } from "../types";

interface GodViewPageProps {
  events: ReplayEvent[];
  sample?: {
    outcome: SampleOutcome;
    entry: ReplaySampleEntry;
  };
}

const nodeTypes = {
  godViewNode: GodViewNode
};

const heroNodeTypes = {
  heroViewNode: HeroSceneNode
};

type PlaybackSpeed = 1 | 2;
type StagePlaybackState = "upcoming" | "completed" | "active";
type GodViewVisualMode = "inspector" | "hero";

interface RunContextItem {
  label: string;
  value: string;
  className: string;
  tone: "default" | "runtime" | "comparison" | "sample";
  showBadge?: boolean;
  description?: string;
}

interface RunContextModel {
  items: RunContextItem[];
  isHostRuntimeStyle: boolean;
  isDemoFixture: boolean;
  story?: string;
}

interface StagePlaybackStep {
  stage: ReplayEvent["stage"];
  label: string;
  state: StagePlaybackState;
}

const stageOrder: ReplayEvent["stage"][] = [
  "ingress_gateway",
  "security_agent_mesh",
  "policy_coordinator",
  "execution_boundary",
  "observability"
];

const stageZoneMeta: Record<
  ReplayEvent["stage"],
  { title: string; hint: string }
> = {
  ingress_gateway: {
    title: "Ingress Boundary",
    hint: "Untrusted content crosses the visible boundary here."
  },
  security_agent_mesh: {
    title: "Security Review",
    hint: "Frontline agents react, branch, and emit findings."
  },
  policy_coordinator: {
    title: "Policy Gate",
    hint: "The path branches into continuation, isolation, or denial here."
  },
  execution_boundary: {
    title: "Execution Gate",
    hint: "Forwarding, withholding, or denial becomes spatially real here."
  },
  observability: {
    title: "Replay Surface",
    hint: "Replay and audit persist as the downstream consequence layer."
  }
};

function formatDisplayLabel(value: string): string {
  return value
    .split(/[_ ]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function formatStageLabel(stage: ReplayEvent["stage"]): string {
  if (stage === "ingress_gateway") {
    return "Ingress";
  }

  if (stage === "security_agent_mesh") {
    return "Security Review";
  }

  if (stage === "policy_coordinator") {
    return "Policy";
  }

  if (stage === "execution_boundary") {
    return "Execution";
  }

  return "Replay";
}

function isSampleOutcome(value: string | undefined): value is SampleOutcome {
  return value === "allow" || value === "quarantine" || value === "block";
}

function sampleStatusClass(value: string): string {
  if (value === "allow" || value === "allowed") {
    return "status-allow";
  }

  if (value === "quarantine") {
    return "status-quarantine";
  }

  if (value === "block" || value === "blocked") {
    return "status-block";
  }

  return "status-neutral";
}

function normalizeDisplayPath(value: string): string {
  return value.replace(/\\/g, "/");
}

function getContextCardStyle(item: RunContextItem): CSSProperties {
  if (item.tone === "runtime") {
    return {
      borderColor: "rgba(44, 182, 125, 0.28)",
      background:
        "linear-gradient(180deg, rgba(10, 27, 23, 0.94) 0%, rgba(8, 20, 18, 0.96) 100%)"
    };
  }

  if (item.tone === "comparison") {
    return {
      borderColor: "rgba(214, 170, 81, 0.26)",
      background:
        "linear-gradient(180deg, rgba(28, 21, 12, 0.94) 0%, rgba(18, 14, 9, 0.96) 100%)"
    };
  }

  if (item.tone === "sample") {
    if (item.className === "status-allow") {
      return {
        borderColor: "rgba(45, 211, 111, 0.24)",
        background:
          "linear-gradient(180deg, rgba(9, 28, 18, 0.94) 0%, rgba(7, 18, 13, 0.96) 100%)"
      };
    }

    if (item.className === "status-quarantine") {
      return {
        borderColor: "rgba(245, 158, 11, 0.25)",
        background:
          "linear-gradient(180deg, rgba(31, 22, 11, 0.94) 0%, rgba(19, 14, 8, 0.96) 100%)"
      };
    }

    if (item.className === "status-block") {
      return {
        borderColor: "rgba(248, 113, 113, 0.24)",
        background:
          "linear-gradient(180deg, rgba(32, 14, 15, 0.94) 0%, rgba(20, 10, 11, 0.96) 100%)"
      };
    }
  }

  return {
    borderColor: "rgba(148, 163, 184, 0.16)",
    background:
      "linear-gradient(180deg, rgba(11, 18, 28, 0.9) 0%, rgba(8, 13, 22, 0.94) 100%)"
  };
}

function buildStagePlaybackSteps(
  events: ReplayEvent[],
  currentEventIndex: number
): StagePlaybackStep[] {
  if (currentEventIndex < 0 || events.length === 0) {
    return stageOrder.map((stage) => ({
      stage,
      label: formatStageLabel(stage),
      state: "upcoming"
    }));
  }

  const boundedIndex = Math.min(currentEventIndex, events.length - 1);
  const completedStages = new Set(
    events.slice(0, boundedIndex + 1).map((event) => event.stage)
  );
  const currentStage = events[boundedIndex]?.stage;

  return stageOrder.map((stage) => ({
    stage,
    label: formatStageLabel(stage),
    state:
      stage === currentStage
        ? "active"
        : completedStages.has(stage)
          ? "completed"
          : "upcoming"
  }));
}

function getStageStepStyle(state: StagePlaybackState): CSSProperties {
  if (state === "active") {
    return {
      borderColor: "rgba(52, 211, 153, 0.44)",
      background:
        "linear-gradient(180deg, rgba(10, 40, 32, 0.96) 0%, rgba(8, 26, 21, 0.98) 100%)",
      color: "#dff8ef",
      boxShadow: "0 0 0 1px rgba(52, 211, 153, 0.12)"
    };
  }

  if (state === "completed") {
    return {
      borderColor: "rgba(71, 85, 105, 0.34)",
      background:
        "linear-gradient(180deg, rgba(14, 21, 31, 0.92) 0%, rgba(11, 17, 26, 0.95) 100%)",
      color: "#d0d7e2"
    };
  }

  return {
    borderColor: "rgba(51, 65, 85, 0.2)",
    background:
      "linear-gradient(180deg, rgba(7, 12, 19, 0.9) 0%, rgba(6, 10, 16, 0.94) 100%)",
    color: "#6b7687"
  };
}

function isTurningPointEvent(event: ReplayEvent | undefined): boolean {
  if (!event) {
    return false;
  }

  if (
    event.eventType === "policy_decided" ||
    event.eventType === "execution_blocked"
  ) {
    return true;
  }

  return getReplayEventImportance(event) !== "default";
}

function getEventCardStyle(
  event: ReplayEvent,
  currentEventId: string | undefined
): CSSProperties {
  if (event.eventId === currentEventId) {
    return {
      borderColor: "rgba(52, 211, 153, 0.38)",
      background:
        "linear-gradient(180deg, rgba(9, 37, 30, 0.96) 0%, rgba(7, 24, 21, 0.98) 100%)"
    };
  }

  if (getReplayEventImportance(event) === "critical") {
    return {
      borderColor: "rgba(248, 113, 113, 0.34)",
      background:
        "linear-gradient(180deg, rgba(37, 15, 17, 0.95) 0%, rgba(23, 10, 11, 0.97) 100%)"
    };
  }

  if (getReplayEventImportance(event) === "key") {
    return {
      borderColor: "rgba(245, 158, 11, 0.22)",
      background:
        "linear-gradient(180deg, rgba(29, 21, 10, 0.93) 0%, rgba(18, 14, 8, 0.96) 100%)"
    };
  }

  return {
    borderColor: "rgba(148, 163, 184, 0.14)",
    background:
      "linear-gradient(180deg, rgba(10, 16, 25, 0.92) 0%, rgba(8, 13, 21, 0.95) 100%)"
  };
}

function isOriginTraceSection(title: string): boolean {
  return title === "Origin Trace";
}

function formatReplayEventTypeLabel(eventType: ReplayEvent["eventType"]): string {
  if (eventType === "boundary_response_prepared") {
    return "Boundary Decision Prepared";
  }

  if (eventType === "boundary_response_returned") {
    return "Boundary Response Returned";
  }

  if (eventType === "policy_decided") {
    return "Policy Decision";
  }

  if (eventType === "execution_allowed") {
    return "Execution Allowed";
  }

  if (eventType === "execution_blocked") {
    return "Execution Blocked";
  }

  return formatDisplayLabel(eventType);
}

function getBoundaryEventNote(event: ReplayEvent | undefined): string | undefined {
  if (!event) {
    return undefined;
  }

  if (event.eventType === "boundary_response_prepared") {
    return "Guardian Mesh prepared the boundary decision before deciding what the caller should receive.";
  }

  if (event.eventType === "boundary_response_returned") {
    const forwardingDisposition = event.payload?.boundary?.forwardingDisposition;
    const returnedResponseKind = event.payload?.boundary?.returnedResponseKind;

    if (forwardingDisposition === "forwarded") {
      return "The request was forwarded to the local upstream and returned as passthrough.";
    }

    if (returnedResponseKind === "guarded_local") {
      return "The request was diverted into the isolation lane and replaced with a guarded local boundary response.";
    }

    if (returnedResponseKind === "denied_local") {
      return "The request stopped at the denial boundary and returned as a denied local boundary response.";
    }
  }

  return undefined;
}

function forwardingStatusClass(value: string | undefined): string {
  if (value === "forwarded" || value === "passthrough_upstream") {
    return "status-forwarded";
  }

  if (value === "withheld" || value === "guarded_local") {
    return "status-withheld";
  }

  if (value === "denied_local") {
    return "status-block";
  }

  return "status-neutral";
}

function flowStatusClass(value: string | undefined): string {
  if (
    value === "allow" ||
    value === "quarantine" ||
    value === "block" ||
    value === "allowed" ||
    value === "blocked"
  ) {
    return sampleStatusClass(value);
  }

  return forwardingStatusClass(value);
}

function edgeToneColor(tone: GodViewEdgeData["tone"] | undefined): string {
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

function getPlaybackFlowLabel(event: ReplayEvent | undefined): string | undefined {
  if (!event) {
    return undefined;
  }

  const forwardingDisposition = event.payload?.boundary?.forwardingDisposition;

  if (forwardingDisposition) {
    return formatDisplayLabel(forwardingDisposition);
  }

  const action = event.payload?.policy?.action ?? event.payload?.execution?.decisionAction;

  if (action) {
    return formatDisplayLabel(action);
  }

  return undefined;
}

function getPlaybackCue(
  node: GodViewNodeData,
  event: ReplayEvent | undefined
): { label: string; tone: GodViewNodeData["playbackCueTone"] } | undefined {
  if (!event) {
    return undefined;
  }

  const agentLabel = event.agent ? formatDisplayLabel(event.agent) : undefined;
  const eventImportance = getReplayEventImportance(event);

  if (node.kind === "artifact" && event.eventType === "source_received") {
    return {
      label:
        node.pathState === "neutral" && node.chips?.some((chip) => chip.label === "Host Runtime")
          ? "Host-runtime ingress"
          : "Boundary ingress",
      tone: node.chips?.some((chip) => chip.label === "Host Runtime") ? "runtime" : "neutral"
    };
  }

  if (node.kind === "segment" && event.eventType === "source_segmented") {
    return {
      label: "Context normalized",
      tone: "neutral"
    };
  }

  if (node.kind === "mesh" && event.stage === "security_agent_mesh") {
    return {
      label: agentLabel ? `${agentLabel} pinging control center` : "Agent mesh reacting",
      tone: agentLabel ? "agent" : eventImportance === "critical" ? "critical" : "key"
    };
  }

  if (
    node.kind === "finding" &&
    event.eventType === "finding_emitted" &&
    node.entityRef === `${event.entityType}:${event.entityId}`
  ) {
    return {
      label: agentLabel ? `${agentLabel} signal emitted` : "Finding signal emitted",
      tone: eventImportance === "critical" ? "critical" : "key"
    };
  }

  if (node.kind === "policy" && event.eventType === "policy_decided") {
    const action = event.payload?.policy?.action;

    return {
      label: action ? `${formatDisplayLabel(action)} radiates from control center` : "Control center turning point",
      tone:
        action === "block"
          ? "critical"
          : action === "quarantine"
            ? "key"
            : action === "allow"
              ? "runtime"
              : "neutral"
    };
  }

  if (
    node.kind === "execution" &&
    (event.eventType === "execution_allowed" ||
      event.eventType === "execution_blocked" ||
      event.eventType === "boundary_response_prepared" ||
      event.eventType === "boundary_response_returned")
  ) {
    if (event.payload?.boundary?.forwardingDisposition === "forwarded") {
      return {
        label: "Continues forward",
        tone: "runtime"
      };
    }

    if (event.payload?.boundary?.forwardingDisposition === "withheld") {
      return {
        label:
          event.payload.boundary.returnedResponseKind === "denied_local"
            ? "Stopped at denial boundary"
            : "Diverted into isolation lane",
        tone:
          event.payload.boundary.returnedResponseKind === "denied_local"
            ? "critical"
            : "key"
      };
    }

    return {
      label: "Execution boundary active",
      tone: eventImportance === "critical" ? "critical" : "key"
    };
  }

  if (
    node.kind === "replay" &&
    (event.stage === "observability" || event.eventType === "run_finished")
  ) {
    return {
      label: "Persisted for replay",
      tone: "neutral"
    };
  }

  return undefined;
}

function inferRunContext(
  events: ReplayEvent[],
  sample: GodViewPageProps["sample"]
): RunContextModel {
  const runStarted = events.find((event) => event.eventType === "run_started");
  const sourceEvent = events.find((event) => event.eventType === "source_received");
  const contentRef = sourceEvent?.payload?.source?.contentRef ?? "";
  const summary = runStarted?.summary.toLowerCase() ?? "";
  const isHostRuntimeStyle =
    contentRef.startsWith("openclaw://") || summary.includes("host-runtime boundary run");
  const isDemoFixture =
    contentRef.toLowerCase().includes("fixtures/") || summary.includes("demo boundary run");
  const policyResult = derivePolicyResult(events);
  const boundaryResponse = deriveBoundaryResponse(events);
  const comparisonOutcome =
    !sample && isSampleOutcome(policyResult?.action) ? policyResult.action : undefined;
  const ingressMarker = contentRef.startsWith("openclaw://")
    ? contentRef.split("/").slice(0, 3).join("/")
    : contentRef
      ? normalizeDisplayPath(contentRef)
      : undefined;
  const items: RunContextItem[] = [
    {
      label: "Run Path",
      value: isHostRuntimeStyle
        ? "Host-Runtime Wedge"
        : isDemoFixture
          ? "Demo Fixture"
          : "Local Replay",
      className: "status-neutral",
      tone: isHostRuntimeStyle ? "runtime" : "default",
      showBadge: true,
      description: isHostRuntimeStyle
        ? "Entered through the local host-runtime boundary before the main runtime."
        : isDemoFixture
          ? "Loaded from a local fixture through the same inspection path."
          : "Loaded from persisted local replay events."
    },
    {
      label: "Origin",
      value: isHostRuntimeStyle ? "OpenClaw Local Boundary" : "Local Fixture Input",
      className: "status-neutral",
      tone: isHostRuntimeStyle ? "runtime" : "default",
      showBadge: false,
      description: isHostRuntimeStyle
        ? "This run used the current OpenClaw-style local proxy wedge."
        : "This run came through the local fixture-driven demo path."
    }
  ];

  if (sample) {
    items.unshift({
      label: "Canonical Sample",
      value: sample.outcome,
      className: sampleStatusClass(sample.outcome),
      tone: "sample",
      showBadge: true,
      description: "One of the three canonical allow / quarantine / block comparison runs."
    });
  }

  if (isHostRuntimeStyle) {
    items.push({
      label: "Adapter",
      value: "OpenClaw Local Proxy",
      className: "status-neutral",
      tone: "runtime",
      showBadge: false,
      description: "Current local host-runtime wedge. This is still a narrow proxy experiment."
    });
  }

  if (isHostRuntimeStyle && boundaryResponse?.forwardingDisposition) {
    items.push({
      label: "Boundary Return",
      value:
        boundaryResponse.forwardingDisposition === "forwarded"
          ? "Forwarded"
          : "Withheld",
      className: forwardingStatusClass(
        boundaryResponse.returnedResponseKind ?? boundaryResponse.forwardingDisposition
      ),
      tone: "runtime",
      showBadge: true,
      description:
        boundaryResponse.forwardingDisposition === "forwarded"
          ? "Guardian Mesh allowed passthrough and the proxy forwarded the request to the local upstream."
          : "Guardian Mesh withheld normal passthrough and returned a local guarded or denied boundary response."
    });
  }

  if (ingressMarker) {
    items.push({
      label: "Ingress Marker",
      value: ingressMarker,
      className: "status-neutral",
      tone: isHostRuntimeStyle ? "runtime" : "default",
      showBadge: false,
      description: "Replay-derived source marker for where this run entered Guardian Mesh."
    });
  }

  if (comparisonOutcome) {
    items.push({
      label: "Comparable Sample",
      value: comparisonOutcome,
      className: sampleStatusClass(comparisonOutcome),
      tone: "comparison",
      showBadge: true,
      description: `This run ended on the same outcome category as the canonical ${comparisonOutcome} sample.`
    });
  }

  return {
    items,
    isHostRuntimeStyle,
    isDemoFixture,
    story: sample
      ? `This run is the canonical ${sample.outcome} sample and works as the baseline outcome path for comparison.`
      : isHostRuntimeStyle
        ? boundaryResponse?.forwardingDisposition === "forwarded"
          ? "Host-runtime traffic crossed the local OpenClaw-style proxy wedge, passed boundary inspection, and was forwarded to the local upstream."
          : boundaryResponse?.forwardingDisposition === "withheld"
            ? "Host-runtime traffic crossed the local OpenClaw-style proxy wedge, was held at the boundary, and returned as a guarded or denied local response."
            : comparisonOutcome
          ? `Host-runtime traffic crossed the local OpenClaw-style proxy wedge and landed on the ${comparisonOutcome} outcome track.`
          : "Host-runtime traffic crossed the local OpenClaw-style proxy wedge and was recorded as a replayable security run."
        : isDemoFixture
          ? "This run entered through the local fixture path, which remains the simplest way to inspect the MVP control plane."
          : undefined
  };
}

function getStageZoneSurface(stage: ReplayEvent["stage"]): CSSProperties {
  if (stage === "ingress_gateway") {
    return {
      background:
        "linear-gradient(180deg, rgba(18, 35, 54, 0.32) 0%, rgba(10, 18, 30, 0.08) 100%)",
      borderColor: "rgba(125, 211, 252, 0.12)"
    };
  }

  if (stage === "security_agent_mesh") {
    return {
      background:
        "linear-gradient(180deg, rgba(24, 36, 52, 0.36) 0%, rgba(11, 18, 31, 0.08) 100%)",
      borderColor: "rgba(96, 165, 250, 0.14)"
    };
  }

  if (stage === "policy_coordinator") {
    return {
      background:
        "linear-gradient(180deg, rgba(18, 38, 37, 0.24) 0%, rgba(11, 18, 19, 0.08) 100%)",
      borderColor: "rgba(45, 212, 191, 0.14)"
    };
  }

  if (stage === "execution_boundary") {
    return {
      background:
        "linear-gradient(180deg, rgba(41, 18, 20, 0.3) 0%, rgba(16, 12, 17, 0.1) 100%)",
      borderColor: "rgba(248, 113, 113, 0.12)"
    };
  }

  return {
    background:
      "linear-gradient(180deg, rgba(17, 38, 36, 0.26) 0%, rgba(10, 19, 20, 0.08) 100%)",
    borderColor: "rgba(45, 212, 191, 0.12)"
  };
}

export function GodViewPage({ events, sample }: GodViewPageProps) {
  const canvasShellRef = useRef<HTMLDivElement | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    null
  );
  const [playbackIndex, setPlaybackIndex] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<PlaybackSpeed>(1);
  const [focusMode, setFocusMode] = useState<GodViewFocusMode>("all");
  const [visualMode, setVisualMode] = useState<GodViewVisualMode>("inspector");
  const [viewportOverlayTarget, setViewportOverlayTarget] =
    useState<HTMLElement | null>(null);
  const scene = useMemo(
    () =>
      buildGodViewSceneModel(events, {
        currentEventIndex: playbackIndex,
        focusMode
      }),
    [events, playbackIndex, focusMode]
  );
  const graph = scene.graph;
  const heroScene = useMemo(() => buildGodViewHeroScene(scene), [scene]);
  const runSelectionKey = `${events[0]?.eventId ?? "empty"}:${events.length}`;

  useEffect(() => {
    const defaultNodeId =
      visualMode === "hero"
        ? heroScene.defaultSelectedNodeId ?? graph.defaultSelectedNodeId
        : graph.defaultSelectedNodeId;
    setSelectedNodeId(defaultNodeId ?? null);
  }, [
    runSelectionKey,
    graph.defaultSelectedNodeId,
    heroScene.defaultSelectedNodeId
  ]);

  useEffect(() => {
    const nextTarget = canvasShellRef.current?.querySelector(".react-flow__viewport");
    setViewportOverlayTarget(nextTarget instanceof HTMLElement ? nextTarget : null);
  }, [graph.nodes.length, graph.edges.length, events]);

  useEffect(() => {
    setPlaybackIndex(-1);
    setIsPlaying(false);
    setFocusMode("all");
  }, [events]);

  useEffect(() => {
    if (!isPlaying) {
      return;
    }

    if (events.length === 0 || playbackIndex >= events.length - 1) {
      setIsPlaying(false);
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setPlaybackIndex((currentIndex) => Math.min(currentIndex + 1, events.length - 1));
    }, playbackSpeed === 2 ? 450 : 900);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [events.length, isPlaying, playbackIndex, playbackSpeed]);

  const playbackFrame = scene.playbackFrame;
  const nodeById = new Map(scene.nodes.map((node) => [node.id, node]));
  const runContext = inferRunContext(events, sample);
  const boundaryResponse = deriveBoundaryResponse(events);
  const currentPlaybackEvent = playbackFrame.currentEvent;
  const currentPlaybackImportance = currentPlaybackEvent
    ? getReplayEventImportance(currentPlaybackEvent)
    : "default";
  const currentAgentLabel = currentPlaybackEvent?.agent
    ? formatDisplayLabel(currentPlaybackEvent.agent)
    : undefined;
  const currentFlowLabel = getPlaybackFlowLabel(currentPlaybackEvent);
  const focusModes: GodViewFocusMode[] = runContext.isHostRuntimeStyle
    ? ["all", "runtime", "findings", "policy", "execution"]
    : ["all", "findings", "policy", "execution"];
  const visualModeDescription =
    visualMode === "hero"
      ? "Hero View turns the same replay into a living boundary scene: signals converge on the control center and outcomes resolve spatially."
      : "Inspector View keeps the detailed control-plane graph for node-by-node inspection and replay analysis.";
  const playbackNodes: Node<GodViewNodeData>[] = scene.nodes.map((node) => {
    const isActive = node.data.sceneActivityState === "active";
    const playbackCue = isActive ? getPlaybackCue(node.data, currentPlaybackEvent) : undefined;

    return {
      ...node,
      data: {
        ...node.data,
        playbackCue: playbackCue?.label,
        playbackCueTone: playbackCue?.tone
      }
    };
  });
  const playbackEdges: Edge<GodViewEdgeData>[] = scene.edges.map((edge) => {
    const emphasis = edge.data?.emphasis ?? "main";
    const role = edge.data?.role ?? "continuation";
    const tone = edge.data?.tone ?? "neutral";
    const edgeState = scene.edgeStates[edge.id];
    const activityState = edgeState?.activityState ?? "idle";
    const semanticTags = new Set(edgeState?.semanticTags ?? []);
    const isActive = activityState === "active";
    const isCompleted = activityState === "completed";
    const isVisible = edgeState?.isVisible ?? true;
    const baseStrokeWidth =
      typeof edge.style?.strokeWidth === "number"
        ? edge.style.strokeWidth
        : emphasis === "main"
          ? 3.2
          : 1.7;
    const edgeColor = edgeToneColor(tone);
    const isSupportingReaction = role === "agent_reaction";
    const isSignalFlow = role === "signal";
    const isIsolationFlow = semanticTags.has("isolated") || role === "isolation";
    const isDenialFlow = semanticTags.has("denied") || role === "denial";
    const isAuditLane = semanticTags.has("audit") || role === "audit";
    const isDecisionFlow = role === "decision";
    const isConsequenceLane = isIsolationFlow || isDenialFlow || isAuditLane;
    const isDecisive = edgeState?.isDecisive ?? false;

    return {
      ...edge,
      animated: isActive,
      className: `${edge.className ?? ""} ${isActive ? "god-view-edge-active" : isCompleted ? "god-view-edge-completed" : "god-view-edge-upcoming"}`.trim(),
      style: {
        ...edge.style,
        stroke: edgeColor,
        strokeWidth:
          isSupportingReaction
            ? isActive
              ? baseStrokeWidth + 1.8
              : isCompleted
                ? baseStrokeWidth + 0.8
                : baseStrokeWidth
            : isSignalFlow
              ? isActive
                ? baseStrokeWidth + 1.6
                : isCompleted
                  ? baseStrokeWidth + 0.8
                  : baseStrokeWidth
              : emphasis === "main"
                ? isActive
                  ? baseStrokeWidth + (isDenialFlow ? 3.2 : isConsequenceLane ? 2.9 : 2.4)
                  : isCompleted
                    ? baseStrokeWidth + (isAuditLane ? 0.2 : isConsequenceLane ? 0.6 : 0.8)
                    : baseStrokeWidth
                : isActive
                  ? baseStrokeWidth + 1
                  : baseStrokeWidth,
        opacity:
          (isActive
            ? 1
            : isCompleted
              ? isAuditLane
                ? 0.52
                : emphasis === "main"
                  ? 0.9
                  : 0.66
              : isSupportingReaction
                ? 0.08
                : isSignalFlow
                  ? 0.12
                  : emphasis === "main"
                    ? isConsequenceLane
                      ? 0.16
                      : 0.12
                    : 0.08) * (isVisible ? 1 : 0.22),
        strokeDasharray:
          isDenialFlow
            ? "18 8"
            : isIsolationFlow
              ? "12 8"
              : isSignalFlow
                ? "7 7"
                : isAuditLane || emphasis === "supporting"
                  ? "6 6"
                  : undefined,
        strokeLinecap: "round",
        strokeLinejoin: "round",
        filter: isActive
          ? `drop-shadow(0 0 ${isSupportingReaction ? 5 : isSignalFlow ? 7 : isDenialFlow ? 10 : isDecisionFlow ? 8 : isConsequenceLane ? 8 : 6}px ${edgeColor})`
          : isDecisive
            ? `drop-shadow(0 0 3px ${edgeColor})`
            : isCompleted && emphasis === "main" && !isAuditLane
              ? `drop-shadow(0 0 2px ${edgeColor})`
              : undefined
      }
    };
  });
  const heroNodes = heroScene.nodes.map((node) => {
    const inspectorSource = playbackNodes.find((entry) => entry.id === node.id);

    return inspectorSource
      ? {
          ...node,
          data: {
            ...inspectorSource.data
          }
        }
      : node;
  });
  const heroEdges = heroScene.edges.map((edge) => {
    const inspectorSource = playbackEdges.find((entry) => entry.id === edge.id);

    return inspectorSource
      ? {
          ...edge,
          className: `${inspectorSource.className ?? ""} hero-view-edge`.trim(),
          data: {
            ...inspectorSource.data
          },
          style: {
            ...inspectorSource.style
          },
          animated: inspectorSource.animated
        }
      : { ...edge, className: `${edge.className ?? ""} hero-view-edge`.trim() };
  });
  const renderNodes = visualMode === "hero" ? heroNodes : playbackNodes;
  const renderEdges = visualMode === "hero" ? heroEdges : playbackEdges;
  const selectedNode = renderNodes.find((node) => node.id === selectedNodeId);

  useEffect(() => {
    if (selectedNodeId && renderNodes.some((node) => node.id === selectedNodeId)) {
      return;
    }

    const defaultNodeId =
      visualMode === "hero"
        ? heroScene.defaultSelectedNodeId ?? graph.defaultSelectedNodeId
        : graph.defaultSelectedNodeId;
    setSelectedNodeId(defaultNodeId ?? renderNodes[0]?.id ?? null);
  }, [
    selectedNodeId,
    renderNodes,
    visualMode,
    heroScene.defaultSelectedNodeId,
    graph.defaultSelectedNodeId
  ]);

  const playbackReady = events.length > 0;
  const playbackAtEnd = playbackIndex >= events.length - 1 && events.length > 0;
  const currentBoundaryEventNote = getBoundaryEventNote(currentPlaybackEvent);
  const playbackStageSteps = buildStagePlaybackSteps(events, playbackFrame.currentEventIndex);
  const activeNodeTitles = playbackFrame.activeNodeIds
    .map((nodeId) => nodeById.get(nodeId)?.data.title)
    .filter((title): title is string => Boolean(title));
  const stageViewportZones = stageOrder.map((stage, index) => {
    const stageNode = graph.nodes.find((node) => node.id === `stage-${stage}`);
    const nextStageNode =
      index < stageOrder.length - 1
        ? graph.nodes.find((node) => node.id === `stage-${stageOrder[index + 1]}`)
        : undefined;
    const x = stageNode?.position.x ?? index * 360;
    const nextX = nextStageNode?.position.x;
    const left = index === 0 ? x - 92 : x - 72;
    const right = nextX ? nextX - 48 : x + 338;

    return {
      stage,
      left,
      width: Math.max(250, right - left)
    };
  });
  const policyStageX =
    graph.nodes.find((node) => node.id === "stage-policy_coordinator")?.position.x ?? 760;
  const executionStageX =
    graph.nodes.find((node) => node.id === "stage-execution_boundary")?.position.x ?? 1160;
  const observabilityStageX =
    graph.nodes.find((node) => node.id === "stage-observability")?.position.x ?? 1520;
  const policyNode =
    playbackNodes.find((node) => node.data.kind === "policy") ??
    graph.nodes.find((node) => node.data.kind === "policy");
  const securityReviewNode =
    playbackNodes.find((node) => node.data.kind === "mesh") ??
    graph.nodes.find((node) => node.data.kind === "mesh");
  const findingNodes = playbackNodes.filter(
    (node) => node.data.kind === "finding" && node.id !== "finding-none"
  );
  const executionNode =
    playbackNodes.find((node) => node.data.kind === "execution") ??
    graph.nodes.find((node) => node.data.kind === "execution");
  const replayNode =
    playbackNodes.find((node) => node.data.kind === "replay") ??
    graph.nodes.find((node) => node.data.kind === "replay");
  const policyNodeX = policyNode?.position.x ?? policyStageX + 16;
  const policyNodeY = policyNode?.position.y ?? 314;
  const securityReviewNodeX =
    securityReviewNode?.position.x ??
    (graph.nodes.find((node) => node.data.kind === "mesh")?.position.x ?? 376);
  const securityReviewNodeY =
    securityReviewNode?.position.y ??
    (graph.nodes.find((node) => node.data.kind === "mesh")?.position.y ?? 314);
  const executionNodeX = executionNode?.position.x ?? executionStageX + 16;
  const executionNodeY = executionNode?.position.y ?? 314;
  const replayNodeX = replayNode?.position.x ?? observabilityStageX + 16;
  const replayNodeY = replayNode?.position.y ?? 314;
  const findingLeft =
    findingNodes.length > 0
      ? Math.min(...findingNodes.map((node) => node.position.x))
      : securityReviewNodeX + 180;
  const findingTop =
    findingNodes.length > 0
      ? Math.min(...findingNodes.map((node) => node.position.y))
      : securityReviewNodeY - 120;
  const findingRight =
    findingNodes.length > 0
      ? Math.max(...findingNodes.map((node) => node.position.x + 236))
      : securityReviewNodeX + 420;
  const findingBottom =
    findingNodes.length > 0
      ? Math.max(...findingNodes.map((node) => node.position.y + 144))
      : securityReviewNodeY + 220;
  const securityFieldTone =
    currentPlaybackEvent?.stage === "security_agent_mesh"
      ? 0.98
      : findingNodes.length > 0
        ? 0.56
        : 0.2;
  const policyControlTone =
    currentPlaybackEvent?.stage === "policy_coordinator"
      ? 1
      : policyNode
        ? 0.72
        : 0.24;
  const executionPathState = executionNode?.data.pathState ?? "neutral";
  const replayPathState = replayNode?.data.pathState ?? "neutral";
  const continuationLaneTone =
    executionPathState === "continuation" ? 0.98 : replayPathState === "continuation" ? 0.52 : 0.18;
  const isolationLaneTone = executionPathState === "isolated" ? 0.98 : 0.16;
  const denialLaneTone = executionPathState === "denied" ? 1 : 0.1;
  const auditLaneTone = replayPathState === "audit" ? 0.96 : 0.18;
  const heroArtifactNode = heroNodes.find((node) => node.data.kind === "artifact");
  const heroSegmentNode = heroNodes.find((node) => node.data.kind === "segment");
  const heroMeshNode = heroNodes.find((node) => node.data.kind === "mesh");
  const heroPolicyNode = heroNodes.find((node) => node.data.kind === "policy");
  const heroExecutionNode = heroNodes.find((node) => node.data.kind === "execution");
  const heroReplayNode = heroNodes.find((node) => node.data.kind === "replay");
  const heroFindingNodes = heroNodes.filter(
    (node) => node.data.kind === "finding" && node.id !== "finding-none"
  );
  const heroArtifactX = heroArtifactNode?.position.x ?? 72;
  const heroArtifactY = heroArtifactNode?.position.y ?? 256;
  const heroSegmentX = heroSegmentNode?.position.x ?? 258;
  const heroSegmentY = heroSegmentNode?.position.y ?? 256;
  const heroMeshX = heroMeshNode?.position.x ?? 528;
  const heroMeshY = heroMeshNode?.position.y ?? 236;
  const heroPolicyX = heroPolicyNode?.position.x ?? 894;
  const heroPolicyY = heroPolicyNode?.position.y ?? 218;
  const heroExecutionX = heroExecutionNode?.position.x ?? 1228;
  const heroExecutionY = heroExecutionNode?.position.y ?? 198;
  const heroReplayX = heroReplayNode?.position.x ?? 1512;
  const heroReplayY = heroReplayNode?.position.y ?? 198;
  const heroFindingLeft =
    heroFindingNodes.length > 0
      ? Math.min(...heroFindingNodes.map((node) => node.position.x))
      : heroMeshX - 84;
  const heroFindingTop =
    heroFindingNodes.length > 0
      ? Math.min(...heroFindingNodes.map((node) => node.position.y))
      : heroMeshY - 124;
  const heroFindingRight =
    heroFindingNodes.length > 0
      ? Math.max(...heroFindingNodes.map((node) => node.position.x + 236))
      : heroMeshX + 312;
  const heroFindingBottom =
    heroFindingNodes.length > 0
      ? Math.max(...heroFindingNodes.map((node) => node.position.y + 144))
      : heroMeshY + 176;
  const heroReactionTone =
    currentPlaybackEvent?.stage === "security_agent_mesh"
      ? 1
      : heroFindingNodes.length > 0
        ? 0.6
        : 0.24;
  const heroControlTone =
    currentPlaybackEvent?.stage === "policy_coordinator"
      ? 1
      : heroPolicyNode
        ? 0.72
        : 0.22;
  const heroExecutionPathState = heroExecutionNode?.data.pathState ?? "continuation";
  const heroReplayAuditTone =
    heroReplayNode?.data.sceneTags?.includes("audit") || heroReplayNode?.data.pathState === "audit"
      ? 1
      : 0.32;
  const heroContinuationTone =
    heroExecutionPathState === "continuation" ? 1 : heroReplayNode?.data.pathState === "continuation" ? 0.5 : 0.16;
  const heroIsolationTone =
    heroExecutionPathState === "isolated" ? 1 : 0.14;
  const heroDenialTone = heroExecutionPathState === "denied" ? 1 : 0.1;
  const heroIngressLeft = heroArtifactX - 86;
  const heroIngressTop = Math.min(heroArtifactY, heroSegmentY) - 86;
  const heroIngressWidth = Math.max(340, heroSegmentX - heroArtifactX + 340);
  const heroReactionLeft = Math.min(heroMeshX - 110, heroFindingLeft - 54);
  const heroReactionTop = Math.min(heroMeshY - 108, heroFindingTop - 42);
  const heroReactionWidth = Math.max(398, heroFindingRight - heroReactionLeft + 34);
  const heroReactionHeight = Math.max(320, heroFindingBottom - heroReactionTop + 30);
  const heroControlLeft = heroPolicyX - 92;
  const heroControlTop = heroPolicyY - 94;
  const heroContinuationLeft = heroPolicyX + 122;
  const heroContinuationTop = heroPolicyY - 54;
  const heroContinuationWidth = Math.max(304, heroReplayX - heroPolicyX - 42);
  const heroIsolationLeft = heroPolicyX + 96;
  const heroIsolationTop = heroExecutionY - 72;
  const heroIsolationWidth = Math.max(334, heroReplayX - heroPolicyX + 18);
  const heroIsolationHeight = Math.max(176, heroReplayY - heroExecutionY + 190);
  const heroDenialLeft = heroExecutionX - 94;
  const heroDenialTop = heroExecutionY - 102;
  const heroAuditLeft = heroExecutionX + 160;
  const heroAuditTop = heroReplayY - 80;
  const heroAuditWidth = Math.max(320, heroReplayX - heroExecutionX + 260);

  const handlePlayPause = () => {
    if (!playbackReady) {
      return;
    }

    if (isPlaying) {
      setIsPlaying(false);
      return;
    }

    if (playbackIndex < 0 || playbackAtEnd) {
      setPlaybackIndex(0);
    }

    setIsPlaying(true);
  };

  const handleReset = () => {
    setIsPlaying(false);
    setPlaybackIndex(-1);
  };

  const handleStepForward = () => {
    if (!playbackReady) {
      return;
    }

    setIsPlaying(false);
    setPlaybackIndex((currentIndex) => Math.min(currentIndex + 1, events.length - 1));
  };

  const handleNodeClick = (
    _event: ReactMouseEvent,
    node: Node<GodViewNodeData>
  ) => {
    setSelectedNodeId(node.id);
  };

  return (
    <section style={styles.panel}>
      <h2 style={styles.title}>God View Boundary Map</h2>
      <p style={styles.intro}>
        Replay-driven map of how untrusted context crossed the Guardian Mesh
        security boundary, triggered review, and produced the final outcome.
      </p>

      {graph.nodes.length === 0 ? (
        <p>
          No replay graph available yet. Select a recorded run from the sample
          set or replay library to inspect the boundary path.
        </p>
      ) : (
        <>
          <div style={styles.contextStrip}>
            {runContext.items.map((item) => (
              <div
                key={`${item.label}-${item.value}`}
                style={{ ...styles.contextCard, ...getContextCardStyle(item) }}
              >
                <span style={styles.kicker}>{item.label}</span>
                <div style={styles.contextCardValue}>
                  <strong>{item.value}</strong>
                  {item.showBadge ? (
                    <span className={`status-badge ${item.className}`}>{item.value}</span>
                  ) : null}
                </div>
                {item.description ? (
                  <span style={styles.contextCardDescription}>{item.description}</span>
                ) : null}
              </div>
            ))}
          </div>
          {runContext.story ? (
            <p style={styles.contextStory}>{runContext.story}</p>
          ) : null}

          <div style={styles.playbackShell}>
            <div style={styles.playbackControls}>
              <button
                type="button"
                onClick={handlePlayPause}
                style={styles.controlButton}
                disabled={!playbackReady}
              >
                {isPlaying ? "Pause" : playbackAtEnd ? "Replay" : "Play"}
              </button>
              <button
                type="button"
                onClick={handleReset}
                style={styles.controlButtonSecondary}
                disabled={!playbackReady}
              >
                Reset
              </button>
              <button
                type="button"
                onClick={handleStepForward}
                style={styles.controlButtonSecondary}
                disabled={!playbackReady || playbackAtEnd}
              >
                Step Forward
              </button>
              <label style={styles.speedLabel}>
                <span>Speed</span>
                <select
                  value={playbackSpeed}
                  onChange={(event) =>
                    setPlaybackSpeed(Number(event.target.value) as PlaybackSpeed)
                  }
                  style={styles.speedSelect}
                >
                  <option value={1}>1x</option>
                  <option value={2}>2x</option>
                </select>
              </label>
            </div>

            <div style={styles.focusControls}>
              <span style={styles.kicker}>Focus Lens</span>
              {focusModes.map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setFocusMode(mode)}
                  style={mode === focusMode ? styles.focusButtonActive : styles.focusButton}
                >
                  {mode === "all"
                    ? "All"
                    : mode === "runtime"
                      ? "Runtime Path"
                      : mode === "findings"
                        ? "Findings Only"
                        : mode === "policy"
                          ? "Policy Only"
                  : "Execution Only"}
                </button>
              ))}
            </div>

            <div style={styles.viewControls}>
              <div style={styles.viewControlsHeader}>
                <span style={styles.kicker}>View Mode</span>
                <span style={styles.viewModeHint}>{visualModeDescription}</span>
              </div>
              <div style={styles.viewControlsButtons}>
                <button
                  type="button"
                  onClick={() => setVisualMode("inspector")}
                  style={
                    visualMode === "inspector"
                      ? styles.viewModeButtonActive
                      : styles.viewModeButton
                  }
                >
                  Inspector View
                </button>
                <button
                  type="button"
                  onClick={() => setVisualMode("hero")}
                  style={
                    visualMode === "hero"
                      ? styles.viewModeButtonActive
                      : styles.viewModeButton
                  }
                >
                  Hero View
                </button>
              </div>
            </div>

            <div style={styles.playbackStatus}>
              <span style={styles.kicker}>Playback</span>
              {currentPlaybackEvent ? (
                <>
                  <div style={styles.playbackHeader}>
                    <strong style={styles.playbackHeading}>
                      Event {playbackFrame.currentEventIndex + 1} of {events.length}
                    </strong>
                    <div style={styles.playbackBadgeRow}>
                      {currentPlaybackEvent?.payload?.boundary?.forwardingDisposition ? (
                        <span
                          className={`status-badge ${forwardingStatusClass(currentPlaybackEvent.payload.boundary.forwardingDisposition)}`}
                        >
                          {formatDisplayLabel(currentPlaybackEvent.payload.boundary.forwardingDisposition)}
                        </span>
                      ) : null}
                      {currentPlaybackEvent?.payload?.boundary?.returnedResponseKind ? (
                        <span
                          className={`status-badge ${forwardingStatusClass(currentPlaybackEvent.payload.boundary.returnedResponseKind)}`}
                        >
                          {formatDisplayLabel(currentPlaybackEvent.payload.boundary.returnedResponseKind)}
                        </span>
                      ) : null}
                      {isTurningPointEvent(currentPlaybackEvent) ? (
                        <span
                          className={`status-badge ${currentPlaybackImportance === "critical" ? "status-block" : "status-neutral"}`}
                        >
                          Turning Point
                        </span>
                      ) : null}
                      {currentPlaybackImportance !== "default" ? (
                        <span
                          className={`status-badge ${currentPlaybackImportance === "critical" ? "status-block" : "status-neutral"}`}
                        >
                          {currentPlaybackImportance === "critical" ? "Critical" : "Key"}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <div style={styles.playbackStatGrid}>
                    <div style={styles.playbackStatCard}>
                      <span style={styles.detailLabel}>Current Step</span>
                      <strong>{playbackFrame.currentEventIndex + 1}</strong>
                    </div>
                    <div style={styles.playbackStatCard}>
                      <span style={styles.detailLabel}>Stage</span>
                      <strong>{formatStageLabel(currentPlaybackEvent.stage)}</strong>
                    </div>
                    <div style={styles.playbackStatCard}>
                      <span style={styles.detailLabel}>Event Type</span>
                      <strong>{formatReplayEventTypeLabel(currentPlaybackEvent.eventType)}</strong>
                    </div>
                    <div style={styles.playbackStatCard}>
                      <span style={styles.detailLabel}>Agent / Flow</span>
                      <strong>
                        {currentAgentLabel ??
                          currentFlowLabel ??
                          (currentPlaybackEvent.stage === "security_agent_mesh"
                            ? "Security Review"
                            : "No agent cue")}
                      </strong>
                    </div>
                    <div style={styles.playbackStatCard}>
                      <span style={styles.detailLabel}>Active Nodes</span>
                      <strong>
                        {activeNodeTitles.length > 0 ? activeNodeTitles.join(", ") : "None"}
                      </strong>
                    </div>
                  </div>
                  <div style={styles.playbackMeta}>
                    <span>{currentPlaybackEvent.timestamp}</span>
                    {currentPlaybackEvent.agent ? (
                      <span className="god-view-chip god-view-chip-agent">
                        {currentAgentLabel}
                      </span>
                    ) : null}
                    {currentFlowLabel ? (
                      <span
                        className={`status-badge ${flowStatusClass(
                          currentPlaybackEvent.payload?.boundary?.forwardingDisposition ??
                            currentPlaybackEvent.payload?.policy?.action ??
                            currentPlaybackEvent.payload?.execution?.decisionAction
                        )}`}
                      >
                        {currentFlowLabel}
                      </span>
                    ) : null}
                  </div>
                  <div style={styles.stageStepRow}>
                    {playbackStageSteps.map((step) => (
                      <div
                        key={step.stage}
                        style={{ ...styles.stageStep, ...getStageStepStyle(step.state) }}
                      >
                        <span style={styles.stageStepLabel}>{step.label}</span>
                      </div>
                    ))}
                  </div>
                  <div style={styles.playbackSummaryBlock}>
                    <span style={styles.detailLabel}>Current Boundary Event</span>
                    <p style={styles.playbackSummary}>{currentPlaybackEvent.summary}</p>
                    {currentBoundaryEventNote ? (
                      <p style={styles.playbackSummaryNote}>{currentBoundaryEventNote}</p>
                    ) : null}
                  </div>
                </>
              ) : (
                <>
                  <strong style={styles.playbackHeading}>Ready to Replay the Boundary Path</strong>
                  <div style={styles.stageStepRow}>
                    {playbackStageSteps.map((step) => (
                      <div
                        key={step.stage}
                        style={{ ...styles.stageStep, ...getStageStepStyle(step.state) }}
                      >
                        <span style={styles.stageStepLabel}>{step.label}</span>
                      </div>
                    ))}
                  </div>
                  <p style={styles.playbackSummary}>
                    Press play or step forward to watch {events.length} replay event(s)
                    move through the control plane and reveal the key turning points.
                  </p>
                </>
              )}
            </div>
          </div>

          <div style={styles.layout}>
            <div ref={canvasShellRef} style={styles.canvasShell}>
              <div style={styles.canvasBackdrop} />
              <div style={styles.canvasGlowLeft} />
              <div style={styles.canvasGlowRight} />
              <div style={styles.progressTrack}>
                <div
                  style={{
                    ...styles.progressFill,
                    width: `${playbackFrame.progress * 100}%`
                  }}
                />
              </div>
              <ReactFlow
                nodes={renderNodes}
                edges={renderEdges}
                nodeTypes={visualMode === "hero" ? heroNodeTypes : nodeTypes}
                style={
                  visualMode === "hero" ? styles.flowSurfaceHero : styles.flowSurface
                }
                fitView
                fitViewOptions={{ padding: visualMode === "hero" ? 0.18 : 0.1 }}
                minZoom={0.4}
                maxZoom={1.4}
                panOnDrag
                nodesDraggable={false}
                nodesConnectable={false}
                elementsSelectable
                onNodeClick={handleNodeClick}
              >
                {visualMode === "inspector" ? (
                  <Background color="rgba(148, 163, 184, 0.15)" gap={22} />
                ) : null}
                <Controls
                  showInteractive={false}
                  style={
                    visualMode === "hero" ? styles.flowControlsHero : styles.flowControls
                  }
                />
              </ReactFlow>
              {viewportOverlayTarget && visualMode === "inspector"
                ? createPortal(
                    <div style={styles.stageZoneLayer}>
                      {stageViewportZones.map((zone) => (
                        <div
                          key={zone.stage}
                          style={{
                            ...styles.stageZone,
                            ...getStageZoneSurface(zone.stage),
                            left: `${zone.left}px`,
                            width: `${zone.width}px`
                          }}
                        >
                          <div style={styles.stageZoneHeader}>
                            <span style={styles.stageZoneTitle}>
                              {stageZoneMeta[zone.stage].title}
                            </span>
                            <span style={styles.stageZoneHint}>
                              {stageZoneMeta[zone.stage].hint}
                            </span>
                          </div>
                        </div>
                      ))}
                      <div
                        style={{
                          ...styles.securityReactionField,
                          left: `${securityReviewNodeX - 54}px`,
                          top: `${Math.min(securityReviewNodeY - 66, findingTop - 28)}px`,
                          width: `${Math.max(356, findingRight - securityReviewNodeX + 38)}px`,
                          height: `${Math.max(260, findingBottom - Math.min(securityReviewNodeY - 66, findingTop - 28) + 36)}px`,
                          opacity: securityFieldTone
                        }}
                      />
                      <div
                        style={{
                          ...styles.policyControlSurface,
                          left: `${policyNodeX - 44}px`,
                          top: `${policyNodeY - 58}px`,
                          opacity: policyControlTone
                        }}
                      />
                      <div
                        style={{
                          ...styles.policyControlCore,
                          left: `${policyNodeX + 72}px`,
                          top: `${policyNodeY + 20}px`,
                          opacity: policyControlTone
                        }}
                      />
                      <div
                        style={{
                          ...styles.continuationLaneSurface,
                          left: `${policyNodeX + 126}px`,
                          top: `${policyNodeY - 70}px`,
                          width: `${Math.max(290, replayNodeX - policyNodeX - 12)}px`,
                          opacity: continuationLaneTone
                        }}
                      />
                      <div
                        style={{
                          ...styles.isolationLaneSurface,
                          left: `${policyNodeX + 120}px`,
                          top: `${executionNodeY - 64}px`,
                          width: `${Math.max(290, replayNodeX - policyNodeX + 24)}px`,
                          height: `${Math.max(128, replayNodeY - executionNodeY + 146)}px`,
                          opacity: isolationLaneTone
                        }}
                      />
                      <div
                        style={{
                          ...styles.denialBoundarySurface,
                          left: `${executionNodeX - 72}px`,
                          top: `${executionNodeY - 88}px`,
                          opacity: denialLaneTone
                        }}
                      />
                      <div
                        style={{
                          ...styles.auditLaneSurface,
                          left: `${executionNodeX + 180}px`,
                          top: `${replayNodeY - 70}px`,
                          width: `${Math.max(260, observabilityStageX - executionStageX + 280)}px`,
                          opacity: auditLaneTone
                        }}
                      />
                      <div
                        style={{
                          ...styles.securityFieldHint,
                          left: `${securityReviewNodeX + 24}px`,
                          top: `${Math.min(securityReviewNodeY - 82, findingTop - 44)}px`,
                          opacity: securityFieldTone
                        }}
                      >
                        Agent reaction field
                      </div>
                      <div
                        style={{
                          ...styles.policyControlHint,
                          left: `${policyNodeX + 32}px`,
                          top: `${policyNodeY - 76}px`,
                          opacity: policyControlTone
                        }}
                      >
                        Control center
                      </div>
                      <div
                        style={{
                          ...styles.continuationLaneHint,
                          left: `${executionStageX + 214}px`,
                          top: `${policyNodeY - 58}px`,
                          opacity: continuationLaneTone
                        }}
                      >
                        Normal continuation
                      </div>
                      <div
                        style={{
                          ...styles.isolationLaneHint,
                          left: `${policyNodeX + 210}px`,
                          top: `${executionNodeY - 44}px`,
                          opacity: isolationLaneTone
                        }}
                      >
                        Isolation lane
                      </div>
                      <div
                        style={{
                          ...styles.denialBoundaryHint,
                          left: `${executionNodeX + 40}px`,
                          top: `${executionNodeY - 102}px`,
                          opacity: denialLaneTone
                        }}
                      >
                        Denial boundary
                      </div>
                      <div
                        style={{
                          ...styles.auditLaneHint,
                          left: `${observabilityStageX - 26}px`,
                          top: `${replayNodeY - 52}px`,
                          opacity: auditLaneTone
                        }}
                      >
                        Audit consequence layer
                      </div>
                    </div>,
                    viewportOverlayTarget
                  )
                : null}
              {viewportOverlayTarget && visualMode === "hero"
                ? createPortal(
                    <div style={styles.heroSceneLayer}>
                      <div
                        style={{
                          ...styles.heroIngressField,
                          left: `${heroIngressLeft}px`,
                          top: `${heroIngressTop}px`,
                          width: `${heroIngressWidth}px`
                        }}
                      />
                      <div
                        style={{
                          ...styles.heroReactionSurface,
                          left: `${heroReactionLeft}px`,
                          top: `${heroReactionTop}px`,
                          width: `${heroReactionWidth}px`,
                          height: `${heroReactionHeight}px`,
                          opacity: heroReactionTone
                        }}
                      />
                      <div
                        style={{
                          ...styles.heroControlSurface,
                          left: `${heroControlLeft}px`,
                          top: `${heroControlTop}px`,
                          opacity: heroControlTone
                        }}
                      />
                      <div
                        style={{
                          ...styles.heroContinuationSurface,
                          left: `${heroContinuationLeft}px`,
                          top: `${heroContinuationTop}px`,
                          width: `${heroContinuationWidth}px`,
                          opacity: heroContinuationTone
                        }}
                      />
                      <div
                        style={{
                          ...styles.heroIsolationSurface,
                          left: `${heroIsolationLeft}px`,
                          top: `${heroIsolationTop}px`,
                          width: `${heroIsolationWidth}px`,
                          height: `${heroIsolationHeight}px`,
                          opacity: heroIsolationTone
                        }}
                      />
                      <div
                        style={{
                          ...styles.heroDenialSurface,
                          left: `${heroDenialLeft}px`,
                          top: `${heroDenialTop}px`,
                          opacity: heroDenialTone
                        }}
                      />
                      <div
                        style={{
                          ...styles.heroAuditSurface,
                          left: `${heroAuditLeft}px`,
                          top: `${heroAuditTop}px`,
                          width: `${heroAuditWidth}px`,
                          opacity: heroReplayAuditTone
                        }}
                      />
                      <div
                        style={{
                          ...styles.heroZoneLabel,
                          ...styles.heroZoneLabelIngress,
                          left: `${heroIngressLeft + 18}px`,
                          top: `${heroIngressTop + 18}px`
                        }}
                      >
                        Boundary ingress
                      </div>
                      <div
                        style={{
                          ...styles.heroZoneLabel,
                          ...styles.heroZoneLabelReview,
                          left: `${heroReactionLeft + 24}px`,
                          top: `${heroReactionTop + 18}px`,
                          opacity: heroReactionTone
                        }}
                      >
                        Agent reaction field
                      </div>
                      <div
                        style={{
                          ...styles.heroZoneLabel,
                          ...styles.heroZoneLabelPolicy,
                          left: `${heroControlLeft + 44}px`,
                          top: `${heroControlTop + 20}px`,
                          opacity: heroControlTone
                        }}
                      >
                        Control center
                      </div>
                      <div
                        style={{
                          ...styles.heroZoneLabel,
                          ...styles.heroZoneLabelContinuation,
                          left: `${heroContinuationLeft + 168}px`,
                          top: `${heroContinuationTop + 14}px`,
                          opacity: heroContinuationTone
                        }}
                      >
                        Continuation lane
                      </div>
                      <div
                        style={{
                          ...styles.heroZoneLabel,
                          ...styles.heroZoneLabelIsolation,
                          left: `${heroIsolationLeft + 124}px`,
                          top: `${heroIsolationTop + 14}px`,
                          opacity: heroIsolationTone
                        }}
                      >
                        Isolation field
                      </div>
                      <div
                        style={{
                          ...styles.heroZoneLabel,
                          ...styles.heroZoneLabelDenial,
                          left: `${heroDenialLeft + 40}px`,
                          top: `${heroDenialTop + 16}px`,
                          opacity: heroDenialTone
                        }}
                      >
                        Denial boundary
                      </div>
                      <div
                        style={{
                          ...styles.heroZoneLabel,
                          ...styles.heroZoneLabelAudit,
                          left: `${heroAuditLeft + 134}px`,
                          top: `${heroAuditTop + 16}px`,
                          opacity: heroReplayAuditTone
                        }}
                      >
                        Audit persistence
                      </div>
                      {heroScene.activeSignal ? (
                        <div
                          className={`hero-view-signal hero-view-signal-${heroScene.activeSignal.tone}`}
                          style={{
                            left: `${heroScene.activeSignal.x}px`,
                            top: `${heroScene.activeSignal.y}px`
                          }}
                        >
                          <div className="hero-view-signal-halo" />
                          <div className="hero-view-signal-core" />
                          <div className="hero-view-signal-label">
                            {heroScene.activeSignal.label}
                          </div>
                        </div>
                      ) : null}
                    </div>,
                    viewportOverlayTarget
                  )
                : null}
            </div>

            <aside style={styles.detailPanel}>
              <h3 style={styles.detailTitle}>Boundary Detail</h3>
              {selectedNode ? (
                <div style={styles.detailCard}>
                  <div style={styles.detailHeader}>
                    <div style={styles.detailHeaderText}>
                      <span style={styles.kicker}>Title</span>
                      <strong style={styles.detailHeading}>{selectedNode.data.title}</strong>
                    </div>
                    <div style={styles.detailBadgeRow}>
                      {selectedNode.data.playbackState === "active" ? (
                        <span style={styles.currentEventBadge}>Active Now</span>
                      ) : null}
                      {selectedNode.data.playbackState === "completed" ? (
                        <span className="status-badge status-neutral">Completed Path</span>
                      ) : null}
                      {selectedNode.data.playbackState === "future" ? (
                        <span className="status-badge status-neutral">Upcoming</span>
                      ) : null}
                      <span className="status-badge status-neutral">
                        {formatGodViewKind(selectedNode.data.kind)}
                      </span>
                      {selectedNode.data.severity ? (
                        <span
                          className={`severity-badge severity-${selectedNode.data.severity}`}
                        >
                          {selectedNode.data.severity}
                        </span>
                      ) : null}
                      <span
                        className={`status-badge ${sampleStatusClass(selectedNode.data.status)}`}
                      >
                        {formatGodViewStatus(selectedNode.data.status)}
                      </span>
                    </div>
                    {selectedNode.data.chips && selectedNode.data.chips.length > 0 ? (
                      <div style={styles.detailChipRow}>
                        {selectedNode.data.chips.map((chip) => (
                          <span
                            key={`${chip.tone}-${chip.label}`}
                            className={`god-view-chip god-view-chip-${chip.tone}`}
                          >
                            {chip.label}
                          </span>
                        ))}
                      </div>
                    ) : null}
                    {selectedNode.data.playbackCue ? (
                      <div style={styles.liveCueCard}>
                        <span style={styles.detailLabel}>Live Cue</span>
                        <div style={styles.detailChipRow}>
                          <span
                            className={`god-view-chip god-view-chip-${selectedNode.data.playbackCueTone ?? "neutral"}`}
                          >
                            {selectedNode.data.playbackCue}
                          </span>
                        </div>
                      </div>
                    ) : null}
                  </div>

                  <div style={styles.detailSection}>
                    <span style={styles.detailLabel}>Boundary Summary</span>
                    <p style={styles.detailText}>{selectedNode.data.summary}</p>
                    {selectedNode.data.kind === "execution" && boundaryResponse ? (
                      <div style={styles.boundaryExplainRow}>
                        {boundaryResponse.requestDisposition ? (
                          <span
                            className={`status-badge ${sampleStatusClass(boundaryResponse.requestDisposition)}`}
                          >
                            {formatDisplayLabel(boundaryResponse.requestDisposition)}
                          </span>
                        ) : null}
                        {boundaryResponse.forwardingDisposition ? (
                          <span
                            className={`status-badge ${forwardingStatusClass(boundaryResponse.forwardingDisposition)}`}
                          >
                            {formatDisplayLabel(boundaryResponse.forwardingDisposition)}
                          </span>
                        ) : null}
                        {boundaryResponse.returnedResponseKind ? (
                          <span
                            className={`status-badge ${forwardingStatusClass(boundaryResponse.returnedResponseKind)}`}
                          >
                            {formatDisplayLabel(boundaryResponse.returnedResponseKind)}
                          </span>
                        ) : null}
                      </div>
                    ) : null}
                  </div>

                  <div style={styles.detailSection}>
                    <span style={styles.detailLabel}>Kind</span>
                    <span style={styles.detailValue}>
                      {formatGodViewKind(selectedNode.data.kind)}
                    </span>
                  </div>

                  <div style={styles.detailSection}>
                    <span style={styles.detailLabel}>Status</span>
                    <span style={styles.detailValue}>
                      {formatGodViewStatus(selectedNode.data.status)}
                    </span>
                  </div>

                  {selectedNode.data.entityRef ? (
                    <div style={styles.detailSection}>
                      <span style={styles.detailLabel}>Entity</span>
                      <code style={styles.entityCode}>{selectedNode.data.entityRef}</code>
                    </div>
                  ) : null}

                  {selectedNode.data.metadata && selectedNode.data.metadata.length > 0 ? (
                    <div style={styles.detailSection}>
                      <span style={styles.detailLabel}>Quick Facts</span>
                      <div style={styles.metadataGrid}>
                        {selectedNode.data.metadata.map((entry) => (
                          <div key={`${entry.label}-${entry.value}`} style={styles.metadataCard}>
                            <span style={styles.metadataLabel}>{entry.label}</span>
                            <span style={styles.metadataValue}>{entry.value}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {selectedNode.data.detailSections?.map((section) => (
                    <div
                      key={section.title}
                      style={{
                        ...styles.detailSection,
                        ...(isOriginTraceSection(section.title)
                          ? styles.originTraceSection
                          : {})
                      }}
                    >
                      <div style={styles.detailSectionHeader}>
                        <span style={styles.detailLabel}>{section.title}</span>
                        {isOriginTraceSection(section.title) ? (
                          <span className="god-view-chip god-view-chip-runtime">
                            Source of Harm
                          </span>
                        ) : null}
                      </div>
                      {isOriginTraceSection(section.title) ? (
                        <p style={styles.originTraceHint}>
                          Immediate source, carrier, and ingress path for the
                          suspicious content behind this node.
                        </p>
                      ) : null}
                      <div style={styles.metadataGrid}>
                        {section.items.map((entry) => (
                          <div
                            key={`${section.title}-${entry.label}-${entry.value}`}
                            style={styles.metadataCard}
                          >
                            <span style={styles.metadataLabel}>{entry.label}</span>
                            <span style={styles.metadataValue}>{entry.value}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}

                  {selectedNode.data.detail ? (
                    <div style={styles.detailSection}>
                      <span style={styles.detailLabel}>Inspection Note</span>
                      <p style={styles.detailTextMuted}>{selectedNode.data.detail}</p>
                    </div>
                  ) : null}

                  <div style={styles.detailEvents}>
                    <div style={styles.detailEventsHeader}>
                      <strong>Related Replay Events</strong>
                      <span style={styles.eventCount}>
                        {selectedNode.data.relatedEvents.length}
                      </span>
                    </div>
                    {selectedNode.data.relatedEvents.length === 0 ? (
                      <span>No related replay events.</span>
                    ) : (
                      selectedNode.data.relatedEvents.map((event) => (
                        <div
                          key={event.eventId}
                          style={{
                            ...styles.eventCard,
                            ...getEventCardStyle(event, currentPlaybackEvent?.eventId)
                          }}
                        >
                          <div style={styles.eventBadgeRow}>
                            {event.eventId === currentPlaybackEvent?.eventId ? (
                              <span style={styles.currentEventBadge}>Current Playback Event</span>
                            ) : null}
                            {event.eventType === "boundary_response_prepared" ? (
                              <span className="status-badge status-neutral">Prepared</span>
                            ) : null}
                            {event.eventType === "boundary_response_returned" ? (
                              <span className="status-badge status-neutral">Returned</span>
                            ) : null}
                            <span className="status-badge status-neutral">
                              {formatStageLabel(event.stage)}
                            </span>
                            {event.payload?.boundary?.forwardingDisposition ? (
                              <span
                                className={`status-badge ${forwardingStatusClass(event.payload.boundary.forwardingDisposition)}`}
                              >
                                {formatDisplayLabel(event.payload.boundary.forwardingDisposition)}
                              </span>
                            ) : null}
                            {event.agent ? (
                              <span className="god-view-chip god-view-chip-agent">
                                {formatDisplayLabel(event.agent)}
                              </span>
                            ) : null}
                            {getReplayEventImportance(event) === "critical" ? (
                              <span className="status-badge status-block">Critical</span>
                            ) : null}
                            {getReplayEventImportance(event) === "key" ? (
                              <span className="status-badge status-neutral">Key</span>
                            ) : null}
                          </div>
                          <div style={styles.eventCardHeader}>
                            <strong style={styles.eventType}>
                              {formatReplayEventTypeLabel(event.eventType)}
                            </strong>
                            <span style={styles.eventTimestamp}>{event.timestamp}</span>
                          </div>
                          <code style={styles.eventEntityRef}>
                            {formatGodViewEventRef(event)}
                          </code>
                          <span style={styles.eventSummary}>{event.summary}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              ) : (
                <p>
                  Click a node to inspect origin trace, policy decision, execution
                  boundary context, and related replay events.
                </p>
              )}
            </aside>
          </div>
        </>
      )}
    </section>
  );
}

const styles: Record<string, CSSProperties> = {
  panel: {
    padding: "18px",
    border: "1px solid rgba(71, 85, 105, 0.28)",
    borderRadius: "24px",
    background:
      "linear-gradient(180deg, rgba(11, 17, 27, 0.98) 0%, rgba(7, 12, 20, 1) 100%)",
    boxShadow:
      "0 28px 60px rgba(2, 6, 23, 0.36), inset 0 1px 0 rgba(255, 255, 255, 0.03)",
    color: "#f8fafc"
  },
  title: {
    margin: "0 0 12px 0",
    fontSize: "18px",
    color: "#f8fafc"
  },
  intro: {
    margin: 0,
    color: "#9fb0c2"
  },
  contextStrip: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: "12px",
    marginTop: "12px"
  },
  contextCard: {
    display: "grid",
    gap: "6px",
    padding: "13px 14px",
    border: "1px solid rgba(71, 85, 105, 0.24)",
    borderRadius: "16px",
    background:
      "linear-gradient(180deg, rgba(12, 19, 29, 0.88) 0%, rgba(8, 14, 22, 0.94) 100%)",
    boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.02)"
  },
  contextCardValue: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "10px"
  },
  contextCardDescription: {
    fontSize: "12px",
    lineHeight: 1.45,
    color: "#8ea2b7"
  },
  contextStory: {
    margin: "10px 0 0 0",
    fontSize: "14px",
    lineHeight: 1.5,
    color: "#c7d2dd"
  },
  playbackShell: {
    display: "grid",
    gap: "12px",
    marginTop: "12px",
    marginBottom: "12px",
    padding: "14px 15px",
    border: "1px solid rgba(71, 85, 105, 0.24)",
    borderRadius: "18px",
    background:
      "linear-gradient(180deg, rgba(11, 19, 30, 0.92) 0%, rgba(8, 14, 23, 0.96) 100%)"
  },
  playbackControls: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "10px"
  },
  focusControls: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "8px"
  },
  viewControls: {
    display: "grid",
    gap: "8px"
  },
  viewControlsHeader: {
    display: "grid",
    gap: "4px"
  },
  viewControlsButtons: {
    display: "flex",
    flexWrap: "wrap",
    gap: "8px"
  },
  viewModeButton: {
    padding: "7px 12px",
    border: "1px solid rgba(71, 85, 105, 0.3)",
    borderRadius: "999px",
    backgroundColor: "rgba(9, 15, 23, 0.9)",
    color: "#94a3b8",
    cursor: "pointer"
  },
  viewModeButtonActive: {
    padding: "7px 12px",
    border: "1px solid rgba(96, 165, 250, 0.28)",
    borderRadius: "999px",
    background:
      "linear-gradient(180deg, rgba(19, 36, 54, 0.92) 0%, rgba(11, 20, 31, 0.96) 100%)",
    color: "#e5f1ff",
    cursor: "pointer",
    boxShadow: "0 0 0 1px rgba(59, 130, 246, 0.08)"
  },
  viewModeHint: {
    fontSize: "12px",
    lineHeight: 1.45,
    color: "#8ea2b7"
  },
  controlButton: {
    padding: "8px 12px",
    border: "1px solid rgba(45, 212, 191, 0.42)",
    borderRadius: "999px",
    background:
      "linear-gradient(180deg, rgba(20, 184, 166, 0.32) 0%, rgba(13, 110, 95, 0.42) 100%)",
    color: "#e6fffb",
    cursor: "pointer"
  },
  controlButtonSecondary: {
    padding: "8px 12px",
    border: "1px solid rgba(71, 85, 105, 0.32)",
    borderRadius: "999px",
    backgroundColor: "rgba(12, 18, 28, 0.88)",
    color: "#dbe7f3",
    cursor: "pointer"
  },
  speedLabel: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    color: "#93a6bb",
    fontSize: "13px"
  },
  speedSelect: {
    minWidth: "68px",
    padding: "7px 8px",
    border: "1px solid rgba(71, 85, 105, 0.32)",
    borderRadius: "10px",
    backgroundColor: "rgba(8, 13, 20, 0.96)",
    color: "#f8fafc"
  },
  focusButton: {
    padding: "6px 10px",
    border: "1px solid rgba(71, 85, 105, 0.3)",
    borderRadius: "999px",
    backgroundColor: "rgba(9, 15, 23, 0.9)",
    color: "#94a3b8",
    cursor: "pointer"
  },
  focusButtonActive: {
    padding: "6px 10px",
    border: "1px solid rgba(45, 212, 191, 0.36)",
    borderRadius: "999px",
    backgroundColor: "rgba(17, 38, 36, 0.9)",
    color: "#a7f3d0",
    cursor: "pointer"
  },
  playbackStatus: {
    display: "grid",
    gap: "8px"
  },
  playbackHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "12px"
  },
  playbackBadgeRow: {
    display: "flex",
    flexWrap: "wrap",
    gap: "6px",
    justifyContent: "flex-end"
  },
  playbackHeading: {
    fontSize: "16px",
    lineHeight: 1.3,
    color: "#f8fafc"
  },
  playbackStatGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
    gap: "10px"
  },
  playbackStatCard: {
    display: "grid",
    gap: "4px",
    padding: "9px 11px",
    border: "1px solid rgba(71, 85, 105, 0.22)",
    borderRadius: "14px",
    background:
      "linear-gradient(180deg, rgba(13, 20, 30, 0.92) 0%, rgba(8, 14, 22, 0.96) 100%)"
  },
  playbackMeta: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "8px 12px",
    color: "#93a3b8",
    fontSize: "12px",
    textTransform: "uppercase",
    letterSpacing: "0.05em"
  },
  playbackSummaryBlock: {
    display: "grid",
    gap: "6px"
  },
  playbackSummary: {
    margin: 0,
    fontSize: "14px",
    lineHeight: 1.5,
    color: "#e2e8f0"
  },
  playbackSummaryNote: {
    margin: 0,
    fontSize: "12px",
    lineHeight: 1.5,
    color: "#8ea2b7"
  },
  stageStepRow: {
    display: "grid",
    gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
    gap: "10px"
  },
  stageStep: {
    padding: "9px 10px",
    border: "1px solid rgba(71, 85, 105, 0.24)",
    borderRadius: "14px",
    backgroundColor: "rgba(10, 17, 26, 0.92)"
  },
  stageStepLabel: {
    display: "block",
    fontSize: "12px",
    lineHeight: 1.4,
    fontWeight: 600,
    textAlign: "center"
  },
  layout: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) 360px",
    gap: "16px",
    alignItems: "start",
    marginTop: "12px"
  },
  canvasShell: {
    position: "relative",
    height: "720px",
    border: "1px solid rgba(71, 85, 105, 0.28)",
    borderRadius: "24px",
    overflow: "hidden",
    background:
      "linear-gradient(180deg, rgba(5, 10, 18, 1) 0%, rgba(6, 12, 20, 1) 100%)",
    boxShadow:
      "0 32px 72px rgba(2, 6, 23, 0.44), inset 0 1px 0 rgba(255, 255, 255, 0.03)"
  },
  canvasBackdrop: {
    position: "absolute",
    inset: 0,
    background:
      "radial-gradient(circle at 16% 20%, rgba(45, 212, 191, 0.12) 0%, rgba(45, 212, 191, 0) 28%), radial-gradient(circle at 84% 24%, rgba(56, 189, 248, 0.12) 0%, rgba(56, 189, 248, 0) 24%), radial-gradient(circle at 76% 78%, rgba(245, 158, 11, 0.12) 0%, rgba(245, 158, 11, 0) 22%), linear-gradient(180deg, rgba(8, 14, 23, 0.96) 0%, rgba(3, 7, 13, 1) 100%)",
    zIndex: 0
  },
  canvasGlowLeft: {
    position: "absolute",
    top: "18%",
    left: "-6%",
    width: "38%",
    height: "48%",
    borderRadius: "999px",
    background: "rgba(45, 212, 191, 0.08)",
    filter: "blur(80px)",
    opacity: 0.75,
    zIndex: 0
  },
  canvasGlowRight: {
    position: "absolute",
    top: "18%",
    right: "-8%",
    width: "36%",
    height: "54%",
    borderRadius: "999px",
    background: "rgba(248, 113, 113, 0.06)",
    filter: "blur(96px)",
    opacity: 0.72,
    zIndex: 0
  },
  stageZoneLayer: {
    position: "absolute",
    left: "-140px",
    top: "8px",
    width: "2040px",
    height: "860px",
    pointerEvents: "none",
    zIndex: 0
  },
  heroSceneLayer: {
    position: "absolute",
    left: "-36px",
    top: "10px",
    width: "1840px",
    height: "860px",
    pointerEvents: "none",
    zIndex: 0
  },
  stageZone: {
    position: "absolute",
    top: "0",
    bottom: "24px",
    display: "grid",
    alignContent: "start",
    padding: "16px 14px 20px",
    border: "1px solid rgba(71, 85, 105, 0.2)",
    borderRadius: "22px",
    boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.02)",
    opacity: 0.78
  },
  stageZoneHeader: {
    display: "grid",
    gap: "6px"
  },
  stageZoneTitle: {
    fontSize: "11px",
    lineHeight: 1.3,
    fontWeight: 700,
    textTransform: "uppercase",
    letterSpacing: "0.12em",
    color: "#d8e4ef"
  },
  stageZoneHint: {
    fontSize: "12px",
    lineHeight: 1.45,
    color: "#7f93a9"
  },
  securityReactionField: {
    position: "absolute",
    border: "1px solid rgba(96, 165, 250, 0.16)",
    borderRadius: "34px",
    background:
      "radial-gradient(circle at 26% 48%, rgba(59, 130, 246, 0.14) 0%, rgba(59, 130, 246, 0.02) 44%, rgba(59, 130, 246, 0) 82%), linear-gradient(180deg, rgba(18, 26, 42, 0.06) 0%, rgba(11, 18, 29, 0.2) 44%, rgba(11, 18, 29, 0.08) 100%)",
    boxShadow: "inset 0 1px 0 rgba(96, 165, 250, 0.04)"
  },
  policyControlSurface: {
    position: "absolute",
    width: "348px",
    height: "242px",
    border: "1px solid rgba(45, 212, 191, 0.18)",
    borderRadius: "34px",
    background:
      "radial-gradient(circle at 50% 50%, rgba(45, 212, 191, 0.16) 0%, rgba(45, 212, 191, 0.04) 36%, rgba(45, 212, 191, 0) 74%), linear-gradient(180deg, rgba(12, 28, 29, 0.06) 0%, rgba(9, 18, 20, 0.2) 44%, rgba(8, 15, 18, 0.08) 100%)",
    boxShadow:
      "inset 0 1px 0 rgba(45, 212, 191, 0.05), 0 0 0 1px rgba(20, 184, 166, 0.03)"
  },
  policyControlCore: {
    position: "absolute",
    width: "120px",
    height: "120px",
    borderRadius: "999px",
    background:
      "radial-gradient(circle, rgba(94, 234, 212, 0.2) 0%, rgba(45, 212, 191, 0.08) 38%, rgba(45, 212, 191, 0.02) 58%, rgba(45, 212, 191, 0) 74%)",
    filter: "blur(2px)"
  },
  continuationLaneSurface: {
    position: "absolute",
    height: "150px",
    border: "1px solid rgba(45, 212, 191, 0.18)",
    borderRadius: "999px",
    background:
      "linear-gradient(90deg, rgba(12, 40, 34, 0.06) 0%, rgba(12, 40, 34, 0.24) 34%, rgba(12, 40, 34, 0.12) 100%)",
    boxShadow: "inset 0 1px 0 rgba(45, 212, 191, 0.04)"
  },
  isolationLaneSurface: {
    position: "absolute",
    border: "1px solid rgba(245, 158, 11, 0.18)",
    borderRadius: "38px",
    background:
      "linear-gradient(180deg, rgba(74, 45, 13, 0.04) 0%, rgba(74, 45, 13, 0.2) 40%, rgba(74, 45, 13, 0.08) 100%)",
    boxShadow: "inset 0 1px 0 rgba(245, 158, 11, 0.03)"
  },
  denialBoundarySurface: {
    position: "absolute",
    width: "312px",
    height: "198px",
    border: "1px solid rgba(248, 113, 113, 0.2)",
    borderRadius: "32px",
    background:
      "radial-gradient(circle at 78% 46%, rgba(248, 113, 113, 0.16) 0%, rgba(248, 113, 113, 0.02) 42%, rgba(248, 113, 113, 0) 78%), linear-gradient(180deg, rgba(58, 18, 22, 0.08) 0%, rgba(34, 13, 16, 0.2) 48%, rgba(20, 10, 12, 0.08) 100%)",
    boxShadow:
      "inset 0 1px 0 rgba(248, 113, 113, 0.04), 0 0 0 1px rgba(127, 29, 29, 0.06)"
  },
  auditLaneSurface: {
    position: "absolute",
    height: "164px",
    border: "1px dashed rgba(148, 163, 184, 0.16)",
    borderRadius: "32px",
    background:
      "linear-gradient(180deg, rgba(18, 24, 34, 0.04) 0%, rgba(18, 24, 34, 0.18) 42%, rgba(18, 24, 34, 0.08) 100%)"
  },
  heroIngressField: {
    position: "absolute",
    height: "252px",
    border: "1px solid rgba(125, 211, 252, 0.18)",
    borderRadius: "36px",
    background:
      "linear-gradient(180deg, rgba(15, 30, 46, 0.1) 0%, rgba(10, 18, 30, 0.04) 100%)",
    boxShadow: "inset 0 1px 0 rgba(125, 211, 252, 0.04)"
  },
  heroReactionSurface: {
    position: "absolute",
    border: "1px solid rgba(96, 165, 250, 0.18)",
    borderRadius: "44px",
    background:
      "radial-gradient(circle at 42% 46%, rgba(59, 130, 246, 0.16) 0%, rgba(59, 130, 246, 0.04) 34%, rgba(59, 130, 246, 0) 76%), linear-gradient(180deg, rgba(17, 28, 42, 0.12) 0%, rgba(11, 18, 31, 0.08) 100%)",
    boxShadow: "inset 0 1px 0 rgba(96, 165, 250, 0.04)"
  },
  heroControlSurface: {
    position: "absolute",
    width: "374px",
    height: "286px",
    border: "1px solid rgba(45, 212, 191, 0.2)",
    borderRadius: "42px",
    background:
      "radial-gradient(circle at 50% 50%, rgba(45, 212, 191, 0.18) 0%, rgba(45, 212, 191, 0.05) 34%, rgba(45, 212, 191, 0) 74%), linear-gradient(180deg, rgba(10, 29, 29, 0.08) 0%, rgba(9, 18, 20, 0.12) 100%)",
    boxShadow:
      "inset 0 1px 0 rgba(45, 212, 191, 0.05), 0 0 0 1px rgba(20, 184, 166, 0.02)"
  },
  heroContinuationSurface: {
    position: "absolute",
    height: "138px",
    border: "1px solid rgba(34, 197, 94, 0.18)",
    borderRadius: "999px",
    background:
      "linear-gradient(90deg, rgba(9, 35, 26, 0.04) 0%, rgba(9, 35, 26, 0.22) 28%, rgba(9, 35, 26, 0.08) 100%)",
    boxShadow: "inset 0 1px 0 rgba(34, 197, 94, 0.04)"
  },
  heroIsolationSurface: {
    position: "absolute",
    border: "1px solid rgba(245, 158, 11, 0.2)",
    borderRadius: "38px",
    background:
      "linear-gradient(180deg, rgba(74, 45, 13, 0.05) 0%, rgba(74, 45, 13, 0.22) 42%, rgba(74, 45, 13, 0.08) 100%)",
    boxShadow: "inset 0 1px 0 rgba(245, 158, 11, 0.04)"
  },
  heroDenialSurface: {
    position: "absolute",
    width: "304px",
    height: "226px",
    border: "1px solid rgba(248, 113, 113, 0.22)",
    borderRadius: "34px",
    background:
      "radial-gradient(circle at 50% 50%, rgba(248, 113, 113, 0.16) 0%, rgba(248, 113, 113, 0.04) 36%, rgba(248, 113, 113, 0) 76%), linear-gradient(180deg, rgba(50, 17, 19, 0.12) 0%, rgba(24, 10, 12, 0.1) 100%)",
    boxShadow: "inset 0 1px 0 rgba(248, 113, 113, 0.04)"
  },
  heroAuditSurface: {
    position: "absolute",
    height: "172px",
    border: "1px dashed rgba(148, 163, 184, 0.18)",
    borderRadius: "34px",
    background:
      "linear-gradient(180deg, rgba(18, 24, 34, 0.04) 0%, rgba(18, 24, 34, 0.18) 46%, rgba(18, 24, 34, 0.08) 100%)"
  },
  heroZoneLabel: {
    position: "absolute",
    padding: "6px 10px",
    borderRadius: "999px",
    fontSize: "11px",
    textTransform: "uppercase",
    letterSpacing: "0.08em",
    zIndex: 1,
    pointerEvents: "none"
  },
  heroZoneLabelIngress: {
    border: "1px solid rgba(125, 211, 252, 0.2)",
    backgroundColor: "rgba(14, 25, 38, 0.84)",
    color: "#dbeafe"
  },
  heroZoneLabelReview: {
    border: "1px solid rgba(96, 165, 250, 0.22)",
    backgroundColor: "rgba(17, 24, 37, 0.84)",
    color: "#dbeafe"
  },
  heroZoneLabelPolicy: {
    border: "1px solid rgba(45, 212, 191, 0.22)",
    backgroundColor: "rgba(8, 28, 29, 0.84)",
    color: "#99f6e4"
  },
  heroZoneLabelContinuation: {
    border: "1px solid rgba(34, 197, 94, 0.2)",
    backgroundColor: "rgba(11, 30, 22, 0.82)",
    color: "#bbf7d0"
  },
  heroZoneLabelIsolation: {
    border: "1px solid rgba(245, 158, 11, 0.22)",
    backgroundColor: "rgba(36, 24, 9, 0.84)",
    color: "#fde68a"
  },
  heroZoneLabelDenial: {
    border: "1px solid rgba(248, 113, 113, 0.22)",
    backgroundColor: "rgba(41, 16, 18, 0.84)",
    color: "#fecaca"
  },
  heroZoneLabelAudit: {
    border: "1px solid rgba(148, 163, 184, 0.2)",
    backgroundColor: "rgba(18, 24, 34, 0.84)",
    color: "#cbd5e1"
  },
  securityFieldHint: {
    position: "absolute",
    padding: "6px 10px",
    border: "1px solid rgba(96, 165, 250, 0.2)",
    borderRadius: "999px",
    backgroundColor: "rgba(18, 26, 42, 0.84)",
    color: "#dbeafe",
    fontSize: "11px",
    textTransform: "uppercase",
    letterSpacing: "0.08em",
    zIndex: 2,
    pointerEvents: "none"
  },
  policyControlHint: {
    position: "absolute",
    padding: "6px 10px",
    border: "1px solid rgba(45, 212, 191, 0.22)",
    borderRadius: "999px",
    backgroundColor: "rgba(9, 29, 29, 0.84)",
    color: "#9ff3de",
    fontSize: "11px",
    textTransform: "uppercase",
    letterSpacing: "0.08em",
    zIndex: 2,
    pointerEvents: "none"
  },
  continuationLaneHint: {
    position: "absolute",
    padding: "6px 10px",
    border: "1px solid rgba(45, 212, 191, 0.22)",
    borderRadius: "999px",
    backgroundColor: "rgba(8, 29, 27, 0.82)",
    color: "#9ff3de",
    fontSize: "11px",
    textTransform: "uppercase",
    letterSpacing: "0.08em",
    zIndex: 2,
    pointerEvents: "none"
  },
  isolationLaneHint: {
    position: "absolute",
    padding: "6px 10px",
    border: "1px solid rgba(245, 158, 11, 0.22)",
    borderRadius: "999px",
    backgroundColor: "rgba(31, 22, 11, 0.84)",
    color: "#fcd34d",
    fontSize: "11px",
    textTransform: "uppercase",
    letterSpacing: "0.08em",
    zIndex: 2,
    pointerEvents: "none"
  },
  denialBoundaryHint: {
    position: "absolute",
    padding: "6px 10px",
    border: "1px solid rgba(248, 113, 113, 0.24)",
    borderRadius: "999px",
    backgroundColor: "rgba(41, 17, 18, 0.86)",
    color: "#fecaca",
    fontSize: "11px",
    textTransform: "uppercase",
    letterSpacing: "0.08em",
    zIndex: 2,
    pointerEvents: "none"
  },
  auditLaneHint: {
    position: "absolute",
    padding: "6px 10px",
    border: "1px solid rgba(148, 163, 184, 0.2)",
    borderRadius: "999px",
    backgroundColor: "rgba(14, 20, 29, 0.84)",
    color: "#d1d9e4",
    fontSize: "11px",
    textTransform: "uppercase",
    letterSpacing: "0.08em",
    zIndex: 2,
    pointerEvents: "none"
  },
  flowSurface: {
    position: "relative",
    zIndex: 2,
    background: "transparent"
  },
  flowSurfaceHero: {
    position: "relative",
    zIndex: 2,
    background:
      "radial-gradient(circle at 50% 44%, rgba(9, 26, 38, 0.18) 0%, rgba(5, 12, 21, 0) 46%)"
  },
  flowControls: {
    backgroundColor: "rgba(8, 14, 23, 0.82)",
    border: "1px solid rgba(71, 85, 105, 0.28)",
    borderRadius: "14px",
    boxShadow: "0 12px 24px rgba(2, 6, 23, 0.22)"
  },
  flowControlsHero: {
    backgroundColor: "rgba(6, 12, 20, 0.86)",
    border: "1px solid rgba(96, 165, 250, 0.18)",
    borderRadius: "14px",
    boxShadow: "0 18px 34px rgba(2, 6, 23, 0.3)"
  },
  progressTrack: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: "4px",
    backgroundColor: "rgba(15, 23, 42, 0.92)",
    zIndex: 2
  },
  progressFill: {
    height: "100%",
    background:
      "linear-gradient(90deg, rgba(34, 197, 94, 0.9) 0%, rgba(45, 212, 191, 0.92) 58%, rgba(56, 189, 248, 0.92) 100%)",
    boxShadow: "0 0 18px rgba(45, 212, 191, 0.4)",
    transition: "width 180ms ease"
  },
  detailPanel: {
    padding: "15px",
    border: "1px solid rgba(71, 85, 105, 0.26)",
    borderRadius: "20px",
    background:
      "linear-gradient(180deg, rgba(10, 17, 27, 0.96) 0%, rgba(7, 12, 20, 0.98) 100%)",
    boxShadow:
      "0 18px 34px rgba(2, 6, 23, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.02)"
  },
  detailTitle: {
    margin: "0 0 12px 0",
    fontSize: "16px",
    color: "#f8fafc"
  },
  detailCard: {
    display: "grid",
    gap: "14px"
  },
  detailHeader: {
    display: "grid",
    gap: "10px",
    paddingBottom: "12px",
    borderBottom: "1px solid rgba(71, 85, 105, 0.24)"
  },
  detailHeaderText: {
    display: "grid",
    gap: "4px"
  },
  kicker: {
    fontSize: "11px",
    textTransform: "uppercase",
    letterSpacing: "0.08em",
    color: "#90a2b6"
  },
  detailHeading: {
    fontSize: "18px",
    lineHeight: 1.3,
    color: "#f8fafc"
  },
  detailBadgeRow: {
    display: "flex",
    flexWrap: "wrap",
    gap: "6px"
  },
  detailChipRow: {
    display: "flex",
    flexWrap: "wrap",
    gap: "6px"
  },
  liveCueCard: {
    display: "grid",
    gap: "6px",
    padding: "10px 12px",
    border: "1px solid rgba(45, 212, 191, 0.2)",
    borderRadius: "12px",
    background:
      "linear-gradient(180deg, rgba(8, 33, 31, 0.9) 0%, rgba(7, 21, 21, 0.94) 100%)"
  },
  detailSectionHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "10px"
  },
  detailSection: {
    display: "grid",
    gap: "6px"
  },
  originTraceSection: {
    padding: "12px",
    border: "1px solid rgba(45, 212, 191, 0.2)",
    borderRadius: "12px",
    background:
      "linear-gradient(180deg, rgba(8, 33, 31, 0.88) 0%, rgba(7, 21, 21, 0.94) 100%)"
  },
  originTraceHint: {
    margin: 0,
    fontSize: "12px",
    lineHeight: 1.5,
    color: "#83ddcb"
  },
  detailLabel: {
    fontSize: "11px",
    textTransform: "uppercase",
    letterSpacing: "0.08em",
    color: "#90a2b6"
  },
  detailValue: {
    fontSize: "14px",
    color: "#f8fafc"
  },
  entityCode: {
    padding: "8px 10px",
    border: "1px solid rgba(71, 85, 105, 0.28)",
    borderRadius: "12px",
    backgroundColor: "rgba(6, 11, 18, 0.96)",
    fontSize: "12px",
    color: "#cbd5e1"
  },
  metadataGrid: {
    display: "grid",
    gap: "8px"
  },
  metadataCard: {
    display: "grid",
    gap: "4px",
    padding: "8px 10px",
    border: "1px solid rgba(71, 85, 105, 0.2)",
    borderRadius: "12px",
    background:
      "linear-gradient(180deg, rgba(10, 16, 25, 0.92) 0%, rgba(7, 12, 20, 0.95) 100%)"
  },
  metadataLabel: {
    fontSize: "11px",
    textTransform: "uppercase",
    letterSpacing: "0.08em",
    color: "#90a2b6"
  },
  metadataValue: {
    fontSize: "13px",
    lineHeight: 1.45,
    color: "#e2e8f0"
  },
  detailText: {
    margin: 0,
    fontSize: "14px",
    lineHeight: 1.5,
    color: "#e2e8f0"
  },
  boundaryExplainRow: {
    display: "flex",
    flexWrap: "wrap",
    gap: "6px"
  },
  detailTextMuted: {
    margin: 0,
    fontSize: "13px",
    lineHeight: 1.5,
    color: "#8ea2b7"
  },
  detailEvents: {
    display: "grid",
    gap: "10px",
    paddingTop: "12px",
    borderTop: "1px solid rgba(71, 85, 105, 0.24)"
  },
  detailEventsHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "12px"
  },
  eventCount: {
    fontSize: "12px",
    color: "#90a2b6"
  },
  eventCard: {
    display: "grid",
    gap: "6px",
    padding: "10px",
    border: "1px solid rgba(71, 85, 105, 0.2)",
    borderRadius: "14px",
    background:
      "linear-gradient(180deg, rgba(10, 16, 24, 0.94) 0%, rgba(7, 12, 19, 0.97) 100%)",
    fontSize: "12px",
    color: "#aab8c8"
  },
  eventBadgeRow: {
    display: "flex",
    flexWrap: "wrap",
    gap: "6px"
  },
  currentEventBadge: {
    display: "inline-block",
    width: "fit-content",
    padding: "2px 8px",
    borderRadius: "999px",
    backgroundColor: "rgba(17, 94, 89, 0.28)",
    color: "#99f6e4",
    fontSize: "11px",
    fontWeight: 600,
    textTransform: "uppercase"
  },
  eventCardHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "8px"
  },
  eventType: {
    fontSize: "12px",
    color: "#f8fafc"
  },
  eventTimestamp: {
    color: "#90a2b6"
  },
  eventEntityRef: {
    padding: "6px 8px",
    border: "1px solid rgba(71, 85, 105, 0.18)",
    borderRadius: "10px",
    backgroundColor: "rgba(5, 10, 16, 0.92)",
    color: "#b8c5d4"
  },
  eventSummary: {
    lineHeight: 1.45,
    color: "#d5e0eb"
  }
};
