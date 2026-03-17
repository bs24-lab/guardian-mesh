import type { ReplayEvent } from "@guardian-mesh/contracts";
import type { CSSProperties } from "react";

interface ReplayViewPageProps {
  events: ReplayEvent[];
}

export function ReplayViewPage({ events }: ReplayViewPageProps) {
  return (
    <section style={styles.panel}>
      <h2 style={styles.title}>Replay Event Timeline</h2>
      <p style={styles.intro}>
        Structured event ledger for the selected boundary run. Use this table when
        you want exact stage and entity references behind the God View.
      </p>
      {events.length === 0 ? (
        <p>No replay events loaded yet. Select a run from the replay library or sample set first.</p>
      ) : (
        <div style={styles.tableWrapper}>
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.headerCell}>Time</th>
                <th style={styles.headerCell}>Boundary Stage</th>
                <th style={styles.headerCell}>Event Type</th>
                <th style={styles.headerCell}>Entity Ref</th>
                <th style={styles.headerCell}>Summary</th>
              </tr>
            </thead>
            <tbody>
              {events.map((event) => (
                <tr key={event.eventId}>
                  <td style={styles.cell}>{event.timestamp}</td>
                  <td style={styles.cell}>{event.stage}</td>
                  <td style={styles.cell}>{event.eventType}</td>
                  <td style={styles.cell}>
                    {event.entityType}:{event.entityId}
                    {event.agent ? ` (${event.agent})` : ""}
                  </td>
                  <td style={styles.cell}>{event.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

const styles: Record<string, CSSProperties> = {
  panel: {
    padding: "16px",
    border: "1px solid #d8d6d0",
    backgroundColor: "#ffffff"
  },
  title: {
    margin: "0 0 12px 0",
    fontSize: "18px"
  },
  intro: {
    margin: "0 0 12px 0",
    fontSize: "13px",
    lineHeight: 1.5,
    color: "#667085"
  },
  tableWrapper: {
    overflowX: "auto"
  },
  table: {
    width: "100%",
    borderCollapse: "collapse"
  },
  headerCell: {
    textAlign: "left",
    padding: "10px",
    borderBottom: "1px solid #d8d6d0",
    backgroundColor: "#f5f3ee"
  },
  cell: {
    verticalAlign: "top",
    padding: "10px",
    borderBottom: "1px solid #ece9e1",
    fontSize: "14px"
  }
};
