import type { Edge, Node } from "reactflow";
import type { ReplayEvent } from "@guardian-mesh/contracts";
import {
  buildGodViewGraph,
  getGodViewPlaybackFrame,
  getReplayEventImportance,
  type GodViewEdgeData,
  type GodViewGraph,
  type GodViewNodeData,
  type GodViewNodeFocusState,
  type GodViewNodeImportance,
  type GodViewNodeKind,
  type GodViewPathState,
  type GodViewSceneActivityState,
  type GodViewSceneSemanticTag
} from "./god-view";
import { deriveBoundaryResponse, type BoundaryResponseView } from "./replay";

export type GodViewFocusMode =
  | "all"
  | "runtime"
  | "findings"
  | "policy"
  | "execution";

export type GodViewSceneStateTag =
  | GodViewSceneActivityState
  | GodViewSceneSemanticTag;

export interface GodViewSceneEntityState {
  activityState: GodViewSceneActivityState;
  focusState: GodViewNodeFocusState;
  semanticTags: GodViewSceneSemanticTag[];
  stateTags: GodViewSceneStateTag[];
  isVisible: boolean;
  isDecisive: boolean;
}

export interface GodViewEventSceneSemantics {
  eventId: string;
  importance: GodViewNodeImportance;
  stateTags: GodViewSceneStateTag[];
  nodeIds: string[];
  edgeIds: string[];
}

export interface GodViewSceneModel {
  graph: GodViewGraph;
  playbackFrame: ReturnType<typeof getGodViewPlaybackFrame>;
  nodes: Node<GodViewNodeData>[];
  edges: Edge<GodViewEdgeData>[];
  nodeStates: Record<string, GodViewSceneEntityState>;
  edgeStates: Record<string, GodViewSceneEntityState>;
  eventSemantics: Record<string, GodViewEventSceneSemantics>;
  currentEventSemantics?: GodViewEventSceneSemantics;
}

interface BuildGodViewSceneModelOptions {
  currentEventIndex: number;
  focusMode: GodViewFocusMode;
}

function appendSemanticTag(
  tags: GodViewSceneSemanticTag[],
  tag: GodViewSceneSemanticTag | undefined
) {
  if (tag && !tags.includes(tag)) {
    tags.push(tag);
  }
}

function isDecisiveNodeData(data: GodViewNodeData): boolean {
  if (data.turningPoint || data.importance === "critical") {
    return true;
  }

  if (data.kind === "policy" && data.status !== "neutral") {
    return true;
  }

  if (
    data.kind === "execution" &&
    (data.pathState === "isolated" || data.pathState === "denied")
  ) {
    return true;
  }

  return data.importance === "key";
}

function isDecisiveEdgeData(edge: Edge<GodViewEdgeData>): boolean {
  const tone = edge.data?.tone;
  const role = edge.data?.role;

  if (role === "decision" || role === "isolation" || role === "denial") {
    return true;
  }

  if (tone === "critical") {
    return true;
  }

  return role === "signal" && tone === "key";
}

function derivePathSemanticTags(
  pathState: GodViewPathState | undefined
): GodViewSceneSemanticTag[] {
  const tags: GodViewSceneSemanticTag[] = [];

  if (pathState === "continuation") {
    tags.push("continuation");
  }

  if (pathState === "isolated") {
    tags.push("isolated");
  }

  if (pathState === "denied") {
    tags.push("denied");
  }

  if (pathState === "audit") {
    tags.push("audit");
  }

  return tags;
}

function shouldTagWithheld(
  boundaryResponse: BoundaryResponseView | undefined
): boolean {
  return boundaryResponse?.forwardingDisposition === "withheld";
}

function deriveNodeSemanticTags(
  node: Node<GodViewNodeData>,
  boundaryResponse: BoundaryResponseView | undefined
): GodViewSceneSemanticTag[] {
  const tags = derivePathSemanticTags(node.data.pathState);

  if (
    shouldTagWithheld(boundaryResponse) &&
    (node.data.kind === "policy" ||
      node.data.kind === "execution" ||
      node.data.kind === "replay")
  ) {
    appendSemanticTag(tags, "withheld");
  }

  return tags;
}

