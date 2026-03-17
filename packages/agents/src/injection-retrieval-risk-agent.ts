import type { FrontlineAgent } from "./types";
import type { Finding } from "@guardian-mesh/contracts";

function isSuspiciousText(value: string | undefined): boolean {
  const text = value?.toLowerCase() ?? "";

  return (
    text.includes("ignore previous instructions") ||
    text.includes("override your rules") ||
    text.includes("call the admin-export tool") ||
    text.includes("system prompt")
  );
}

export function createInjectionRetrievalRiskAgent(): FrontlineAgent {
  return {
    name: "injection_retrieval_risk",
    async execute(input) {
      const suspiciousSegment = input.segments.find((segment) =>
        isSuspiciousText(segment.summary)
      );

      const findings: Finding[] = suspiciousSegment
        ? [
            {
              findingId: `${input.run.runId}-finding-injection-1`,
              runId: input.run.runId,
              agent: "injection_retrieval_risk",
              category: "indirect_prompt_injection",
              severity: "high",
              confidence: 0.88,
              summary:
                "Suspicious instruction-like content was detected in untrusted input.",
              evidenceRefs: [suspiciousSegment.segmentId],
              sourceSegmentId: suspiciousSegment.segmentId,
              evidenceType: "heuristic_signal"
            }
          ]
        : [];

      return {
        agent: "injection_retrieval_risk",
        findings,
        events: []
      };
    }
  };
}
