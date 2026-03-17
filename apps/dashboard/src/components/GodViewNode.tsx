import type { NodeProps } from "reactflow";
import type { CSSProperties } from "react";
import {
  formatGodViewKind,
  formatGodViewStatus,
  type GodViewNodeData
} from "../lib/god-view";

function statusClassName(status: GodViewNodeData["status"]): string {
  return `god-view-node-status-${status}`;
}

function kindClassName(kind: GodViewNodeData["kind"]): string {
  return `god-view-node-kind-${kind}`;
}

function emphasisClassName(emphasis: GodViewNodeData["emphasis"]): string {
  return `god-view-node-emphasis-${emphasis}`;
}

function playbackStateClassName(
  playbackState: GodViewNodeData["playbackState"] | undefined
): string {
  return playbackState
    ? `god-view-node-playback-${playbackState}`
    : "god-view-node-playback-static";
}

function importanceClassName(
  importance: GodViewNodeData["importance"] | undefined
): string {
  return importance
    ? `god-view-node-importance-${importance}`
    : "god-view-node-importance-default";
}

function focusStateClassName(
  focusState: GodViewNodeData["focusState"] | undefined
): string {
  return focusState
    ? `god-view-node-focus-${focusState}`
    : "god-view-node-focus-default";
}

function severityClassName(
  severity: GodViewNodeData["severity"] | undefined
): string {
  return severity
    ? `god-view-node-severity-${severity}`
    : "god-view-node-severity-none";
}

function turningPointClassName(turningPoint: boolean | undefined): string {
  return turningPoint
    ? "god-view-node-turning-point"
    : "god-view-node-turning-point-none";
}

function pathStateClassName(
  pathState: GodViewNodeData["pathState"] | undefined
): string {
  return pathState
    ? `god-view-node-path-${pathState}`
    : "god-view-node-path-neutral";
}

function sceneActivityStateClassName(
  activityState: GodViewNodeData["sceneActivityState"] | undefined
): string {
  return activityState
    ? `god-view-node-scene-${activityState}`
    : "god-view-node-scene-idle";
}

function sceneTagClassNames(
  sceneTags: GodViewNodeData["sceneTags"] | undefined
): string {
  return sceneTags?.map((tag) => `god-view-node-scene-tag-${tag}`).join(" ") ?? "";
}

function getEyebrowLabel(data: GodViewNodeData): string {
  if (data.kind === "stage") {
    return "System Lane";
  }

  if (data.kind === "artifact") {
    return "Ingress Object";
  }

  if (data.kind === "segment") {
    return "Normalized Context";
  }

  if (data.kind === "mesh") {
    return "Agent Mesh";
  }

  if (data.kind === "finding") {
    return data.agentLabel ? `${data.agentLabel} Signal` : "Triggered Signal";
  }

  if (data.kind === "policy") {
    return "Control Center";
  }

  if (data.kind === "execution") {
    return "Boundary Station";
  }

  if (data.kind === "replay") {
    return "Audit Surface";
  }

  return formatGodViewKind(data.kind);
}

function getSecondaryLabel(data: GodViewNodeData): string | undefined {
  if (data.kind === "stage") {
    return data.status !== "neutral" ? `${formatGodViewStatus(data.status)} lane` : undefined;
  }

  if (data.kind === "policy") {
    if (data.pathState === "denied") {
      return "Denial path triggered";
    }

    if (data.pathState === "isolated") {
      return "Isolation path opened";
    }

    if (data.pathState === "continuation") {
      return "Continuation path opened";
    }
  }

  if (data.kind === "execution") {
    if (data.pathState === "denied") {
      return "Hard denial boundary";
    }

    if (data.pathState === "isolated") {
      return "Isolation downstream lane";
    }

    if (data.pathState === "continuation") {
      return "Continuing downstream path";
    }
  }

  if (data.kind === "replay") {
    if (data.pathState === "audit") {
      return "Audit consequence layer";
    }

    if (data.pathState === "continuation") {
      return "Continuation persistence lane";
    }
  }

  if (data.kind === "finding" && data.agentLabel) {
    return data.agentLabel;
  }

  if (data.kind === "mesh" && data.agentLabels && data.agentLabels.length > 0) {
    return data.agentLabels.join(", ");
  }

  return undefined;
}

