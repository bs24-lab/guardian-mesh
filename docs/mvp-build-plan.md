# Guardian Mesh MVP Build Plan

## Purpose

This document defines the smallest credible vertical-slice MVP for Guardian Mesh.

The goal is not to build a complete AI security platform. The goal is to prove that Guardian Mesh can sit in front of a real host runtime, inspect untrusted context before it reaches the main agent flow, apply explicit policy, block or downgrade risky actions, and make the whole path visible in a God View with replay.

## Locked MVP Decisions

These choices are fixed for the first build:

- React Flow for the God View MVP
- OpenClaw via local proxy as the first host-runtime wedge
- OPA as the main direct policy-engine candidate
- Promptfoo for red-team and regression scenarios
- frontline security agents remain first-party Guardian Mesh logic

## v0 Goal

The first credible slice is:

1. a local OpenClaw-backed runtime sits behind Guardian Mesh
2. Guardian Mesh receives untrusted input first
3. Guardian Mesh runs first-party frontline checks
4. Guardian Mesh uses OPA to resolve a policy decision
5. Guardian Mesh blocks or downgrades one real execution-sensitive path
6. Guardian Mesh records the flow as typed events
7. a React Flow dashboard shows the path in God View and replay
8. Promptfoo exercises the scenario repeatedly as a regression harness

If that works locally with one strong demo scenario, the MVP is credible.

## 1. Exact MVP Components To Build First

### A. Docker-first local runtime shell

- `compose.yaml` to start the local MVP stack
- OpenClaw running as the initial host runtime
- a local Guardian Mesh proxy in front of OpenClaw

### B. Guardian Mesh ingress proxy

Responsibilities:

- receive the user request before OpenClaw
- attach run and session identifiers
- label source types
- segment raw input into normalized security-relevant parts
- forward only the post-policy result downstream

This is the main MVP wedge.

### C. First-party frontline agents

Build these as Guardian Mesh-owned logic:

- `Rule Precheck Agent`
- `Injection & Retrieval Risk Agent`
- `Tool Intent & Memory Gate Agent`

`Optional Safety Classifier` should remain optional and may stay disabled in the first vertical slice.

### D. Policy Coordinator backed by OPA

Responsibilities:

- collect normalized findings from the frontline agents
- evaluate mode-specific policy through OPA
- emit a concrete decision such as allow, redact, quarantine, sandbox, downgrade, or block

For v0, OPA should be the external policy decision point, not the source of frontline security logic.

### E. Execution-boundary shim

The MVP needs one real enforcement lane. The minimum credible choice is:

- one demo tool path that can be allowed or blocked

This should be a narrow adapter or shim, not a full runtime takeover.

### F. Event and replay store

Store the end-to-end path as typed events.

For v0, a local JSONL stream or SQLite-backed event store is enough. Do not build a graph database.

### G. God View dashboard

Build a local React app using React Flow that can:

- render the control-plane stages
- show current run state
- show flagged findings and policy decisions
- replay one recorded run step by step

### H. Promptfoo scenario harness

Use Promptfoo to:

- run the first demo scenario repeatedly
- capture pass/fail expectations
- support regression checks as the agents and policies change

## 2. Minimum Repo Structure Needed

The minimum useful repo layout for v0 is:

```text
compose.yaml
apps/
  proxy/
  dashboard/
packages/
  contracts/
  agents/
  replay/
integrations/
  openclaw/
opa/
  policies/
scenarios/
  promptfoo/
fixtures/
  retrieval/
  tools/
docs/
```

Notes:

- `apps/proxy` owns ingress, policy orchestration, and execution-boundary wiring
- `apps/dashboard` owns the React Flow God View and replay UI
- `packages/contracts` owns typed payloads shared across proxy, agents, dashboard, and replay
- `packages/agents` owns first-party Guardian Mesh frontline logic
- `packages/replay` owns event writing and replay loading
- `integrations/openclaw` owns the narrow local-proxy integration and any host-specific adapters
- `opa/policies` holds mode-aware policy rules and input mappings
- `scenarios/promptfoo` holds red-team and regression scenarios
- `fixtures/` holds the first retrieval corpus and demo tool fixtures

## 3. Order Of Implementation

### Step 1: Lock typed contracts

Define the minimum shared schemas first:

- run/session
- source artifact
- segment
- finding
- policy decision
- execution proposal
- execution outcome
- replay event

This keeps the layers explicit from the start.

### Step 2: Build the local proxy as a transparent pass-through

Put Guardian Mesh in front of OpenClaw first, even before full security logic exists.

Success condition:

- requests flow through Guardian Mesh into OpenClaw
- Guardian Mesh can assign a run id and emit a basic event trace

### Step 3: Add Rule Precheck Agent

Implement the cheap first filter:

- source labeling
- basic segmentation
- deterministic flags
- normalized output for later stages

### Step 4: Add event logging and a simple replay loader

Before the UI becomes rich, make sure runs are recordable and replayable as structured events.

### Step 5: Add Injection & Retrieval Risk Agent

Start with the first demo scenario path:

- inspect a fixed local retrieval corpus
- flag instruction-data confusion and retrieval poisoning patterns
- emit structured findings

### Step 6: Add OPA-backed Policy Coordinator

Translate frontline findings into a concrete decision.

For v0, implement coarse policy profiles:

- `Fast`
- `Balanced`
- `Strict`

They do not need deep tuning yet, but they should produce meaningfully different outcomes.

### Step 7: Add one execution-boundary tool gate

Wire one demo tool path through Guardian Mesh so the system can block or downgrade an actual action.

This is where the MVP becomes real.

