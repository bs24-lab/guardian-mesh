import type {
  ReplayEvent,
  Run,
  Segment,
  SourceArtifact,
  SourceType
} from "@guardian-mesh/contracts";

export interface IngressGateway {
  name: "ingress_gateway";
}

export function createIngressGateway(): IngressGateway {
  return {
    name: "ingress_gateway"
  };
}

export interface IngestTextInputParams {
  run: Run;
  sourceText: string;
  contentRef: string;
  now: string;
  sourceType?: SourceType;
  ingressPathHint?: string;
  receivedSummary?: string;
  segmentedSummary?: string;
}

export interface IngestTextInputResult {
  sourceArtifact: SourceArtifact;
  segments: Segment[];
  events: ReplayEvent[];
}

export function ingestTextInput(
  params: IngestTextInputParams
): IngestTextInputResult {
  const sourceArtifact: SourceArtifact = {
    artifactId: `${params.run.runId}-artifact-1`,
    runId: params.run.runId,
    sourceType: params.sourceType ?? "user_input",
    trustLabel: "untrusted",
    contentRef: params.contentRef,
    ingressPathHint: params.ingressPathHint
  };

  const segment: Segment = {
    segmentId: `${params.run.runId}-segment-1`,
    artifactId: sourceArtifact.artifactId,
    segmentType: "unknown",
    sourceLabel: sourceArtifact.sourceType,
    summary: params.sourceText.trim()
  };

  const events: ReplayEvent[] = [
    {
      eventId: `${params.run.runId}-event-source-received`,
      runId: params.run.runId,
      timestamp: params.now,
      stage: "ingress_gateway",
      eventType: "source_received",
      status: "completed",
      entityType: "source_artifact",
      entityId: sourceArtifact.artifactId,
      summary: params.receivedSummary ?? "Received one local demo input artifact.",
      payload: {
        source: {
          artifactId: sourceArtifact.artifactId,
          sourceType: sourceArtifact.sourceType,
          trustLabel: sourceArtifact.trustLabel,
          contentRef: sourceArtifact.contentRef,
          ingressPathHint: sourceArtifact.ingressPathHint
        }
      }
    },
    {
      eventId: `${params.run.runId}-event-source-segmented`,
      runId: params.run.runId,
      timestamp: params.now,
      stage: "ingress_gateway",
      eventType: "source_segmented",
      status: "completed",
      entityType: "segment",
      entityId: segment.segmentId,
      summary:
        params.segmentedSummary ??
        "Created one initial segment from the input artifact.",
      payload: {
        source: {
          artifactId: sourceArtifact.artifactId,
          segmentId: segment.segmentId,
          sourceType: sourceArtifact.sourceType,
          trustLabel: sourceArtifact.trustLabel,
          contentRef: sourceArtifact.contentRef,
          ingressPathHint: sourceArtifact.ingressPathHint,
          segmentType: segment.segmentType,
          sourceLabel: segment.sourceLabel
        }
      }
    }
  ];

  return {
    sourceArtifact,
    segments: [segment],
    events
  };
}
