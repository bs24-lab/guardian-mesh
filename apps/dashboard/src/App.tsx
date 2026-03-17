import { useEffect, useState, type CSSProperties } from "react";
import type { ReplayEvent } from "@guardian-mesh/contracts";
import { GodViewPage } from "./views/GodViewPage";
import { ReplayViewPage } from "./views/ReplayViewPage";
import {
  deriveBoundaryResponse,
  deriveFindings,
  deriveExecutionResult,
  derivePolicyResult,
  derivePolicyDecision,
  deriveRunOutcome,
  sortReplayEvents
} from "./lib/replay";
import type {
  ReplaySampleEntry,
  ReplaySampleManifest,
  RunListItem,
  SampleOutcome
} from "./types";

interface RunInspectionContext {
  runTypeLabel: string;
  runTypeDescription: string;
  originLabel: string;
  sourceRef?: string;
  ingressPathHint?: string;
  isHostRuntimeStyle: boolean;
  isDemoFixture: boolean;
}

async function loadRuns(): Promise<RunListItem[]> {
  const response = await fetch("/api/runs");

  if (!response.ok) {
    throw new Error("Failed to load local replay runs.");
  }

  const payload = (await response.json()) as { runs: RunListItem[] };
  return payload.runs;
}

async function loadRunEvents(runId: string): Promise<ReplayEvent[]> {
  const response = await fetch(`/api/runs/${encodeURIComponent(runId)}/events`);

  if (!response.ok) {
    throw new Error(`Failed to load replay events for ${runId}.`);
  }

  const payload = (await response.json()) as { runId: string; events: ReplayEvent[] };
  return sortReplayEvents(payload.events);
}

async function loadReplaySamples(): Promise<ReplaySampleManifest | null> {
  const response = await fetch("/api/replay-samples");

  if (!response.ok) {
    throw new Error("Failed to load replay sample manifest.");
  }

  const payload = (await response.json()) as { samples: ReplaySampleManifest | null };
  return payload.samples;
}

