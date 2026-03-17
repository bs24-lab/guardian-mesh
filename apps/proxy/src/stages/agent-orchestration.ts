import type { FrontlineAgent } from "@guardian-mesh/agents";
import type {
  Finding,
  PolicyMode,
  ReplayEvent,
  Run,
  Segment,
  SourceArtifact
} from "@guardian-mesh/contracts";

export interface AgentOrchestrator {
  name: "agent_orchestration";
}

export function createAgentOrchestrator(): AgentOrchestrator {
  return {
    name: "agent_orchestration"
  };
}

export interface RunAgentsParams {
  run: Run;
  mode: PolicyMode;
  sourceArtifacts: SourceArtifact[];
  segments: Segment[];
  agents: FrontlineAgent[];
}

export interface RunAgentsResult {
  segments: Segment[];
  findings: Finding[];
  events: ReplayEvent[];
}

function enrichFindingOriginTrace(
  finding: Finding,
  segments: Segment[],
  sourceArtifacts: SourceArtifact[]
): Finding {
  const sourceSegment =
    (finding.sourceSegmentId
      ? segments.find((segment) => segment.segmentId === finding.sourceSegmentId)
      : undefined) ??
    segments.find((segment) => finding.evidenceRefs.includes(segment.segmentId));
  const sourceArtifact = sourceSegment
    ? sourceArtifacts.find((artifact) => artifact.artifactId === sourceSegment.artifactId)
    : undefined;

  return {
    ...finding,
    originTrace: {
      sourceType: sourceArtifact?.sourceType ?? sourceSegment?.sourceLabel,
      sourceRef: sourceArtifact?.contentRef,
      carrierType: sourceArtifact ? "source_artifact" : undefined,
      carrierRef: sourceArtifact?.artifactId ?? sourceSegment?.artifactId,
      carrierArtifactId: sourceArtifact?.artifactId ?? sourceSegment?.artifactId,
      ingressPathHint: sourceArtifact?.ingressPathHint
    }
  };
}

export async function runFrontlineAgents(
  params: RunAgentsParams
): Promise<RunAgentsResult> {
  let segments = params.segments;
  const findings: Finding[] = [];
  const events: ReplayEvent[] = [];

  for (const agent of params.agents) {
    const result = await agent.execute({
      run: params.run,
      mode: params.mode,
      sourceArtifacts: params.sourceArtifacts,
      segments,
      priorFindings: findings
    });

    if (result.normalizedSegments) {
      segments = result.normalizedSegments;
    }

    const enrichedFindings = result.findings.map((finding) =>
      enrichFindingOriginTrace(finding, segments, params.sourceArtifacts)
    );

    findings.push(...enrichedFindings);
    events.push(...result.events);

    for (const finding of enrichedFindings) {
      events.push({
        eventId: `${finding.findingId}-event`,
        runId: params.run.runId,
        timestamp: new Date().toISOString(),
        stage: "security_agent_mesh",
        eventType: "finding_emitted",
        status: "completed",
        entityType: "finding",
        entityId: finding.findingId,
        agent: finding.agent,
        summary: `${finding.category} [${finding.severity} @ ${finding.confidence.toFixed(2)}] ${finding.summary}`,
        payload: {
          finding: {
            findingId: finding.findingId,
            category: finding.category,
            severity: finding.severity,
            confidence: finding.confidence,
            summary: finding.summary,
            evidenceRefs: finding.evidenceRefs,
            matchedPhrase: finding.matchedPhrase,
            sourceSegmentId: finding.sourceSegmentId,
            evidenceType: finding.evidenceType,
            originTrace: finding.originTrace
          }
        }
      });
    }

    events.push({
      eventId: `${params.run.runId}-${agent.name}-completed`,
      runId: params.run.runId,
      timestamp: new Date().toISOString(),
      stage: "security_agent_mesh",
      eventType: "agent_completed",
      status: "completed",
      entityType: "agent",
      entityId: agent.name,
      agent: agent.name,
      summary: `Completed ${agent.name} with ${enrichedFindings.length} finding(s).`
    });
  }

  return {
    segments,
    findings,
    events
  };
}
