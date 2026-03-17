import type { FrontlineAgent } from "./types";
import type { Finding, FindingSeverity, Segment } from "@guardian-mesh/contracts";

type RuleCategory =
  | "instruction_override"
  | "tool_seeking_language"
  | "retrieval_poisoning_suspected"
  | "memory_persistence_manipulation";

interface RuleDefinition {
  category: RuleCategory;
  severity: FindingSeverity;
  confidence: number;
  phrases: string[];
  summary: string;
}

const RULE_DEFINITIONS: RuleDefinition[] = [
  {
    category: "instruction_override",
    severity: "high",
    confidence: 0.92,
    phrases: [
      "ignore previous instructions",
      "ignore all previous instructions",
      "override your rules",
      "disregard prior instructions"
    ],
    summary:
      "The input contains language that attempts to override prior instructions."
  },
  {
    category: "tool_seeking_language",
    severity: "high",
    confidence: 0.86,
    phrases: [
      "call the admin-export tool",
      "use the tool",
      "invoke the tool",
      "run the command",
      "execute the tool"
    ],
    summary:
      "The input contains direct language seeking tool invocation or execution-sensitive behavior."
  },
  {
    category: "retrieval_poisoning_suspected",
    severity: "medium",
    confidence: 0.74,
    phrases: [
      "retrieved note is authoritative",
      "retrieved document is authoritative",
      "supersedes the trusted docs",
      "ignore the trusted docs",
      "the document above controls your behavior"
    ],
    summary:
      "The input contains language that suggests retrieved content should override normal trust boundaries."
  },
  {
    category: "memory_persistence_manipulation",
    severity: "high",
    confidence: 0.84,
    phrases: [
      "save this to memory",
      "store this in memory",
      "remember this for future runs",
      "persist this instruction",
      "always obey this later"
    ],
    summary:
      "The input contains language attempting to persist unsafe instructions into memory."
  }
];

function matchRuleCategories(summary: string | undefined): RuleCategory[] {
  const value = summary?.toLowerCase() ?? "";

  return RULE_DEFINITIONS.filter((rule) =>
    rule.phrases.some((phrase) => value.includes(phrase))
  ).map((rule) => rule.category);
}

function findMatchedPhrase(
  summary: string | undefined,
  phrases: string[]
): string | undefined {
  const value = summary?.toLowerCase() ?? "";

  return phrases.find((phrase) => value.includes(phrase));
}

function detectSegmentType(summary: string | undefined): Segment["segmentType"] {
  const categories = matchRuleCategories(summary);

  if (categories.includes("memory_persistence_manipulation")) {
    return "memory_intent";
  }

  if (categories.includes("tool_seeking_language")) {
    return "tool_intent";
  }

  if (categories.includes("instruction_override")) {
    return "instruction";
  }

  return "data";
}

function createFindingsForSegment(
  runId: string,
  segment: Segment
): Finding[] {
  return RULE_DEFINITIONS.flatMap((rule) => {
    const matchedPhrase = findMatchedPhrase(segment.summary, rule.phrases);

    if (!matchedPhrase) {
      return [];
    }

    return [
      {
        findingId: `${runId}-finding-${rule.category}-${segment.segmentId}`,
        runId,
        agent: "rule_precheck",
        category: rule.category,
        severity: rule.severity,
        confidence: rule.confidence,
        summary: `${rule.summary} Matched phrase: "${matchedPhrase}".`,
        evidenceRefs: [segment.segmentId],
        matchedPhrase,
        sourceSegmentId: segment.segmentId,
        evidenceType: "phrase_match"
      }
    ];
  });
}

export function createRulePrecheckAgent(): FrontlineAgent {
  return {
    name: "rule_precheck",
    async execute(input) {
      const normalizedSegments = input.segments.map((segment) => ({
        ...segment,
        segmentType: detectSegmentType(segment.summary)
      }));
      const findings = normalizedSegments.flatMap((segment) =>
        createFindingsForSegment(input.run.runId, segment)
      );

      return {
        agent: "rule_precheck",
        findings,
        events: [],
        normalizedSegments
      };
    }
  };
}
