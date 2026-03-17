import type {
  AgentName,
  Finding,
  PolicyMode,
  ReplayEvent,
  Run,
  Segment,
  SourceArtifact
} from "@guardian-mesh/contracts";

export interface AgentInput {
  run: Run;
  mode: PolicyMode;
  sourceArtifacts: SourceArtifact[];
  segments: Segment[];
  priorFindings: Finding[];
}

export interface AgentResult {
  agent: AgentName;
  findings: Finding[];
  events: ReplayEvent[];
  normalizedSegments?: Segment[];
}

export interface FrontlineAgent {
  name: AgentName;
  execute(input: AgentInput): Promise<AgentResult>;
}
