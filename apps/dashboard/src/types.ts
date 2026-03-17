export interface RunListItem {
  runId: string;
  startedAt?: string;
  lastEventAt?: string;
  eventCount: number;
  findingCount: number;
}

export type SampleOutcome = "allow" | "quarantine" | "block";

export interface ReplaySampleEntry {
  runId: string;
  mode: "fast" | "balanced" | "strict";
  fixturePath: string;
  replayFilePath: string;
  finalDecision: string;
  executionOutcome: string;
}

export interface ReplaySampleManifest {
  generatedAt: string;
  allow: ReplaySampleEntry;
  quarantine: ReplaySampleEntry;
  block: ReplaySampleEntry;
}
