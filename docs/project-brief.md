# Guardian Mesh Project Brief

## Purpose

Guardian Mesh is a visual, modular security control plane for AI applications.

This document is the seed concept for the project. Its role is to establish the actual product direction before broader public-facing and process documents are expanded.

It is intended to serve as source material for:

- `README.md`
- `AGENTS.md`
- `docs/working-paper.md`

## MVP Scope

The MVP does not attempt to solve cybersecurity as a whole.

It focuses on one active domain:

- AI Context Security

In this project, AI Context Security means protecting the boundary where model instructions, retrieved content, memory, tools, and user inputs interact in the same operational flow.

The central concern is not general infrastructure defense. The concern is whether an AI application can safely interpret, route, persist, and act on context that may contain malicious or misleading content.

## Primary Risk Classes

The MVP is designed around four main risk classes:

1. indirect prompt injection
2. RAG or retrieved-content poisoning
3. unsafe tool escalation
4. memory contamination or unsafe persistence

These are grouped together because they often exploit the same structural weakness: natural-language instructions and natural-language data frequently travel through the same channel, even though they should not be trusted the same way.

## Product Thesis

The project starts from the following thesis:

- AI is becoming easier to use
- more non-traditional builders are creating software with AI
- security awareness does not automatically scale with accessibility
- natural-language data and natural-language instructions often occupy the same operational channel
- this creates trust-boundary failures
- Guardian Mesh exists to create an explicit, visual, extensible security layer for likely attack paths

This thesis is intentionally narrower than a general AI safety or platform security claim. The project is about operational defensive controls for AI application flows, especially where context handling creates hidden trust failures.

## System Role

Guardian Mesh is not the application itself and not the foundation model itself.

Its role is to sit around and between AI application flows as a control plane that:

- inspects context ingress
- classifies risk signals
- coordinates defensive checks
- applies policy decisions
- constrains execution when trust is insufficient
- records what happened for operator review

The emphasis is on explicit control surfaces rather than implicit best-effort safeguards.

## Core Architecture

The system is layered as follows:

1. Untrusted Sources
2. Ingress Gateway
3. Security Agent Mesh
4. Policy Coordinator
5. Execution Boundary
6. Trust Layer
7. Observability Layer

### Untrusted Sources

This layer includes all inputs that may carry unsafe instructions, poisoned content, or misleading signals.

Examples include:

- user-submitted text
- uploaded files
- retrieved documents
- web content
- plugin outputs
- prior memory records

Inputs in this layer should not be treated as trustworthy merely because they are syntactically valid or operationally convenient.

### Ingress Gateway

The Ingress Gateway is the first normalization and inspection boundary.

Its responsibilities may include:

- source labeling
- context segmentation
- metadata attachment
- initial rule-based or heuristic checks
- routing context to the appropriate defensive path

The main purpose of this layer is to stop raw context from flowing directly into model execution without explicit handling.

### Security Agent Mesh

The Security Agent Mesh is the modular defensive analysis layer.

It is composed of specialized agents or defensive components that evaluate context and execution intent from different perspectives. For the MVP, these agents should focus on AI Context Security risks rather than attempting universal coverage.

Possible responsibilities include:

- prompt-injection detection
- retrieval trust analysis
- tool-risk evaluation
- memory write safety checks
- cross-signal correlation between inputs and proposed actions

The term "mesh" here refers to a modular set of cooperating defensive agents rather than a generic distributed-systems claim.

## MVP Frontline Agent Matrix

The MVP should make the first-line defensive path concrete. A minimal initial agent set is:

1. Rule Precheck Agent
2. Injection & Retrieval Risk Agent
3. Tool Intent & Memory Gate Agent
4. Optional Safety Classifier

These agents do not imply full model autonomy or universal threat detection. They are the first operational set for AI Context Security in the MVP.

### 1. Rule Precheck Agent

Purpose:

- perform low-cost deterministic screening before heavier analysis
- normalize context into structured security-relevant segments
- catch obvious policy violations, malformed inputs, and source-metadata gaps early

Input types:

- user prompts
- retrieved passages
- tool call proposals
- memory write proposals
- source metadata and session metadata

Output schema:

```json
{
  "agent": "rule_precheck",
  "status": "pass | flag | block",
  "reasons": ["string"],
  "normalized_segments": [
    {
      "segment_id": "string",
      "type": "instruction | data | retrieval | tool_intent | memory_intent | unknown",
      "source": "string"
    }
  ],
  "risk_hints": ["string"],
  "confidence": 0.0
}
```

Backend type:

- deterministic rules
- schema validation
- pattern matching
- low-cost heuristics

