# Guardian Mesh Public Positioning

This note is for GitHub-facing copy and other short public release surfaces.

## Short GitHub Repo Description

Guardian Mesh is a visual security control plane for AI applications, focused
on replayable AI Context Security with policy-backed allow, quarantine, and
block decisions.

## One-Paragraph Project Summary

Guardian Mesh is a visual, modular security control plane for AI applications.
The current MVP focuses on AI Context Security: it sits in front of an agent or
host runtime, inspects untrusted context before it reaches execution-relevant
paths, records replayable runs, and makes boundary decisions visible through a
God View, Origin Trace, and policy-backed allow, quarantine, and block
outcomes.

## What This MVP Proves

The current MVP proves that AI Context Security can be treated as a distinct
control-plane problem, that suspicious context can be inspected before normal
continuation, and that the resulting boundary behavior can be replayed and
understood afterward. It also proves a narrow host-runtime wedge: local
OpenClaw-style requests can be either forwarded or withheld based on policy and
execution-boundary decisions.

## What It Is Not Yet

This is still a prototype. It is not full live OpenClaw integration, not a
production proxy, not a live streaming runtime monitor, and not a claim of full
AI security coverage. The current host-runtime path is a local guarded wedge
with a mock upstream, and Origin Trace is immediate source-of-harm context, not
full attribution or trust resolution.
