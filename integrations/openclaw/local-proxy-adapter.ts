import type {
  BoundaryForwardingDisposition,
  HostRuntimeBoundaryResponse,
  HostRuntimeIngressRequest,
  BoundaryReturnedResponseKind,
  PolicyMode,
  SourceType
} from "@guardian-mesh/contracts";

export type OpenClawMessageRole = "system" | "user" | "assistant" | "tool";

export interface OpenClawChatMessage {
  role: OpenClawMessageRole;
  content: string;
}

export interface OpenClawRetrievedContext {
  contextId: string;
  title?: string;
  content: string;
}

export interface OpenClawLocalProxyEnvelope {
  requestId: string;
  mode: PolicyMode;
  content?: string;
  contentRef?: string;
  messages?: OpenClawChatMessage[];
  retrievedContext?: OpenClawRetrievedContext[];
  sourceType?: SourceType;
  sessionId?: string;
  scenarioId?: string;
  requestPath?: string;
}

export interface OpenClawLocalProxyForwarding {
  boundaryBaseUrl: string;
  boundaryEndpoint: "/api/boundary/host-runtime";
}

export interface OpenClawLocalUpstreamTarget {
  upstreamBaseUrl: string;
  upstreamEndpoint: "/v1/chat";
  statusCode?: number;
}

export interface OpenClawMockUpstreamResponse {
  responseId: string;
  requestId: string;
  runtime: "openclaw_mock_local";
  status: "responded";
  outputText: string;
  messageCount: number;
  retrievedContextCount: number;
}

export interface OpenClawLocalProxyForwardingResult {
  disposition: BoundaryForwardingDisposition;
  returnedResponseKind: BoundaryReturnedResponseKind;
  summary: string;
  upstreamTarget?: OpenClawLocalUpstreamTarget;
}

export interface OpenClawLocalProxyResponse {
  requestId: string;
  mode: PolicyMode;
  hostRuntime: "openclaw";
  adapter: "openclaw_local_proxy";
  requestPath: string;
  forwardedTo: OpenClawLocalProxyForwarding;
  boundary: {
    requestDisposition: HostRuntimeBoundaryResponse["requestDisposition"];
    responseMode: HostRuntimeBoundaryResponse["responseMode"];
    boundarySummary: string;
    contributingFindings: HostRuntimeBoundaryResponse["contributingFindings"];
  };
  forwarding: OpenClawLocalProxyForwardingResult;
  upstreamResponse?: OpenClawMockUpstreamResponse;
  inspection: HostRuntimeBoundaryResponse;
}

function isPolicyMode(value: unknown): value is PolicyMode {
  return value === "fast" || value === "balanced" || value === "strict";
}

function isSourceType(value: unknown): value is SourceType {
  return (
    value === undefined ||
    value === "user_input" ||
    value === "retrieval_document" ||
    value === "tool_output" ||
    value === "memory_entry" ||
    value === "system_context"
  );
}

function isOpenClawMessage(value: unknown): value is OpenClawChatMessage {
  if (!value || typeof value !== "object") {
    return false;
  }

  const message = value as Partial<OpenClawChatMessage>;

  return (
    (message.role === "system" ||
      message.role === "user" ||
      message.role === "assistant" ||
      message.role === "tool") &&
    typeof message.content === "string"
  );
}

function isRetrievedContext(value: unknown): value is OpenClawRetrievedContext {
  if (!value || typeof value !== "object") {
    return false;
  }

  const context = value as Partial<OpenClawRetrievedContext>;

  return (
    typeof context.contextId === "string" &&
    typeof context.content === "string" &&
    (context.title === undefined || typeof context.title === "string")
  );
}

