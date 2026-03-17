import type { Edge, Node, XYPosition } from "reactflow";
import type { GodViewEdgeData, GodViewNodeData } from "./god-view";
import type { GodViewSceneModel } from "./god-view-scene";

export interface GodViewHeroSignal {
  x: number;
  y: number;
  tone: "neutral" | "runtime" | "agent" | "key" | "critical";
  label: string;
}

export interface GodViewHeroScene {
  nodes: Node<GodViewNodeData>[];
  edges: Edge<GodViewEdgeData>[];
  defaultSelectedNodeId?: string;
  activeSignal?: GodViewHeroSignal;
}

const HERO_POSITIONS = {
  artifact: { x: 72, y: 256 },
  segment: { x: 258, y: 256 },
  mesh: { x: 528, y: 236 },
  policy: { x: 894, y: 218 }
} satisfies Record<"artifact" | "segment" | "mesh" | "policy", XYPosition>;

function formatLabel(value: string): string {
  return value
    .split(/[_ ]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function getExecutionPosition(data: GodViewNodeData): XYPosition {
  if (data.sceneTags?.includes("denied")) {
    return { x: 1218, y: 476 };
  }

  if (data.sceneTags?.includes("isolated")) {
    return { x: 1250, y: 352 };
  }

  return { x: 1228, y: 198 };
}

function getReplayPosition(data: GodViewNodeData): XYPosition {
  if (data.sceneTags?.includes("audit")) {
    return { x: 1508, y: 438 };
  }

  return { x: 1512, y: 198 };
}

function getFindingPosition(index: number, total: number): XYPosition {
  const presets: XYPosition[] =
    total <= 1
      ? [{ x: 516, y: 92 }]
      : total === 2
        ? [
            { x: 432, y: 92 },
            { x: 614, y: 114 }
          ]
        : total === 3
          ? [
              { x: 404, y: 90 },
              { x: 612, y: 104 },
              { x: 470, y: 386 }
            ]
          : [
              { x: 388, y: 92 },
              { x: 614, y: 110 },
              { x: 404, y: 378 },
              { x: 614, y: 352 }
            ];

  return presets[index] ?? {
    x: 430 + (index % 2) * 188,
    y: index < 2 ? 108 : 344 + (index % 2) * 24
  };
}

function createHeroNode(
  node: Node<GodViewNodeData>,
  position: XYPosition
): Node<GodViewNodeData> {
  return {
    ...node,
    type: "heroViewNode",
    position,
    draggable: false
  };
}

function midpoint(
  source: XYPosition | undefined,
  target: XYPosition | undefined
): XYPosition | undefined {
  if (!source || !target) {
    return undefined;
  }

  return {
    x: source.x + (target.x - source.x) * 0.5,
    y: source.y + (target.y - source.y) * 0.5
  };
}

function deriveSignalTone(edge: Edge<GodViewEdgeData>): GodViewHeroSignal["tone"] {
  if (edge.data?.sceneTags?.includes("denied")) {
    return "critical";
  }

  if (
    edge.data?.sceneTags?.includes("isolated") ||
    edge.data?.sceneTags?.includes("withheld")
  ) {
    return "key";
  }

  if (edge.data?.role === "agent_reaction" || edge.data?.role === "signal") {
    return "agent";
  }

  if (edge.data?.role === "continuation") {
    return "runtime";
  }

  return "neutral";
}

function deriveSignalLabel(edge: Edge<GodViewEdgeData>): string {
  if (edge.data?.role === "agent_reaction" && edge.data.agentLabel) {
    return `${edge.data.agentLabel} reacted`;
  }

  if (edge.data?.role === "signal") {
    return "Signal to control center";
  }

  if (edge.data?.sceneTags?.includes("denied")) {
    return "Denied path";
  }

  if (edge.data?.sceneTags?.includes("isolated")) {
    return "Isolation dispatch";
  }

  if (edge.data?.sceneTags?.includes("continuation")) {
    return "Continuation dispatch";
  }

  if (edge.data?.sceneTags?.includes("audit")) {
    return "Audit persists";
  }

  return formatLabel(edge.data?.role ?? "flow");
}

export function buildGodViewHeroScene(
  scene: GodViewSceneModel
): GodViewHeroScene {
  const artifactNode = scene.nodes.find((node) => node.data.kind === "artifact");
  const segmentNode = scene.nodes.find((node) => node.data.kind === "segment");
  const meshNode = scene.nodes.find((node) => node.data.kind === "mesh");
  const policyNode = scene.nodes.find((node) => node.data.kind === "policy");
  const executionNode = scene.nodes.find((node) => node.data.kind === "execution");
  const replayNode = scene.nodes.find((node) => node.data.kind === "replay");
  const findingNodes = scene.nodes.filter(
    (node) => node.data.kind === "finding" && node.id !== "finding-none"
  );
  const relevantNodeIds = new Set<string>();
  const heroNodes: Node<GodViewNodeData>[] = [];

  if (artifactNode) {
    heroNodes.push(createHeroNode(artifactNode, HERO_POSITIONS.artifact));
    relevantNodeIds.add(artifactNode.id);
  }

  if (segmentNode) {
    heroNodes.push(createHeroNode(segmentNode, HERO_POSITIONS.segment));
    relevantNodeIds.add(segmentNode.id);
  }

  if (meshNode) {
    heroNodes.push(createHeroNode(meshNode, HERO_POSITIONS.mesh));
    relevantNodeIds.add(meshNode.id);
  }

  findingNodes.forEach((node, index) => {
    heroNodes.push(createHeroNode(node, getFindingPosition(index, findingNodes.length)));
    relevantNodeIds.add(node.id);
  });

  if (policyNode) {
    heroNodes.push(createHeroNode(policyNode, HERO_POSITIONS.policy));
    relevantNodeIds.add(policyNode.id);
  }

  if (executionNode) {
    heroNodes.push(createHeroNode(executionNode, getExecutionPosition(executionNode.data)));
    relevantNodeIds.add(executionNode.id);
  }

  if (replayNode) {
    heroNodes.push(createHeroNode(replayNode, getReplayPosition(replayNode.data)));
    relevantNodeIds.add(replayNode.id);
  }

  const heroEdges = scene.edges
    .filter(
      (edge) => relevantNodeIds.has(edge.source) && relevantNodeIds.has(edge.target)
    )
    .map((edge) => ({
      ...edge,
      animated: edge.data?.sceneActivityState === "active"
    }));
  const heroNodePositions = new Map(heroNodes.map((node) => [node.id, node.position]));
  const activeEdge =
    heroEdges.find((edge) => edge.data?.sceneActivityState === "active") ??
    heroEdges.find((edge) => edge.data?.sceneTags?.includes("decisive"));
  const activeSignalPosition = activeEdge
    ? midpoint(
        heroNodePositions.get(activeEdge.source),
        heroNodePositions.get(activeEdge.target)
      )
    : undefined;

  return {
    nodes: heroNodes,
    edges: heroEdges,
    defaultSelectedNodeId:
      policyNode?.id ??
      meshNode?.id ??
      artifactNode?.id ??
      executionNode?.id ??
      replayNode?.id,
    activeSignal:
      activeEdge && activeSignalPosition
        ? {
            x: activeSignalPosition.x,
            y: activeSignalPosition.y,
            tone: deriveSignalTone(activeEdge),
            label: deriveSignalLabel(activeEdge)
          }
        : undefined
  };
}