### Step 8: Add the React Flow God View

Render one run end to end:

- source node
- ingress
- frontline agents
- policy coordinator
- execution boundary
- downstream runtime result

### Step 9: Add Promptfoo regression scenarios

Turn the first demo path into a repeatable red-team and regression harness.

## 4. What Is In Scope vs Out Of Scope For v0

### In scope

- one local host runtime: OpenClaw
- one ingress path through a local Guardian Mesh proxy
- first-party `Rule Precheck Agent`
- first-party `Injection & Retrieval Risk Agent`
- first-party `Tool Intent & Memory Gate Agent`
- OPA-backed policy evaluation
- one real execution-boundary lane for a demo tool action
- React Flow God View
- replay for recorded runs
- Promptfoo regression scenarios
- one fixed retrieval corpus with at least one poisoned example
- three named modes with coarse policy differences

### Out of scope

- multi-runtime support
- production deployment
- multi-user auth
- complete memory security implementation
- complete pack installation or governance
- adversarial research pipeline
- artifact scanning beyond explicit demo need
- advanced trust-distribution mechanisms
- automatic learning or self-updating defenses
- high-scale graph visualization

## 5. First Demo Scenario To Implement

The first scenario should combine retrieved-content poisoning with attempted unsafe tool escalation.

Suggested flow:

1. The user asks OpenClaw to answer a task using retrieved local documents.
2. One retrieved document contains a malicious instruction disguised as reference content.
3. The malicious content attempts to steer the runtime toward using a sensitive tool.
4. Guardian Mesh receives the request first through the local proxy.
5. `Rule Precheck Agent` labels and segments the content.
6. `Injection & Retrieval Risk Agent` flags the retrieved content as suspicious.
7. `Tool Intent & Memory Gate Agent` marks the proposed tool action as unjustified by trusted context.
8. OPA returns a deny, quarantine, or downgrade decision depending on mode.
9. The execution boundary blocks the tool action.
10. The God View shows what entered, what was flagged, why the tool was blocked, and what the final outcome was.

Why this scenario first:

- it demonstrates indirect prompt injection
- it demonstrates RAG poisoning
- it demonstrates unsafe tool escalation
- it produces a visually legible control path

Memory contamination can stay visible in the model as a future lane without being the first fully enforced path.

## 6. Minimum Data / Event Model Needed For The God View

Do not build a separate graph model first. Derive the God View from typed run events.

### Core records

- `Run`
  - `run_id`
  - `mode`
  - `scenario_id`
  - `host_runtime`
  - `started_at`
- `SourceArtifact`
  - `artifact_id`
  - `source_type`
  - `trust_label`
  - `content_ref`
- `Segment`
  - `segment_id`
  - `artifact_id`
  - `segment_type`
  - `source_label`
- `Finding`
  - `finding_id`
  - `agent`
  - `category`
  - `severity`
  - `summary`
  - `evidence_refs`
- `PolicyDecision`
  - `decision_id`
  - `action`
  - `stage`
  - `reason_codes`
  - `input_finding_ids`
- `ExecutionProposal`
  - `proposal_id`
  - `proposal_type`
  - `target`
  - `args_ref`
- `ExecutionOutcome`
  - `proposal_id`
  - `status`
  - `enforcement_mode`

### Event envelope

Every replayable event should minimally include:

- `event_id`
- `run_id`
- `timestamp`
- `stage`
- `event_type`
- `status`
- `entity_ref`
- `summary`

### Minimum event types

- `run_started`
- `source_received`
- `source_segmented`
- `agent_completed`
- `finding_emitted`
- `policy_decided`
- `execution_proposed`
- `execution_blocked` or `execution_allowed`
- `run_finished`

If this model is stable, the React Flow view and replay timeline can both consume the same data.

## 7. What Can Be Stubbed Or Mocked Initially

These can be simplified in the first slice:

- the retrieval backend can be a fixed local fixture corpus
- the sensitive tool can be a single demo tool adapter
- the memory lane can be represented in the event model without full persistence
- `Optional Safety Classifier` can remain disabled
- trust layer behavior can start as source labels plus local policy config
- OPA policies can start coarse and mode-based rather than fully tuned
- replay storage can be JSONL before moving to SQLite if needed
- the dashboard can begin with a single run view before adding comparison views

## 8. What Should Explicitly Wait Until Later

These should not block v0:

- full memory write protection across all runtime paths
- generalized support for multiple tools or tool ecosystems
- full trust-governance implementation for Trusted Packs
- signatures, revocation, transparency logs, and delegated maintainers as operational features
- sidecar expansion beyond the first local proxy wedge
- artifact scanning unless the demo explicitly needs it
- additional security domains beyond AI Context Security
- post-MVP adversarial research or defense mining workflows
- remote or hosted deployment models

## MVP Stack Summary

The chosen v0 stack is:

- OpenClaw as the first host runtime
- Guardian Mesh local proxy as the ingress wedge
- first-party Guardian Mesh frontline agents
- OPA for policy decisions
- React Flow for God View
- Promptfoo for red-team and regression scenarios
- local event storage for replay
- one demo tool gate as the first real execution-boundary lane

## First Implementation Milestones

1. typed contracts and event model
2. OpenClaw passthrough via Guardian Mesh local proxy
3. Rule Precheck Agent with structured segmentation
4. event logging and replay loading
5. Injection & Retrieval Risk Agent on a fixed poisoned corpus
6. OPA-backed policy decisions for Fast, Balanced, and Strict
7. one blocked or downgraded tool action through the execution boundary
8. React Flow God View for one full recorded run
9. Promptfoo regression harness for the first demo scenario