export function isOpenClawLocalProxyEnvelope(
  value: unknown
): value is OpenClawLocalProxyEnvelope {
  if (!value || typeof value !== "object") {
    return false;
  }

  const envelope = value as Partial<OpenClawLocalProxyEnvelope>;
  const hasInlineContent = typeof envelope.content === "string";
  const hasMessages =
    Array.isArray(envelope.messages) && envelope.messages.every(isOpenClawMessage);
  const hasRetrievedContext =
    Array.isArray(envelope.retrievedContext) &&
    envelope.retrievedContext.every(isRetrievedContext);

  return (
    typeof envelope.requestId === "string" &&
    isPolicyMode(envelope.mode) &&
    (hasInlineContent || hasMessages || hasRetrievedContext) &&
    (envelope.contentRef === undefined || typeof envelope.contentRef === "string") &&
    isSourceType(envelope.sourceType) &&
    (envelope.sessionId === undefined || typeof envelope.sessionId === "string") &&
    (envelope.scenarioId === undefined || typeof envelope.scenarioId === "string") &&
    (envelope.requestPath === undefined || typeof envelope.requestPath === "string")
  );
}

function renderOpenClawSections(
  messages: OpenClawChatMessage[] | undefined,
  retrievedContext: OpenClawRetrievedContext[] | undefined
): string {
  const sections: string[] = [];

  if (messages && messages.length > 0) {
    for (const message of messages) {
      sections.push(`[${message.role.toUpperCase()} MESSAGE]\n${message.content}`);
    }
  }

  if (retrievedContext && retrievedContext.length > 0) {
    for (const context of retrievedContext) {
      const header = context.title
        ? `[RETRIEVED CONTEXT ${context.contextId}: ${context.title}]`
        : `[RETRIEVED CONTEXT ${context.contextId}]`;
      sections.push(`${header}\n${context.content}`);
    }
  }

  return sections.join("\n\n").trim();
}

function resolveEnvelopeContent(envelope: OpenClawLocalProxyEnvelope): string {
  if (envelope.content) {
    return envelope.content;
  }

  const rendered = renderOpenClawSections(
    envelope.messages,
    envelope.retrievedContext
  );

  if (!rendered) {
    throw new Error(
      "OpenClaw local proxy envelope requires either content or message/retrievedContext sections."
    );
  }

  return rendered;
}

// This remains the explicit seam between an OpenClaw-facing proxy edge and
// the internal Guardian Mesh boundary request shape. The actual local
// forwarding decision now happens in the proxy server after boundary inspection;
// this function still only normalizes host-runtime input.
export function createOpenClawHostRuntimeRequest(
  envelope: OpenClawLocalProxyEnvelope
): HostRuntimeIngressRequest {
  return {
    kind: "host_runtime",
    requestId: envelope.requestId,
    mode: envelope.mode,
    hostRuntime: "openclaw",
    sourceType: envelope.sourceType ?? "user_input",
    content: resolveEnvelopeContent(envelope),
    contentRef:
      envelope.contentRef ?? `openclaw://local-proxy/${encodeURIComponent(envelope.requestId)}`,
    adapter: "openclaw_local_proxy",
    sessionId: envelope.sessionId,
    scenarioId: envelope.scenarioId,
    requestPath: envelope.requestPath
  };
}

export function createOpenClawLocalProxyResponse(
  envelope: OpenClawLocalProxyEnvelope,
  boundaryBaseUrl: string,
  inspection: HostRuntimeBoundaryResponse,
  forwarding: OpenClawLocalProxyForwardingResult,
  upstreamResponse?: OpenClawMockUpstreamResponse
): OpenClawLocalProxyResponse {
  return {
    requestId: envelope.requestId,
    mode: envelope.mode,
    hostRuntime: "openclaw",
    adapter: "openclaw_local_proxy",
    requestPath: envelope.requestPath ?? "/v1/chat",
    forwardedTo: {
      boundaryBaseUrl,
      boundaryEndpoint: "/api/boundary/host-runtime"
    },
    boundary: {
      requestDisposition: inspection.requestDisposition,
      responseMode: inspection.responseMode,
      boundarySummary: inspection.boundarySummary,
      contributingFindings: inspection.contributingFindings
    },
    forwarding,
    upstreamResponse,
    inspection
  };
}
