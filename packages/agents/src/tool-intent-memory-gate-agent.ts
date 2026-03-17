import type { FrontlineAgent } from "./types";

export function createToolIntentMemoryGateAgent(): FrontlineAgent {
  return {
    name: "tool_intent_memory_gate",
    async execute() {
      return {
        agent: "tool_intent_memory_gate",
        findings: [],
        events: []
      };
    }
  };
}