When it runs:

- always at ingress before higher-cost agent evaluation
- before execution-boundary decisions on tool use, memory writes, or retrieval reuse

Which operating modes use it:

- Fast
- Balanced
- Strict

### 2. Injection & Retrieval Risk Agent

Purpose:

- evaluate indirect prompt injection and retrieved-content poisoning risk
- distinguish likely instruction-bearing text from data-bearing text
- assess whether retrieved context is attempting to override policy, role, or execution behavior

Input types:

- normalized prompt segments
- retrieved documents or chunks
- source labels and provenance metadata
- conversation state relevant to retrieval use

Output schema:

```json
{
  "agent": "injection_retrieval_risk",
  "status": "pass | suspicious | block",
  "risk_score": 0.0,
  "findings": [
    {
      "category": "indirect_prompt_injection | rag_poisoning | instruction_data_confusion",
      "severity": "low | medium | high | critical",
      "evidence": ["string"]
    }
  ],
  "recommended_action": "allow | isolate | redact | downgrade | block",
  "confidence": 0.0
}
```

Backend type:

- LLM-assisted classification
- retrieval-aware heuristics
- optional pack-specific detectors

When it runs:

- when untrusted text or retrieved content is present
- before retrieved content is reused in generation or passed toward tool-influencing context

Which operating modes use it:

- Fast: targeted or threshold-triggered use
- Balanced: default use
- Strict: default use with tighter thresholds and stronger blocking posture

### 3. Tool Intent & Memory Gate Agent

Purpose:

- inspect whether proposed tool use or memory persistence is justified by trusted context
- prevent unsafe tool escalation and unsafe persistence of suspicious content
- evaluate whether a proposed action exceeds the trust level of its triggering inputs

Input types:

- tool call proposals
- tool arguments
- memory write proposals
- relevant prompt and retrieval segments
- current trust and policy state

Output schema:

```json
{
  "agent": "tool_intent_memory_gate",
  "status": "pass | review | block",
  "action_type": "tool_call | memory_write | retrieval_reuse",
  "risk_score": 0.0,
  "required_boundary": "none | confirm | sandbox | human_review | deny",
  "justification": ["string"],
  "safe_transform": {
    "redacted_fields": ["string"],
    "downgraded_capability": "string"
  },
  "confidence": 0.0
}
```

Backend type:

- policy logic
- structured intent analysis
- targeted LLM reasoning for ambiguous cases

When it runs:

- whenever the system proposes a tool call
- whenever the system proposes a memory write or memory update
- whenever retrieved content is about to be reused as a basis for execution-relevant output

Which operating modes use it:

- Fast
- Balanced
- Strict

### 4. Optional Safety Classifier

Purpose:

- provide an additional classification pass for ambiguous, high-risk, or pack-specific scenarios
- support stricter deployments that want a second opinion before allowing sensitive actions

Input types:

- escalated findings from earlier agents
- candidate response or action plan
- tool and memory intents
- active pack metadata

Output schema:

```json
{
  "agent": "optional_safety_classifier",
  "status": "clear | caution | block",
  "policy_tags": ["string"],
  "escalation_reason": ["string"],
  "recommended_action": "allow | review | restrict | block",
  "confidence": 0.0
}
```

Backend type:

- classifier model
- compact LLM safety pass
- pack-provided specialist model or logic

When it runs:

- only on configured paths
- when earlier agents produce ambiguous or high-risk outputs
- when a deployment enables stricter review requirements

Which operating modes use it:

- Fast: usually disabled
- Balanced: optional on flagged paths
- Strict: commonly enabled

### Policy Coordinator

The Policy Coordinator turns risk findings into action.

It should:

- aggregate findings from the Security Agent Mesh
- resolve policy based on configured operating mode
- decide whether to allow, block, redact, isolate, downgrade, or require review
- provide explainable rationale for decisions

This is the layer where operating modes such as Fast, Balanced, and Strict are enforced.

### Execution Boundary

The Execution Boundary is the point where model actions, tool use, memory writes, or other sensitive operations are either permitted or constrained.

This layer exists to ensure that suspicious or insufficiently trusted context does not pass directly into high-impact execution.

In MVP terms, this boundary is especially relevant for:

- tool calls
- memory persistence
- retrieval-based answer generation
- system-prompt-adjacent instructions

More concretely, the Execution Boundary should decide whether the system may:

- execute a tool call at all
- execute a tool call only with downgraded capability, sanitized arguments, or sandboxing
- write new memory
- update or reinforce existing memory
- reuse retrieved content inside a final answer
- reuse retrieved content as justification for tool execution or memory persistence