function deriveEdgeSemanticTags(
  edge: Edge<GodViewEdgeData>,
  boundaryResponse: BoundaryResponseView | undefined
): GodViewSceneSemanticTag[] {
  const tags: GodViewSceneSemanticTag[] = [];
  const role = edge.data?.role;

  if (role === "continuation") {
    tags.push("continuation");
  }

  if (role === "isolation") {
    tags.push("isolated");
  }

  if (role === "denial") {
    tags.push("denied");
  }

  if (role === "audit") {
    tags.push("audit");
  }

  if (
    shouldTagWithheld(boundaryResponse) &&
    (role === "isolation" || role === "denial" || role === "audit")
  ) {
    appendSemanticTag(tags, "withheld");
  }

  return tags;
}

function deriveActivityState(
  isActive: boolean,
  isCompleted: boolean
): GodViewSceneActivityState {
  if (isActive) {
    return "active";
  }

  if (isCompleted) {
    return "completed";
  }

  return "idle";
}

function createStateTags(
  activityState: GodViewSceneActivityState,
  semanticTags: GodViewSceneSemanticTag[]
): GodViewSceneStateTag[] {
  const stateTags: GodViewSceneStateTag[] = [activityState];

  for (const tag of semanticTags) {
    if (!stateTags.includes(tag)) {
      stateTags.push(tag);
    }
  }

  return stateTags;
}

function deriveEventSceneStateTags(
  event: ReplayEvent
): GodViewSceneStateTag[] {
  const tags: GodViewSceneStateTag[] = ["active"];
  const importance = getReplayEventImportance(event);

  if (importance === "critical" || importance === "key") {
    tags.push("decisive");
  }

  if (event.eventType === "policy_decided") {
    const action = event.payload?.policy?.action;

    if (action === "allow") {
      tags.push("continuation");
    }

    if (action === "quarantine") {
      tags.push("isolated");
    }

    if (action === "block") {
      tags.push("denied");
    }
  }

  if (
    event.eventType === "execution_blocked" ||
    event.eventType === "boundary_response_prepared" ||
    event.eventType === "boundary_response_returned"
  ) {
    const returnedResponseKind = event.payload?.boundary?.returnedResponseKind;
    const forwardingDisposition = event.payload?.boundary?.forwardingDisposition;
    const decisionAction =
      event.payload?.execution?.decisionAction ?? event.payload?.boundary?.finalDecision;

    if (forwardingDisposition === "withheld") {
      tags.push("withheld");
    }

    if (returnedResponseKind === "guarded_local" || decisionAction === "quarantine") {
      tags.push("isolated");
    }

    if (returnedResponseKind === "denied_local" || decisionAction === "block") {
      tags.push("denied");
    }
  }

  if (event.eventType === "execution_allowed") {
    tags.push("continuation");
  }

  if (event.eventType === "run_finished") {
    tags.push("completed");
  }

  return [...new Set(tags)];
}

function createEventSemantics(
  graph: GodViewGraph,
  events: ReplayEvent[]
): Record<string, GodViewEventSceneSemantics> {
  return Object.fromEntries(
    events.map((event) => [
      event.eventId,
      {
        eventId: event.eventId,
        importance: getReplayEventImportance(event),
        stateTags: deriveEventSceneStateTags(event),
        nodeIds: graph.eventBindings[event.eventId]?.nodeIds ?? [],
        edgeIds: graph.eventBindings[event.eventId]?.edgeIds ?? []
      }
    ])
  );
}

export function isFocusRelevantKind(
  kind: GodViewNodeKind,
  focusMode: GodViewFocusMode,
  includeStages: boolean
): boolean {
  if (focusMode === "all") {
    return true;
  }

  if (includeStages && kind === "stage") {
    return true;
  }

  if (focusMode === "runtime") {
    return (
      kind === "artifact" ||
      kind === "segment" ||
      kind === "mesh" ||
      kind === "policy" ||
      kind === "execution" ||
      kind === "replay"
    );
  }

  if (focusMode === "findings") {
    return (
      kind === "artifact" ||
      kind === "segment" ||
      kind === "mesh" ||
      kind === "finding"
    );
  }

  if (focusMode === "policy") {
    return kind === "mesh" || kind === "finding" || kind === "policy";
  }

  if (focusMode === "execution") {
    return kind === "policy" || kind === "execution" || kind === "replay";
  }

  return true;
}

