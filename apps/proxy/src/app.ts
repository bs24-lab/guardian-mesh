import {
  type HostRuntimeIngressRequest,
  type ProxyIngressRequest
} from "@guardian-mesh/contracts";
import { InMemoryReplayStore, type EventLogWriter } from "@guardian-mesh/replay";
import { createAgentOrchestrator } from "./stages/agent-orchestration";
import { createExecutionBoundary } from "./stages/execution-boundary";
import { createIngressGateway } from "./stages/ingress";
import {
  processLocalBoundaryRequest,
  type BoundaryRunResult,
  type LocalBoundaryOptions
} from "./local-boundary";
import { createPolicyCoordinator } from "./stages/policy-coordinator";
import { createReplayLoggingStage } from "./stages/replay-logging";

export interface ProxyApp {
  describe(): Record<string, unknown>;
  acceptBoundaryRequest(request: ProxyIngressRequest): Promise<BoundaryRunResult>;
  acceptHostRuntimeInput(
    request: HostRuntimeIngressRequest
  ): Promise<BoundaryRunResult>;
}

export interface ProxyAppOptions {
  replayStore?: EventLogWriter;
  replayFilePathResolver?: (runId: string) => string;
  opaBaseUrl?: string;
}

export function createProxyApp(options: ProxyAppOptions = {}): ProxyApp {
  const replay = options.replayStore ?? new InMemoryReplayStore();

  const ingress = createIngressGateway();
  const agentOrchestrator = createAgentOrchestrator();
  const policy = createPolicyCoordinator();
  const executionBoundary = createExecutionBoundary();
  const replayLogging = createReplayLoggingStage();
  const boundaryOptions: LocalBoundaryOptions = {
    replayStore: replay,
    replayFilePathResolver: options.replayFilePathResolver,
    opaBaseUrl: options.opaBaseUrl
  };

  return {
    describe() {
      return {
        service: "guardian-mesh-proxy",
        status: "local-boundary-ready",
        ingress: ingress.name,
        agentOrchestrator: agentOrchestrator.name,
        agents: [
          "rule_precheck",
          "injection_retrieval_risk",
          "tool_intent_memory_gate"
        ],
        policyCoordinator: policy.name,
        executionBoundary: executionBoundary.name,
        replayLogging: replayLogging.name,
        replayStore: replay.constructor.name,
        acceptedInputKinds: ["demo_fixture", "host_runtime"],
        hostRuntimeSeams: ["openclaw_local_proxy"],
        acceptedHostRuntimes: ["local_demo", "openclaw"]
      };
    },
    acceptBoundaryRequest(request) {
      return processLocalBoundaryRequest(request, boundaryOptions);
    },
    acceptHostRuntimeInput(request) {
      return processLocalBoundaryRequest(request, boundaryOptions);
    }
  };
}