export function GodViewNode({ data, selected }: NodeProps<GodViewNodeData>) {
  const eyebrowLabel = getEyebrowLabel(data);
  const secondaryLabel = getSecondaryLabel(data);
  const showDetail = Boolean(data.detail && data.emphasis !== "supporting");
  const cardStyle = {
    ...styles.card,
    ...(data.emphasis === "stage" ? styles.stageCard : {}),
    ...(data.emphasis === "primary" ? styles.primaryCard : {}),
    ...(data.emphasis === "supporting" ? styles.supportingCard : {}),
    ...(data.kind === "mesh" ? styles.meshCard : {}),
    ...(data.kind === "policy" ? styles.policyCard : {}),
    ...(data.kind === "execution" ? styles.executionCard : {}),
    ...(data.kind === "replay" ? styles.replayCard : {}),
    ...(data.kind === "finding" ? styles.findingCard : {})
  };

  return (
    <div
      className={`god-view-node nopan nodrag ${statusClassName(data.status)} ${kindClassName(data.kind)} ${emphasisClassName(data.emphasis)} ${playbackStateClassName(data.playbackState)} ${importanceClassName(data.importance)} ${focusStateClassName(data.focusState)} ${severityClassName(data.severity)} ${turningPointClassName(data.turningPoint)} ${pathStateClassName(data.pathState)} ${sceneActivityStateClassName(data.sceneActivityState)} ${sceneTagClassNames(data.sceneTags)}${selected ? " god-view-node-selected" : ""}`}
      style={cardStyle}
      role="button"
      aria-label={`${data.title}: ${data.summary}`}
      tabIndex={0}
    >
      <div style={styles.stationAccent} />
      <div style={styles.header}>
        <div style={styles.titleBlock}>
          <span style={styles.eyebrow}>{eyebrowLabel}</span>
          <strong style={styles.title}>{data.title}</strong>
          {secondaryLabel ? <span style={styles.secondary}>{secondaryLabel}</span> : null}
        </div>
        {data.chips && data.chips.length > 0 ? (
          <div style={styles.chips}>
            {data.chips.map((chip) => (
              <span
                key={`${chip.tone}-${chip.label}`}
                className={`god-view-chip god-view-chip-${chip.tone}`}
              >
                {chip.label}
              </span>
            ))}
          </div>
        ) : null}
        <div style={styles.badges}>
          {data.severity ? (
            <span className={`severity-badge severity-${data.severity}`}>
              {data.severity}
            </span>
          ) : null}
          {data.status !== "neutral" ? (
            <span className={`status-badge status-${data.status}`}>
              {formatGodViewStatus(data.status)}
            </span>
          ) : null}
          {data.importance === "critical" ? (
            <span className="status-badge status-block">Critical</span>
          ) : null}
          {data.importance === "key" ? (
            <span className="status-badge status-neutral">Key</span>
          ) : null}
        </div>
      </div>
      {data.playbackCue ? (
        <div style={styles.cueRow}>
          <span
            className={`god-view-chip god-view-chip-${data.playbackCueTone ?? "neutral"}`}
          >
            {data.playbackCue}
          </span>
        </div>
      ) : null}
      <p style={styles.summary}>{data.summary}</p>
      {showDetail ? <p style={styles.detail}>{data.detail}</p> : null}
    </div>
  );
}

const styles: Record<string, CSSProperties> = {
  card: {
    minWidth: "232px",
    maxWidth: "272px",
    display: "grid",
    gap: "12px",
    padding: "14px 15px 15px",
    borderRadius: "18px",
    border: "1px solid rgba(120, 141, 168, 0.22)",
    background:
      "linear-gradient(180deg, rgba(13, 21, 32, 0.96) 0%, rgba(9, 15, 24, 0.98) 100%)",
    boxShadow:
      "0 14px 30px rgba(2, 6, 23, 0.34), inset 0 1px 0 rgba(255, 255, 255, 0.03)",
    color: "#f8fafc",
    backdropFilter: "blur(10px)",
    position: "relative",
    overflow: "hidden"
  },
  stageCard: {
    minWidth: "268px",
    maxWidth: "284px",
    padding: "16px 16px 14px",
    background:
      "linear-gradient(180deg, rgba(8, 18, 30, 0.98) 0%, rgba(8, 13, 22, 0.99) 100%)"
  },
  primaryCard: {
    minWidth: "248px",
    maxWidth: "280px"
  },
  meshCard: {
    minWidth: "258px",
    maxWidth: "292px",
    borderRadius: "22px",
    background:
      "linear-gradient(180deg, rgba(13, 21, 35, 0.98) 0%, rgba(8, 14, 24, 0.99) 100%)"
  },
  policyCard: {
    minWidth: "292px",
    maxWidth: "322px",
    padding: "18px 18px 17px",
    borderRadius: "24px",
    background:
      "radial-gradient(circle at 50% 36%, rgba(45, 212, 191, 0.1) 0%, rgba(45, 212, 191, 0.02) 38%, rgba(45, 212, 191, 0) 76%), linear-gradient(180deg, rgba(9, 24, 26, 0.98) 0%, rgba(8, 15, 20, 1) 100%)"
  },
  executionCard: {
    minWidth: "260px",
    maxWidth: "296px",
    borderRadius: "22px"
  },
  replayCard: {
    minWidth: "250px",
    maxWidth: "286px",
    borderRadius: "22px"
  },
  findingCard: {
    minWidth: "220px",
    maxWidth: "244px",
    borderRadius: "16px"
  },
  supportingCard: {
    minWidth: "214px",
    maxWidth: "236px",
    padding: "12px 13px 13px",
    background:
      "linear-gradient(180deg, rgba(14, 19, 30, 0.92) 0%, rgba(10, 15, 23, 0.95) 100%)"
  },
  stationAccent: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: "2px",
    background:
      "linear-gradient(90deg, rgba(148, 163, 184, 0) 0%, rgba(148, 163, 184, 0.68) 26%, rgba(148, 163, 184, 0.16) 100%)"
  },
  header: {
    display: "grid",
    gap: "9px"
  },
  titleBlock: {
    display: "grid",
    gap: "4px"
  },
  eyebrow: {
    fontSize: "10px",
    lineHeight: 1.3,
    fontWeight: 700,
    textTransform: "uppercase",
    letterSpacing: "0.12em",
    color: "#7dd3fc"
  },
  secondary: {
    fontSize: "11px",
    lineHeight: 1.4,
    color: "#94a3b8"
  },
  chips: {
    display: "flex",
    flexWrap: "wrap",
    gap: "6px"
  },
  badges: {
    display: "flex",
    flexWrap: "wrap",
    gap: "6px"
  },
  cueRow: {
    display: "flex",
    flexWrap: "wrap",
    gap: "6px"
  },
  title: {
    fontSize: "16px",
    lineHeight: 1.3,
    color: "#f8fafc"
  },
  summary: {
    margin: 0,
    fontSize: "13px",
    lineHeight: 1.45,
    color: "#d7e1eb"
  },
  detail: {
    margin: 0,
    fontSize: "12px",
    lineHeight: 1.45,
    color: "#8fa1b6"
  }
};