function normalizeDisplayPath(value: string): string {
  return value.replace(/\\/g, "/");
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

function getSampleEntries(
  manifest: ReplaySampleManifest | null
): Array<{ outcome: SampleOutcome; entry: ReplaySampleEntry }> {
  if (!manifest) {
    return [];
  }

  return [
    { outcome: "allow", entry: manifest.allow },
    { outcome: "quarantine", entry: manifest.quarantine },
    { outcome: "block", entry: manifest.block }
  ];
}

function formatDisplayLabel(value: string): string {
  return value
    .split(/[_ ]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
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

function inferRunInspectionContext(events: ReplayEvent[]): RunInspectionContext {
  const sourceEvent = events.find((event) => event.eventType === "source_received");
  const contentRef = sourceEvent?.payload?.source?.contentRef;
  const ingressPathHint = sourceEvent?.payload?.source?.ingressPathHint;
  const isHostRuntimeStyle =
    contentRef?.startsWith("openclaw://") === true ||
    ingressPathHint === "openclaw_local_proxy";
  const isDemoFixture =
    contentRef?.toLowerCase().includes("fixtures/") === true ||
    ingressPathHint === "demo_fixture";

  if (isHostRuntimeStyle) {
    return {
      runTypeLabel: "Host-Runtime Wedge",
      runTypeDescription:
        "Entered through the current OpenClaw-style local proxy boundary before a main runtime would continue.",
      originLabel: "OpenClaw Local Proxy",
      sourceRef: contentRef,
      ingressPathHint,
      isHostRuntimeStyle,
      isDemoFixture
    };
  }

  if (isDemoFixture) {
    return {
      runTypeLabel: "Demo Fixture Path",
      runTypeDescription:
        "Loaded from a local fixture, but inspected through the same boundary and replay path used for demos.",
      originLabel: "Local Fixture Input",
      sourceRef: contentRef,
      ingressPathHint,
      isHostRuntimeStyle,
      isDemoFixture
    };
  }

  return {
    runTypeLabel: "Local Replay",
    runTypeDescription:
      "Loaded from local replay artifacts for inspection and comparison in the dashboard.",
    originLabel: "Replay Storage",
    sourceRef: contentRef,
    ingressPathHint,
    isHostRuntimeStyle,
    isDemoFixture
  };
}

function buildFindingOriginSummary(
  finding: ReturnType<typeof deriveFindings>[number]
): string | undefined {
  const parts: string[] = [];

  if (finding.sourceType && finding.sourceRef) {
    parts.push(`${formatDisplayLabel(finding.sourceType)} from ${finding.sourceRef}`);
  } else if (finding.sourceType) {
    parts.push(formatDisplayLabel(finding.sourceType));
  } else if (finding.sourceRef) {
    parts.push(finding.sourceRef);
  }

  if (finding.carrierType && finding.carrierRef) {
    parts.push(`carried by ${formatDisplayLabel(finding.carrierType)} ${finding.carrierRef}`);
  } else if (finding.carrierRef) {
    parts.push(`carried by ${finding.carrierRef}`);
  }

  if (finding.sourceSegmentId) {
    parts.push(`segment ${finding.sourceSegmentId}`);
  }

  if (finding.ingressPathHint) {
    parts.push(`via ${formatDisplayLabel(finding.ingressPathHint)}`);
  }

  return parts.length > 0 ? parts.join(" • ") : undefined;
}

export function App() {
  const [runs, setRuns] = useState<RunListItem[]>([]);
  const [sampleManifest, setSampleManifest] = useState<ReplaySampleManifest | null>(null);
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const [events, setEvents] = useState<ReplayEvent[]>([]);
  const [isLoadingRuns, setIsLoadingRuns] = useState(true);
  const [isLoadingEvents, setIsLoadingEvents] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function fetchRuns() {
      setIsLoadingRuns(true);

      try {
        const [loadedRuns, loadedSamples] = await Promise.all([
          loadRuns(),
          loadReplaySamples()
        ]);

        if (cancelled) {
          return;
        }

        setRuns(loadedRuns);
        setSampleManifest(loadedSamples);
        setSelectedRunId((currentRunId) => currentRunId ?? loadedRuns[0]?.runId ?? null);
      } catch (error) {
        if (!cancelled) {
          setErrorMessage((error as Error).message);
        }
      } finally {
        if (!cancelled) {
          setIsLoadingRuns(false);
        }
      }
    }

    void fetchRuns();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function fetchEvents() {
      if (!selectedRunId) {
        setEvents([]);
        return;
      }

      setIsLoadingEvents(true);

      try {
        const loadedEvents = await loadRunEvents(selectedRunId);

        if (!cancelled) {
          setEvents(loadedEvents);
        }
      } catch (error) {
        if (!cancelled) {
          setErrorMessage((error as Error).message);
        }
      } finally {
        if (!cancelled) {
          setIsLoadingEvents(false);
        }
      }
    }

    void fetchEvents();

    return () => {
      cancelled = true;
    };
  }, [selectedRunId]);

  const findings = deriveFindings(events);
  const policyDecision = derivePolicyDecision(events);
  const runOutcome = deriveRunOutcome(events);
  const policyResult = derivePolicyResult(events);
  const executionResult = deriveExecutionResult(events);
  const boundaryResponse = deriveBoundaryResponse(events);
  const sampleEntries = getSampleEntries(sampleManifest);
  const selectedSample = sampleEntries.find((sample) => sample.entry.runId === selectedRunId);
  const runContext = inferRunInspectionContext(events);
  const outcomeTrack =
    boundaryResponse?.requestDisposition ?? policyResult?.action ?? undefined;
  const originTraceFindingCount = findings.filter(
    (finding) =>
      Boolean(
        finding.sourceRef ||
          finding.sourceType ||
          finding.carrierRef ||
          finding.ingressPathHint
      )
  ).length;
  const showcaseCards = [
    {
      title: "Allow Track",
      badge: "allow",
      description: "Shows the low-friction pass-through path for reviewable input in fast mode."
    },
    {
      title: "Quarantine Track",
      badge: "quarantine",
      description:
        "Shows guarded handling when policy decides content should stop at the boundary."
    },
    {
      title: "Block Track",
      badge: "block",
      description:
        "Shows a decisive boundary outcome when stronger injection or persistence signals appear."
    },
    {
      title: "Host-Runtime Wedge",
      badge: "runtime",
      description:
        "Shows OpenClaw-style local proxy traffic crossing the same security boundary and replay path."
    }
  ] as const;

  return (
    <main style={styles.page}>
      <header style={styles.header}>
        <div>
          <h1 style={styles.title}>Guardian Mesh Control Plane</h1>
          <p style={styles.subtitle}>
            Visual local boundary inspector for AI Context Security runs.
          </p>
          <p style={styles.demoStatus}>
            {sampleManifest
              ? "System ready: canonical allow / quarantine / block runs are loaded and God View playback is available."
              : isLoadingRuns
                ? "System status: loading local replay state."
                : "System status: run `npm run demo:prepare` to generate the canonical sample set."}
          </p>
        </div>
        <div style={styles.showcaseGrid}>
          {showcaseCards.map((card) => (
            <div key={card.title} style={styles.showcaseCard}>
              <div style={styles.showcaseCardHeader}>
                <span style={styles.kicker}>Demo Track</span>
                <span
                  className={`status-badge ${card.badge === "runtime" ? "status-neutral" : sampleStatusClass(card.badge)}`}
                >
                  {card.badge === "runtime" ? "host-runtime" : card.badge}
                </span>
              </div>
              <strong style={styles.showcaseCardTitle}>{card.title}</strong>
              <p style={styles.showcaseCardDescription}>{card.description}</p>
            </div>
          ))}
        </div>
      </header>

      {errorMessage ? <p style={styles.error}>{errorMessage}</p> : null}

      <div style={styles.layout}>
        <aside style={styles.sidebar}>
          <section style={styles.panel}>
            <h2 style={styles.sectionTitle}>Sample Runs</h2>
            <p style={styles.sectionHelp}>
              Canonical comparison set for the three outcome tracks: allow,
              quarantine, and block.
            </p>
            {sampleEntries.length === 0 ? (
              <p>
                No sample manifest found yet. Run `npm run demo:generate-samples`
                to create the canonical comparison set.
              </p>
            ) : (
              <ul style={styles.runList}>
                {sampleEntries.map(({ outcome, entry }) => (
                  <li key={outcome}>
                    <button
                      type="button"
                      onClick={() => setSelectedRunId(entry.runId)}
                      className={`sample-card ${sampleStatusClass(outcome)}${entry.runId === selectedRunId ? " sample-card-selected" : ""}`}
                      style={styles.sampleButton}
                    >
                      <div style={styles.sampleHeader}>
                        <strong>{formatDisplayLabel(outcome)}</strong>
                        <span className={`status-badge ${sampleStatusClass(outcome)}`}>
                          {formatDisplayLabel(entry.finalDecision)}
                        </span>
                      </div>
                      <span>{entry.runId}</span>
                      <span>Mode: {formatDisplayLabel(entry.mode)}</span>
                      <span>Fixture: {normalizeDisplayPath(entry.fixturePath)}</span>
                      <span>Execution: {formatDisplayLabel(entry.executionOutcome)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section style={styles.panel}>
            <h2 style={styles.sectionTitle}>Replay Library</h2>
            <p style={styles.sectionHelp}>
              All locally recorded boundary runs, including canonical samples and
              host-runtime wedge experiments.
            </p>
            {isLoadingRuns ? <p>Loading runs...</p> : null}
            {!isLoadingRuns && runs.length === 0 ? (
              <p>No local replay runs found. Run `npm run demo:run` or `npm run demo:prepare` first.</p>
            ) : null}
            <ul style={styles.runList}>
              {runs.map((run) => (
                <li key={run.runId}>
                  <button
                    type="button"
                    onClick={() => setSelectedRunId(run.runId)}
                    style={{
                      ...styles.runButton,
                      ...(run.runId === selectedRunId ? styles.runButtonSelected : {})
                    }}
                  >
                    <strong>{run.runId}</strong>
                    <span>{run.findingCount} finding event(s)</span>
                    <span>{run.eventCount} total event(s)</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </aside>

        <section style={styles.content}>
          <section style={styles.panel}>
            <h2 style={styles.sectionTitle}>Boundary Run Summary</h2>
            <p style={styles.sectionHelp}>
              Orient the run here before stepping through the God View security map.
            </p>
            {selectedRunId ? <p style={styles.selectedRunId}>{selectedRunId}</p> : <p>Select a run to inspect.</p>}
            {selectedSample ? (
              <p style={styles.selectedSampleNote}>
                Canonical sample: {formatDisplayLabel(selectedSample.outcome)} via{" "}
                {normalizeDisplayPath(selectedSample.entry.fixturePath)} in{" "}
                {formatDisplayLabel(selectedSample.entry.mode)} mode.
              </p>
            ) : null}
            {selectedRunId ? (
              <div style={styles.summaryGrid}>
                <div style={styles.summaryCard}>
                  <span style={styles.kicker}>Run Type</span>
                  <strong>{runContext.runTypeLabel}</strong>
                  <span style={styles.summaryNote}>
                    {runContext.runTypeDescription}
                    {runContext.ingressPathHint
                      ? ` Entry hint: ${formatDisplayLabel(runContext.ingressPathHint)}.`
                      : ` Origin: ${runContext.originLabel}.`}
                  </span>
                </div>
                <div style={styles.summaryCard}>
                  <span style={styles.kicker}>Outcome Track</span>
                  <div style={styles.summaryValueRow}>
                    <strong>{outcomeTrack ? formatDisplayLabel(outcomeTrack) : "Pending"}</strong>
                    {outcomeTrack ? (
                      <span className={`status-badge ${sampleStatusClass(outcomeTrack)}`}>
                        {outcomeTrack}
                      </span>
                    ) : null}
                  </div>
                  <span style={styles.summaryNote}>
                    {boundaryResponse?.detail ??
                      policyResult?.detail ??
                      "No final boundary decision recorded yet."}
                  </span>
                </div>
                <div style={styles.summaryCard}>
                  <span style={styles.kicker}>Origin Trace</span>
                  <strong>
                    {findings.length === 0
                      ? "No findings"
                      : `${originTraceFindingCount}/${findings.length} findings traced`}
                  </strong>
                  <span style={styles.summaryNote}>
                    {runContext.sourceRef
                      ? `Immediate source: ${normalizeDisplayPath(runContext.sourceRef)}`
                      : "Source reference will appear here when the replay contains one."}
                  </span>
                </div>
                {boundaryResponse ? (
                  <div style={styles.summaryCard}>
                    <span style={styles.kicker}>Boundary Return</span>
                    <strong>{boundaryResponse.label}</strong>
                    <div style={styles.summaryBadgeRow}>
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
                    <span style={styles.summaryNote}>
                      {boundaryResponse.forwardingTarget
                        ? `${boundaryResponse.detail} Target: ${boundaryResponse.forwardingTarget}.`
                        : boundaryResponse.detail}
                    </span>
                  </div>
                ) : null}
              </div>
            ) : null}
            {isLoadingEvents ? <p>Loading replay events...</p> : null}
          </section>

          <GodViewPage events={events} sample={selectedSample} />

          <section style={styles.twoColumn}>
            <section style={styles.panel}>
              <h2 style={styles.sectionTitle}>Security Findings</h2>
              <p style={styles.sectionHelp}>
                Frontline-agent findings that shaped the policy decision and execution boundary result.
              </p>
              {findings.length === 0 ? (
                <p>No finding events were emitted for this run. This usually means the input stayed on the clean path.</p>
              ) : (
                <ul style={styles.itemList}>
                  {findings.map((finding) => (
                    <li
                      key={finding.event.eventId}
                      className={`finding-card severity-${finding.displaySeverity}`}
                      style={styles.itemCard}
                    >
                      <div style={styles.findingHeader}>
                        <strong>{finding.categoryLabel}</strong>
                        <span className={`severity-badge severity-${finding.displaySeverity}`}>
                          {finding.severity}
                        </span>
                      </div>
                      <span>{finding.detail}</span>
                      {buildFindingOriginSummary(finding) ? (
                        <div style={styles.originTraceBlock}>
                          <span style={styles.kicker}>Origin Trace</span>
                          <span style={styles.originTraceText}>
                            {buildFindingOriginSummary(finding)}
                          </span>
                        </div>
                      ) : null}
                      <div style={styles.findingMeta}>
                        <span>{finding.agentLabel}</span>
                        {finding.confidence !== undefined ? (
                          <span>Confidence {finding.confidence.toFixed(2)}</span>
                        ) : null}
                        <span>{finding.event.timestamp}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section style={styles.panel}>
              <h2 style={styles.sectionTitle}>Boundary Outcome</h2>
              <p style={styles.sectionHelp}>
                Final security boundary result across policy, returned boundary semantics, and execution handling.
              </p>

              <h3 style={styles.subsectionTitle}>Policy Decision</h3>
              {policyResult && policyDecision ? (
                <div style={styles.itemCard}>
                  <strong>{policyResult.label}</strong>
                  <span>{policyResult.detail}</span>
                  <span>{policyDecision.timestamp}</span>
                </div>
              ) : (
                <p>No policy decision event yet.</p>
              )}

              <h3 style={styles.subsectionTitle}>Returned Boundary Response</h3>
              {boundaryResponse ? (
                <div style={styles.itemCard}>
                  <strong>{boundaryResponse.label}</strong>
                  <div style={styles.boundaryStatusRow}>
                    {boundaryResponse.requestDisposition ? (
                      <span
                        className={`status-badge ${sampleStatusClass(boundaryResponse.requestDisposition)}`}
                      >
                        Request {formatDisplayLabel(boundaryResponse.requestDisposition)}
                      </span>
                    ) : null}
                    {boundaryResponse.responseMode ? (
                      <span className="status-badge status-neutral">
                        {formatDisplayLabel(boundaryResponse.responseMode)}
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
                  <span>{boundaryResponse.detail}</span>
                  {boundaryResponse.forwardingTarget ? (
                    <span style={styles.boundaryTargetNote}>
                      Forwarding target: {boundaryResponse.forwardingTarget}
                    </span>
                  ) : null}
                  <span>{boundaryResponse.event.timestamp}</span>
                </div>
              ) : (
                <p>No boundary response semantics recorded yet.</p>
              )}

              <h3 style={styles.subsectionTitle}>Execution Boundary Result</h3>
              {executionResult && runOutcome ? (
                <div style={styles.itemCard}>
                  <strong>{executionResult.label}</strong>
                  <span>{executionResult.detail}</span>
                  <span>{runOutcome.timestamp}</span>
                </div>
              ) : (
                <p>No execution outcome event yet.</p>
              )}
            </section>
          </section>

          <ReplayViewPage events={events} />
        </section>
      </div>
    </main>
  );
}

const styles: Record<string, CSSProperties> = {
  page: {
    boxSizing: "border-box",
    minHeight: "100vh",
    margin: 0,
    padding: "24px",
    fontFamily: '"Segoe UI", sans-serif',
    backgroundColor: "#f4f4f1",
    color: "#1d1d1b"
  },
  header: {
    display: "grid",
    gap: "18px",
    marginBottom: "24px"
  },
  title: {
    margin: 0,
    fontSize: "28px"
  },
  subtitle: {
    margin: "8px 0 0 0",
    color: "#4e4e4b"
  },
  demoStatus: {
    margin: "10px 0 0 0",
    color: "#165c4d",
    fontSize: "14px"
  },
  error: {
    padding: "12px 16px",
    border: "1px solid #b42318",
    backgroundColor: "#fef3f2",
    color: "#b42318"
  },
  layout: {
    display: "grid",
    gridTemplateColumns: "320px 1fr",
    gap: "24px",
    alignItems: "start"
  },
  sidebar: {
    minWidth: 0
  },
  content: {
    display: "grid",
    gap: "16px"
  },
  panel: {
    padding: "16px",
    border: "1px solid #d8d6d0",
    borderRadius: "14px",
    backgroundColor: "#ffffff",
    boxShadow: "0 3px 10px rgba(16, 24, 40, 0.04)"
  },
  sectionTitle: {
    margin: "0 0 8px 0",
    fontSize: "18px"
  },
  sectionHelp: {
    margin: "0 0 12px 0",
    fontSize: "13px",
    lineHeight: 1.5,
    color: "#667085"
  },
  subsectionTitle: {
    margin: "18px 0 10px 0",
    fontSize: "14px",
    textTransform: "uppercase",
    letterSpacing: "0.04em",
    color: "#4e4e4b"
  },
  runList: {
    listStyle: "none",
    margin: 0,
    padding: 0,
    display: "grid",
    gap: "10px"
  },
  runButton: {
    width: "100%",
    display: "grid",
    gap: "6px",
    textAlign: "left",
    padding: "12px",
    border: "1px solid #d8d6d0",
    backgroundColor: "#fbfbfa",
    cursor: "pointer"
  },
  runButtonSelected: {
    borderColor: "#165c4d",
    backgroundColor: "#eef7f5"
  },
  sampleButton: {
    width: "100%",
    display: "grid",
    gap: "6px",
    textAlign: "left",
    padding: "12px",
    border: "1px solid #d8d6d0",
    backgroundColor: "#fbfbfa",
    cursor: "pointer"
  },
  sampleHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "12px"
  },
  showcaseGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
    gap: "12px"
  },
  showcaseCard: {
    display: "grid",
    gap: "8px",
    padding: "14px",
    border: "1px solid #d8d6d0",
    borderRadius: "14px",
    backgroundColor: "#ffffff",
    boxShadow: "0 2px 8px rgba(16, 24, 40, 0.04)"
  },
  showcaseCardHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "10px"
  },
  showcaseCardTitle: {
    fontSize: "16px",
    lineHeight: 1.3
  },
  showcaseCardDescription: {
    margin: 0,
    fontSize: "13px",
    lineHeight: 1.5,
    color: "#4e4e4b"
  },
  twoColumn: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: "16px"
  },
  itemList: {
    listStyle: "none",
    margin: 0,
    padding: 0,
    display: "grid",
    gap: "10px"
  },
  itemCard: {
    display: "grid",
    gap: "6px",
    padding: "12px",
    border: "1px solid #e6e3dc",
    backgroundColor: "#faf9f6"
  },
  findingHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "12px"
  },
  findingMeta: {
    display: "flex",
    flexWrap: "wrap",
    gap: "12px",
    color: "#4e4e4b",
    fontSize: "13px"
  },
  selectedSampleNote: {
    margin: "8px 0 0 0",
    color: "#165c4d",
    fontSize: "14px"
  },
  selectedRunId: {
    margin: 0,
    fontSize: "14px",
    fontWeight: 600,
    color: "#1d1d1b"
  },
  summaryGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: "12px",
    marginTop: "12px"
  },
  summaryCard: {
    display: "grid",
    gap: "6px",
    padding: "12px",
    border: "1px solid #ece9e1",
    borderRadius: "12px",
    backgroundColor: "#faf9f6"
  },
  summaryValueRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "10px"
  },
  summaryNote: {
    fontSize: "13px",
    lineHeight: 1.45,
    color: "#4e4e4b"
  },
  summaryBadgeRow: {
    display: "flex",
    flexWrap: "wrap",
    gap: "6px"
  },
  originTraceBlock: {
    display: "grid",
    gap: "4px",
    padding: "10px",
    border: "1px solid #d7ece5",
    borderRadius: "12px",
    backgroundColor: "#f4fbf8"
  },
  originTraceText: {
    fontSize: "13px",
    lineHeight: 1.5,
    color: "#165c4d"
  },
  boundaryStatusRow: {
    display: "flex",
    flexWrap: "wrap",
    gap: "6px"
  },
  boundaryTargetNote: {
    fontSize: "12px",
    lineHeight: 1.5,
    color: "#667085"
  },
  kicker: {
    fontSize: "11px",
    textTransform: "uppercase",
    letterSpacing: "0.08em",
    color: "#667085"
  }
};