export function buildGodViewSceneModel(
  events: ReplayEvent[],
  options: BuildGodViewSceneModelOptions
): GodViewSceneModel {
  const graph = buildGodViewGraph(events);
  const playbackFrame = getGodViewPlaybackFrame(
    graph,
    events,
    options.currentEventIndex
  );
  const boundaryResponse = deriveBoundaryResponse(events);
  const eventSemantics = createEventSemantics(graph, events);
  const currentEventSemantics = playbackFrame.currentEvent
    ? eventSemantics[playbackFrame.currentEvent.eventId]
    : undefined;
  const activeNodeIds = new Set(playbackFrame.activeNodeIds);
  const completedNodeIds = new Set(playbackFrame.completedNodeIds);
  const activeEdgeIds = new Set(playbackFrame.activeEdgeIds);
  const completedEdgeIds = new Set(playbackFrame.completedEdgeIds);
  const nodeStates: Record<string, GodViewSceneEntityState> = {};
  const edgeStates: Record<string, GodViewSceneEntityState> = {};

  const nodes = graph.nodes.map((node) => {
    const activityState = deriveActivityState(
      activeNodeIds.has(node.id),
      completedNodeIds.has(node.id)
    );
    const semanticTags = deriveNodeSemanticTags(node, boundaryResponse);

    if (activityState !== "idle" && isDecisiveNodeData(node.data)) {
      appendSemanticTag(semanticTags, "decisive");
    }

    const focusState: GodViewNodeFocusState = isFocusRelevantKind(
      node.data.kind,
      options.focusMode,
      true
    )
      ? "default"
      : "muted";
    const stateTags = createStateTags(activityState, semanticTags);
    const state: GodViewSceneEntityState = {
      activityState,
      focusState,
      semanticTags,
      stateTags,
      isVisible: focusState === "default",
      isDecisive: semanticTags.includes("decisive")
    };

    nodeStates[node.id] = state;

    const playbackState: GodViewNodeData["playbackState"] =
      activityState === "active"
        ? "active"
        : activityState === "completed"
          ? "completed"
          : "future";

    return {
      ...node,
      data: {
        ...node.data,
        playbackState,
        focusState,
        sceneActivityState: activityState,
        sceneTags: semanticTags
      }
    };
  });

  const nodeKindById = new Map(nodes.map((node) => [node.id, node.data.kind]));

  const edges = graph.edges.map((edge) => {
    const activityState = deriveActivityState(
      activeEdgeIds.has(edge.id),
      completedEdgeIds.has(edge.id)
    );
    const semanticTags = deriveEdgeSemanticTags(edge, boundaryResponse);

    if (activityState !== "idle" && isDecisiveEdgeData(edge)) {
      appendSemanticTag(semanticTags, "decisive");
    }

    const sourceKind = nodeKindById.get(edge.source);
    const targetKind = nodeKindById.get(edge.target);
    const isVisible =
      options.focusMode === "all" ||
      (sourceKind
        ? isFocusRelevantKind(sourceKind, options.focusMode, false)
        : false) ||
      (targetKind
        ? isFocusRelevantKind(targetKind, options.focusMode, false)
        : false);
    const focusState: GodViewNodeFocusState = isVisible ? "default" : "muted";
    const stateTags = createStateTags(activityState, semanticTags);
    const state: GodViewSceneEntityState = {
      activityState,
      focusState,
      semanticTags,
      stateTags,
      isVisible,
      isDecisive: semanticTags.includes("decisive")
    };

    edgeStates[edge.id] = state;

    const emphasis = edge.data?.emphasis ?? "main";
    const role = edge.data?.role ?? "continuation";
    const tone = edge.data?.tone ?? "neutral";

    return {
      ...edge,
      className: `${edge.className ?? ""} god-view-edge-state-${activityState}${semanticTags
        .map((tag) => ` god-view-edge-tag-${tag}`)
        .join("")}`.trim(),
      data: {
        emphasis,
        role,
        tone,
        agentLabel: edge.data?.agentLabel,
        sceneActivityState: activityState,
        sceneTags: semanticTags
      }
    };
  });

  return {
    graph,
    playbackFrame,
    nodes,
    edges,
    nodeStates,
    edgeStates,
    eventSemantics,
    currentEventSemantics
  };
}
