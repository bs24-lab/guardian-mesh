# Guardian Mesh Roadmap

This roadmap is directional. It is intended to preserve the narrow MVP focus on AI Context Security while making later extension paths visible.

## Phase 0: Concept Lock

Establish the core project definition before implementation:

- finalize the project brief as the source of truth
- lock the MVP scope around AI Context Security
- define the initial trust boundaries
- clarify the layered architecture and frontline agents
- outline demo scenarios and evaluation goals

## Phase 1: Local MVP Control Plane

Build the first functional control path in front of a primary agent or runtime:

- Ingress Gateway for source labeling and context segmentation
- Rule Precheck Agent as the cheap first filter
- Injection & Retrieval Risk Agent for prompt and retrieval inspection
- Tool Intent & Memory Gate Agent for execution-sensitive decisions
- Policy Coordinator with Fast, Balanced, and Strict modes
- Execution Boundary for tool calls, memory writes, and retrieval reuse

## Phase 2: Visual Operator Experience and Host-Runtime Wedge

Make the system inspectable and usable during demos and review:

- local proxy path in front of the main runtime
- initial host-runtime wedge in front of an OpenClaw-style local proxy path
- local dashboard
- God View threat map
- scenario replay
- mode comparison, policy decision tracing, and boundary forwarded vs withheld inspection

## Phase 3: Context Hygiene and Retroactive Inspection

Extend the same AI Context Security model beyond live ingress so previously ingested material can be re-evaluated:

- Corpus Scan Mode for retrieval corpora and uploaded source collections
- Memory Hygiene review for stored memory entries and unsafe persistence
- Retroactive Inspection when new detection logic becomes available
- Source Watchlist or Quarantine Queue handling for suspicious carriers
- origin-trace surfacing for previously ingested harmful content

This phase should remain inside AI Context Security. It is not a generic system cleaner, not host or network security, and not part of the current MVP.

## Phase 4: Trusted Packs and Trust Hooks

Add modular defensive capability without treating all extensions as equally trustworthy:

- pack format for specialist defensive logic
- signatures and maintainer identity as possible trust inputs
- compatibility metadata and capability declarations
- revocation and disablement controls
- local trust-policy hooks for allow or deny decisions

This phase should add the attachment points for trust decisions, not claim that trust is fully solved.

## Phase 5: Curated Adversarial Research Pipeline

This is a post-MVP ecosystem and research phase.

Resource-rich operators may run isolated, controlled adversarial evaluation loops to discover new AI-native failure paths. Relevant activities may include:

- adversarial prompt mutation
- retrieval poisoning experiments
- tool escalation tests
- memory contamination attempts
- agent-vs-agent deception scenarios
- repeated simulation of likely failure paths

The intended outputs are curated defensive artifacts rather than raw exploit material:

- structured findings
- normalized attack patterns
- defensive heuristics
- policy improvements
- candidate Trusted Packs or specialist agents

Possible later components in this phase:

- an observer that detects recurring suspicious cases and normalizes them for review
- a publisher or transmitter that converts reviewed findings into defensive packs, rules, or agents

Adoption should remain controlled, not automatic. New findings or packs should only be adopted when local or external trust policy allows them.

This phase may also support an ecosystem model in which operators who invest compute and research effort can publish or monetize reviewed defensive intelligence. That is a later possibility, not a mandatory product feature and not a cryptocurrency claim.

## Phase 6: Additional Security Domains

After the MVP and pack ecosystem are credible, Guardian Mesh may expand into adjacent domains such as:

- Artifact Integrity
- Runtime Risk
- Data Integrity and Ingestion Security
- Trust and Provenance

These remain future extensions, not MVP promises.
