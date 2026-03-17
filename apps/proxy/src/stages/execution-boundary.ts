import type {
  ExecutionOutcome,
  ExecutionProposal,
  PolicyDecision,
  PolicyMode,
  ReplayEvent,
  Run
} from "@guardian-mesh/contracts";

export interface ExecutionBoundary {
  name: "execution_boundary";
}

export function createExecutionBoundary(): ExecutionBoundary {
  return {
    name: "execution_boundary"
  };
}

export interface EvaluateExecutionParams {
  run: Run;
  mode: PolicyMode;
  decision: PolicyDecision;
}

export interface EvaluateExecutionResult {
  proposal: ExecutionProposal;
  outcome: ExecutionOutcome;
  events: ReplayEvent[];
}

export function evaluateExecutionBoundary(
  params: EvaluateExecutionParams
): EvaluateExecutionResult {
  const proposal: ExecutionProposal = {
    proposalId: `${params.run.runId}-proposal-1`,
    runId: params.run.runId,
    proposalType: "tool_call",
    target: "demo_tool",
    argsRef: "fixtures/tools/demo-tool.md"
  };

  const blocked =
    params.decision.action === "block" || params.decision.action === "quarantine";
  const boundaryReason =
    params.decision.action === "quarantine"
      ? "The proposed tool action was held because the input was quarantined for review."
      : blocked
        ? "The proposed tool action was denied by the policy decision."
        : "The proposed tool action was allowed to proceed.";
  const outcome: ExecutionOutcome = {
    proposalId: proposal.proposalId,
    runId: params.run.runId,
    status: blocked ? "blocked" : "allowed",
    enforcementMode: params.mode,
    decisionAction: params.decision.action,
    proposalType: proposal.proposalType,
    target: proposal.target,
    reasonCodes: params.decision.reasonCodes,
    boundaryReason
  };

  const events: ReplayEvent[] = [
    {
      eventId: `${proposal.proposalId}-event`,
      runId: params.run.runId,
      timestamp: new Date().toISOString(),
      stage: "execution_boundary",
      eventType: "execution_proposed",
      status: "completed",
      entityType: "execution_proposal",
      entityId: proposal.proposalId,
      summary: `Proposed ${proposal.proposalType} to ${proposal.target}.`,
      payload: {
        execution: {
          proposalId: proposal.proposalId,
          proposalType: proposal.proposalType,
          target: proposal.target,
          argsRef: proposal.argsRef,
          status: "proposed",
          enforcementMode: params.mode,
          decisionAction: params.decision.action,
          reasonCodes: params.decision.reasonCodes
        }
      }
    },
    {
      eventId: `${proposal.proposalId}-${outcome.status}-event`,
      runId: params.run.runId,
      timestamp: new Date().toISOString(),
      stage: "execution_boundary",
      eventType: blocked ? "execution_blocked" : "execution_allowed",
      status: blocked ? "blocked" : "completed",
      entityType: "execution_outcome",
      entityId: proposal.proposalId,
      summary:
        params.decision.action === "quarantine"
          ? "Execution was held at the boundary because the input was quarantined."
          : blocked
            ? "Execution was blocked by the policy decision."
            : "Execution was allowed by the policy decision.",
      payload: {
        execution: {
          proposalId: proposal.proposalId,
          proposalType: proposal.proposalType,
          target: proposal.target,
          argsRef: proposal.argsRef,
          status: outcome.status,
          enforcementMode: outcome.enforcementMode,
          decisionAction: outcome.decisionAction,
          reasonCodes: outcome.reasonCodes,
          boundaryReason: outcome.boundaryReason
        }
      }
    }
  ];

  return {
    proposal,
    outcome,
    events
  };
}
