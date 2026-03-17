import type { NodeProps } from "reactflow";
import type { GodViewNodeData } from "../lib/god-view";

function statusClassName(status: GodViewNodeData["status"]) {
  return `hero-view-node-status-${status}`;
}

function kindClassName(kind: GodViewNodeData["kind"]) {
  return `hero-view-node-kind-${kind}`;
}

function sceneActivityClassName(
  activityState: GodViewNodeData["sceneActivityState"] | undefined
) {
  return activityState
    ? `hero-view-node-scene-${activityState}`
    : "hero-view-node-scene-idle";
}

function sceneTagClassNames(
  sceneTags: GodViewNodeData["sceneTags"] | undefined
) {
  return sceneTags?.map((tag) => `hero-view-node-tag-${tag}`).join(" ") ?? "";
}

function getTitle(data: GodViewNodeData): string {
  if (data.kind === "artifact") {
    return "Ingress";
  }

  if (data.kind === "segment") {
    return "Context";
  }

  if (data.kind === "mesh") {
    return "Security Mesh";
  }

  if (data.kind === "policy") {
    return "Control Center";
  }

  if (data.kind === "execution") {
    if (data.sceneTags?.includes("denied")) {
      return "Denial Gate";
    }

    if (data.sceneTags?.includes("isolated")) {
      return "Isolation Gate";
    }

    return "Continuation Gate";
  }

  if (data.kind === "replay") {
    return data.sceneTags?.includes("audit") ? "Audit Layer" : "Replay Surface";
  }

  return data.title;
}

function getSubtitle(data: GodViewNodeData): string | undefined {
  if (data.kind === "finding") {
    return data.agentLabel ?? "Triggered finding";
  }

  if (data.kind === "policy") {
    return "Decides the downstream path";
  }

  if (data.kind === "mesh") {
    return "Frontline agents react here";
  }

  if (data.kind === "execution") {
    if (data.sceneTags?.includes("denied")) {
      return "Path stops here";
    }

    if (data.sceneTags?.includes("isolated")) {
      return "Path diverts here";
    }

    return "Path continues here";
  }

  if (data.kind === "replay") {
    return "Recorded consequence";
  }

  return data.summary;
}

export function HeroSceneNode({ data, selected }: NodeProps<GodViewNodeData>) {
  const compactSummary =
    data.kind === "finding"
      ? data.summary
      : data.playbackCue ?? getSubtitle(data) ?? data.summary;

  return (
    <div
      className={`hero-view-node nopan nodrag ${statusClassName(data.status)} ${kindClassName(data.kind)} ${sceneActivityClassName(data.sceneActivityState)} ${sceneTagClassNames(data.sceneTags)}${selected ? " hero-view-node-selected" : ""}`}
      role="button"
      aria-label={`${getTitle(data)}: ${data.summary}`}
      tabIndex={0}
    >
      <div className="hero-view-node-shell">
        <span className="hero-view-node-kicker">
          {data.kind === "finding" ? "Signal" : data.kind === "policy" ? "Decision" : "Station"}
        </span>
        <strong className="hero-view-node-title">{getTitle(data)}</strong>
        <p className="hero-view-node-summary">{compactSummary}</p>
        <div className="hero-view-node-meta">
          {data.sceneTags?.includes("decisive") ? (
            <span className="hero-view-pill hero-view-pill-key">Decisive</span>
          ) : null}
          {data.sceneActivityState === "active" ? (
            <span className="hero-view-pill hero-view-pill-live">Active</span>
          ) : null}
          {data.sceneTags?.includes("withheld") ? (
            <span className="hero-view-pill hero-view-pill-withheld">Withheld</span>
          ) : null}
          {data.severity ? (
            <span className={`hero-view-pill hero-view-pill-${data.severity}`}>
              {data.severity}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
