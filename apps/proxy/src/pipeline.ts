export interface PipelineStep {
  name: string;
  purpose: string;
}

export const proxyPipeline: PipelineStep[] = [
  {
    name: "ingress_gateway",
    purpose: "Receive and normalize untrusted input before the host runtime."
  },
  {
    name: "security_agent_mesh",
    purpose: "Run first-party frontline security agents."
  },
  {
    name: "policy_coordinator",
    purpose: "Resolve policy outcomes through the explicit decision layer."
  },
  {
    name: "execution_boundary",
    purpose: "Gate what may execute, persist, or propagate."
  },
  {
    name: "replay_logging",
    purpose: "Record the run for God View and replay."
  }
];