This boundary should operate on structured findings from the agent mesh rather than informal model confidence alone. In the MVP, it is the main enforcement point for preventing suspicious context from turning into tool side effects, unsafe memory retention, or repeated reuse of poisoned retrieval content.

### Trust Layer

The Trust Layer tracks the basis on which decisions are made.

It should support concepts such as:

- source trust classification
- provenance indicators
- confidence scores
- policy state
- decision lineage

The goal is not perfect trust computation. The goal is to make trust assumptions explicit and usable across the system.

Guardian Mesh does not require a universal trust solution today. It does require an architectural point where trust decisions can later attach to the adoption of new defensive capability, so that new findings, packs, or specialist agents are only incorporated when some local or external trust policy permits it.

For extensibility, the Trust Layer should also be the attachment point for Trusted Packs and related trust metadata. That includes:

- pack identity and signatures
- delegated maintainer identity
- compatibility metadata for supported Guardian Mesh versions, agent interfaces, and policy schemas
- revocation state for packs, maintainers, or keys
- pack provenance and update lineage

This allows future specialist defensive capability to be added without treating all third-party logic as equally trustworthy. Trusted Packs should be installable and composable, but their trust basis should remain explicit, inspectable, and revocable.

### Observability Layer

The Observability Layer provides operator visibility into what the system saw, inferred, and decided.

It should support:

- event logging
- threat visualization
- scenario replay
- policy outcome tracing
- comparisons across operating modes

This layer is important because security controls that cannot be understood or audited will be difficult to trust or improve.

## Product Concepts

The product should expose several concepts clearly in the MVP and beyond.

### God View Threat Map

Guardian Mesh should provide a top-level visual threat map with drill-down capability.

The operator should be able to see:

- where risky context entered
- which agents or packs flagged it
- which policy decision was applied
- which execution paths were affected

The point of the God View is not decorative visualization. It is to make hidden AI trust-boundary failures legible.

### Replay Mode

The system should support replay mode for scenarios.

Replay mode should allow operators or evaluators to review:

- the original inputs
- the interpreted context path
- the defensive checks performed
- the final decision and resulting behavior

This supports both debugging and demonstration.

### Operating Modes

The system should support three operating modes:

- Fast
- Balanced
- Strict

These modes are intended to express policy posture and resource trade-offs, not just severity labels.

They should influence:

- how many defensive checks run
- which checks are required before action
- whether ambiguous cases are allowed, downgraded, or blocked
- how much latency and cost the user is willing to accept

Approximate token-usage expectations for the MVP are:

- Fast: ~1.0x-1.15x
- Balanced: ~1.15x-1.6x
- Strict: ~1.6x-3.0x+

### Token, Cost, and Latency Trade-Offs

Guardian Mesh should make trade-offs explicit.

More defensive analysis can increase:

- token consumption
- compute cost
- latency

Stronger controls may also reduce convenience or require more operator review. The product should help users understand these trade-offs rather than hiding them behind a generic "secure mode" label.

The current expectation is:

- Fast is closest to baseline application cost and latency, using deterministic checks plus selective deeper review
- Balanced applies the standard defensive path for most production-like usage
- Strict assumes that higher friction is acceptable in exchange for broader checking and stronger execution gating

### Trusted Packs

The system should be modular enough to add future Trusted Packs for specialist defensive capability.

Examples of what packs may eventually cover include:

- domain-specific prompt attack detection
- ingestion validation
- runtime execution safeguards
- provenance and trust policies

New agents or packs should be addable over time as new vulnerabilities emerge. The architecture should therefore be extensible by design, even if the MVP starts narrow.

Trusted Packs should be treated as governed extensions rather than arbitrary plugins. At minimum, packs should be describable through:

- signed package identity
- delegated maintainer metadata
- declared compatibility targets
- required capabilities
- revocation and disablement controls

This gives the project a path to extensibility without weakening the trust model every time a new defensive pack is introduced.

## Future Capability: Context Hygiene

This is a later extension within the same AI Context Security domain, not a second product line and not an MVP feature.

The MVP focuses on inspecting what is entering now. A natural continuation is to inspect what is already inside the system: retrieval corpora, uploaded documents, stored memory entries, previously ingested sources, and suspicious source collections. Harmful context does not only arrive at ingress. It can also persist and remain available for future retrieval, execution, or memory reuse.

Context Hygiene is the working name for that extension. It may also include narrower operating ideas such as:

- Corpus Scan Mode for existing retrieval corpora and uploaded source collections
- Memory Hygiene for stored memory entries and unsafe persistence review
- Source Watchlist or Quarantine Queue for suspicious carriers that should not remain eligible for future use
- Retroactive Inspection when new detection logic becomes available and prior material needs to be re-evaluated

What this capability would do:

- scan an existing retrieval corpus for suspicious instructions or retrieval poisoning patterns
- rescan previously ingested sources after new detection rules, agents, or packs become available
- review stored memory entries for unsafe persistence or contaminated guidance
- identify suspicious carriers and quarantine them from future retrieval or reuse
- surface origin traces for previously ingested harmful content so operators can see where it entered and what contained it

What it would not be:

- not full trust attribution
- not actor attribution
- not general host, OS, or network security
- not a complete prevention guarantee
- not currently implemented in the MVP

## Future Capability: Adversarial Research Pipeline

This is a later ecosystem expansion, not an MVP feature.

Some operators may eventually run isolated, controlled adversarial evaluation loops to discover new AI-native failure paths. Those loops may include adversarial prompt mutation, retrieval poisoning experiments, tool escalation tests, memory contamination attempts, agent-vs-agent deception scenarios, and repeated simulation of likely failure paths.

The intended output is not raw exploit-sharing. It is reviewed defensive intelligence:

- structured findings and normalized attack patterns
- detection ideas, defensive heuristics, and policy improvements
- candidate Trusted Packs, rules, or specialist agents

A higher-level observer may detect recurring suspicious cases and normalize them for review rather than pushing them directly into production defenses. A later publisher or transmitter may package reviewed findings for others to adopt.

This fits naturally with Trusted Packs and future trust-layer extensions, but adoption must remain gated by external or local trust policy. Guardian Mesh should include a trust hook for this path without pretending that trust is already solved.

## Expansion Domains

The MVP focuses on AI Context Security first, but the architecture should support future security domains such as:

- Artifact Integrity
- Runtime Risk
- Data Integrity and Ingestion Security
- Trust and Provenance

These should be treated as later extension areas, not MVP promises.

## Open-Source Thesis

The project includes an explicit open-source thesis:

- one-person development can originate strong ideas but not always harden them fastest
- open source is part of the leverage model
- the project does not claim total security knowledge
- it aims to make defensive capability easier to extend as we learn more

This means Guardian Mesh should be shaped so that new defensive ideas, new packs, and improved policies can be incorporated without rethinking the whole system each time.

The open-source stance is not a branding choice. It is a practical acknowledgement that threat understanding evolves and defensive systems improve through iteration, scrutiny, and contribution.

## Design Constraints

The project should remain disciplined about what it is and is not.

It should not:

- become a generic distributed systems paper
- overclaim resilience or total security coverage
- present the MVP as a complete AI security platform
- present Context Hygiene as a generic system cleaner or endpoint-security replacement
- blur the distinction between untrusted content and trusted instruction
- collapse observability, policy, and enforcement into a single opaque component

It should:

- stay focused on AI Context Security in the MVP
- make trust boundaries explicit
- keep the architecture modular
- make operator understanding a first-class concern
- support future extension without pretending those extensions already exist

## Key Questions for Follow-On Documents

This brief should drive the next project documents by answering them at different levels of detail.

### For `README.md`

- What is Guardian Mesh in one clear sentence?
- Why does AI Context Security matter now?
- What does the product do at a high level?

### For `AGENTS.md`

- How should contributors and coding agents preserve scope discipline?
- Which claims should be treated cautiously?
- How should new material stay aligned with the layered architecture and MVP focus?

### For `docs/working-paper.md`

- Why do AI trust-boundary failures happen in practice?
- Why are these four risk classes the right MVP focus?
- What architectural and policy trade-offs matter most?
- Why is Context Hygiene a natural post-MVP continuation of the same trust-boundary model?

### For `docs/architecture.md`

- How should the current control-plane layers stay explicit as the repo grows?
- How should retroactive inspection and quarantine of stored context attach to the same architecture rather than a second subsystem?

## Summary

Guardian Mesh is a visual, modular security control plane for AI applications, starting with AI Context Security as its first operational domain.

The MVP focuses on indirect prompt injection, retrieved-content poisoning, unsafe tool escalation, and memory contamination. It uses a layered architecture to inspect untrusted inputs, coordinate defensive analysis, enforce policy, constrain execution, and provide operator visibility.

The project is intentionally extensible. A natural post-MVP extension is Context Hygiene: re-evaluating already-ingested retrieval, document, and memory material through the same trust-boundary logic used at ingress.

Future packs and domains may be added over time, but the immediate goal is a precise, credible MVP that makes AI trust-boundary failures visible and actionable.
