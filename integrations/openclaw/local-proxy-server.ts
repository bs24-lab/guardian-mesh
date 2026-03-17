import type {
  BoundaryForwardingDisposition,
  BoundaryReturnedResponseKind,
  HostRuntimeBoundaryResponse,
  ReplayBoundaryPayload,
  ReplayEvent
} from "@guardian-mesh/contracts";
import { JsonlReplayStore, type EventLogWriter } from "@guardian-mesh/replay";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  createOpenClawHostRuntimeRequest,
  createOpenClawLocalProxyResponse,
  isOpenClawLocalProxyEnvelope,
  type OpenClawLocalProxyEnvelope,
  type OpenClawLocalProxyForwardingResult,
  type OpenClawLocalProxyResponse,
  type OpenClawMockUpstreamResponse
} from "./local-proxy-adapter";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const defaultReplayPath = resolve(repoRoot, "runtime", "replay");
const DEFAULT_BOUNDARY_BASE_URL =
  process.env.GUARDIAN_MESH_BOUNDARY_URL ?? "http://127.0.0.1:8787";
const DEFAULT_UPSTREAM_BASE_URL =
  process.env.GUARDIAN_MESH_OPENCLAW_UPSTREAM_URL ?? "http://127.0.0.1:8792";

export interface OpenClawLocalProxyServer {
  start(): Promise<void>;
  stop(): Promise<void>;
}

export interface CreateOpenClawLocalProxyServerOptions {
  port?: number;
  host?: string;
  boundaryBaseUrl?: string;
  upstreamBaseUrl?: string;
  replayStore?: EventLogWriter;
}

interface ForwardingResolution {
  forwarding: OpenClawLocalProxyForwardingResult;
  upstreamResponse?: OpenClawMockUpstreamResponse;
}

function getRequestBody(request: IncomingMessage): Promise<string> {
  return new Promise((resolveBody, reject) => {
    let body = "";

    request.setEncoding("utf8");
    request.on("data", (chunk) => {
      body += chunk;

      if (body.length > 1024 * 1024) {
        reject(new Error("OpenClaw local proxy request exceeded the 1MB limit."));
        request.destroy();
      }
    });
    request.on("end", () => resolveBody(body));
    request.on("error", reject);
  });
}

function sendJson(
  response: ServerResponse,
  statusCode: number,
  payload: unknown
): void {
  response.statusCode = statusCode;
  response.setHeader("content-type", "application/json");
  response.end(JSON.stringify(payload, null, 2));
}

function uniqueCategories(inspection: HostRuntimeBoundaryResponse): string[] {
  return [
    ...new Set(
      inspection.contributingFindings.map((finding) => finding.category)
    )
  ];
}

function buildReturnedResponseKind(
  inspection: HostRuntimeBoundaryResponse
): BoundaryReturnedResponseKind {
  if (inspection.responseMode === "passthrough") {
    return "passthrough_upstream";
  }

  if (inspection.responseMode === "guarded") {
    return "guarded_local";
  }

  return "denied_local";
}

function buildForwardingDisposition(
  inspection: HostRuntimeBoundaryResponse
): BoundaryForwardingDisposition {
  return inspection.requestDisposition === "allow" ? "forwarded" : "withheld";
}

async function forwardToBoundary(
  boundaryBaseUrl: string,
  envelope: OpenClawLocalProxyEnvelope
): Promise<HostRuntimeBoundaryResponse> {
  const boundaryRequest = createOpenClawHostRuntimeRequest(envelope);
  const response = await fetch(`${boundaryBaseUrl}/api/boundary/host-runtime`, {
    method: "POST",
    headers: {
      "content-type": "application/json"
    },
    body: JSON.stringify(boundaryRequest)
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(
      `OpenClaw local proxy could not forward to Guardian Mesh boundary: HTTP ${response.status} ${errorBody}`
    );
  }

  return (await response.json()) as HostRuntimeBoundaryResponse;
}

async function forwardToLocalUpstream(
  upstreamBaseUrl: string,
  envelope: OpenClawLocalProxyEnvelope
): Promise<{ statusCode: number; payload: OpenClawMockUpstreamResponse }> {
  const response = await fetch(`${upstreamBaseUrl}/v1/chat`, {
    method: "POST",
    headers: {
      "content-type": "application/json"
    },
    body: JSON.stringify(envelope)
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(
      `OpenClaw local proxy could not forward to the local upstream: HTTP ${response.status} ${errorBody}`
    );
  }

  return {
    statusCode: response.status,
    payload: (await response.json()) as OpenClawMockUpstreamResponse
  };
}

async function resolveForwarding(
  inspection: HostRuntimeBoundaryResponse,
  envelope: OpenClawLocalProxyEnvelope,
  upstreamBaseUrl: string
): Promise<ForwardingResolution> {
  const returnedResponseKind = buildReturnedResponseKind(inspection);
  const disposition = buildForwardingDisposition(inspection);

  if (inspection.requestDisposition !== "allow") {
    const summary =
      inspection.requestDisposition === "quarantine"
        ? "Forwarding withheld. Guardian Mesh returned a guarded local response instead of passthrough."
        : "Forwarding denied. Guardian Mesh returned a denied local response instead of passthrough.";

    return {
      forwarding: {
        disposition,
        returnedResponseKind,
        summary
      }
    };
  }

  const upstreamResult = await forwardToLocalUpstream(upstreamBaseUrl, envelope);

  return {
    forwarding: {
      disposition,
      returnedResponseKind,
      summary:
        "Request forwarded to the local OpenClaw mock upstream after Guardian Mesh allowed passthrough.",
      upstreamTarget: {
        upstreamBaseUrl,
        upstreamEndpoint: "/v1/chat",
        statusCode: upstreamResult.statusCode
      }
    },
    upstreamResponse: upstreamResult.payload
  };
}

function createBoundaryReturnedPayload(
  inspection: HostRuntimeBoundaryResponse,
  forwarding: OpenClawLocalProxyForwardingResult
): ReplayBoundaryPayload {
  return {
    requestDisposition: inspection.requestDisposition,
    responseMode: inspection.responseMode,
    finalDecision: inspection.finalDecision,
    executionOutcome: inspection.executionOutcome,
    reasonCodes: inspection.reasonCodes,
    contributingCategories: uniqueCategories(inspection),
    boundarySummary: inspection.boundarySummary,
    forwardingDisposition: forwarding.disposition,
    returnedResponseKind: forwarding.returnedResponseKind,
    forwardingTarget: forwarding.upstreamTarget
      ? `${forwarding.upstreamTarget.upstreamBaseUrl}${forwarding.upstreamTarget.upstreamEndpoint}`
      : undefined
  };
}

function createBoundaryReturnedEvent(
  inspection: HostRuntimeBoundaryResponse,
  forwarding: OpenClawLocalProxyForwardingResult
): ReplayEvent {
  return {
    eventId: `${inspection.runId}-event-boundary-response-returned`,
    runId: inspection.runId,
    timestamp: new Date().toISOString(),
    stage: "execution_boundary",
    eventType: "boundary_response_returned",
    status: forwarding.disposition === "forwarded" ? "completed" : "blocked",
    entityType: "boundary_response",
    entityId: `${inspection.runId}-boundary-response`,
    summary: forwarding.summary,
    payload: {
      boundary: createBoundaryReturnedPayload(inspection, forwarding)
    }
  };
}

async function appendForwardingReplayEvent(
  replayStore: EventLogWriter,
  inspection: HostRuntimeBoundaryResponse,
  forwarding: OpenClawLocalProxyForwardingResult
): Promise<void> {
  await replayStore.append(createBoundaryReturnedEvent(inspection, forwarding));
}

export function createOpenClawLocalProxyServer(
  options: CreateOpenClawLocalProxyServerOptions = {}
): OpenClawLocalProxyServer {
  const host = options.host ?? "127.0.0.1";
  const port = options.port ?? Number(process.env.GUARDIAN_MESH_OPENCLAW_PROXY_PORT ?? "8791");
  const boundaryBaseUrl = options.boundaryBaseUrl ?? DEFAULT_BOUNDARY_BASE_URL;
  const upstreamBaseUrl = options.upstreamBaseUrl ?? DEFAULT_UPSTREAM_BASE_URL;
  const replayStore =
    options.replayStore ?? new JsonlReplayStore(defaultReplayPath);

  const server = createServer(async (request, response) => {
    try {
      if (request.method === "GET" && request.url === "/healthz") {
        sendJson(response, 200, {
          status: "ok",
          service: "guardian-mesh-openclaw-proxy",
          boundaryBaseUrl,
          upstreamBaseUrl
        });
        return;
      }

      if (request.method === "GET" && request.url === "/proxy-info") {
        sendJson(response, 200, {
          service: "guardian-mesh-openclaw-proxy",
          adapter: "openclaw_local_proxy",
          acceptedEndpoint: "/v1/chat",
          boundaryTarget: `${boundaryBaseUrl}/api/boundary/host-runtime`,
          upstreamTarget: `${upstreamBaseUrl}/v1/chat`,
          forwardingRule:
            "Allowed requests forward to the local upstream. Quarantined and blocked requests return local guarded or denied responses."
        });
        return;
      }

      if (request.method === "POST" && request.url === "/v1/chat") {
        const rawBody = await getRequestBody(request);
        const payload = JSON.parse(rawBody) as unknown;

        if (!isOpenClawLocalProxyEnvelope(payload)) {
          sendJson(response, 400, {
            error:
              "Request body must match the OpenClawLocalProxyEnvelope shape for /v1/chat."
          });
          return;
        }

        const inspection = await forwardToBoundary(boundaryBaseUrl, payload);
        const resolved = await resolveForwarding(
          inspection,
          payload,
          upstreamBaseUrl
        );
        await appendForwardingReplayEvent(replayStore, inspection, resolved.forwarding);

        const proxyResponse = createOpenClawLocalProxyResponse(
          payload,
          boundaryBaseUrl,
          inspection,
          resolved.forwarding,
          resolved.upstreamResponse
        );

        sendJson(response, 200, proxyResponse);
        return;
      }

      sendJson(response, 404, { error: "OpenClaw local proxy endpoint not found." });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unknown OpenClaw local proxy error.";

      sendJson(response, 500, { error: message });
    }
  });

  return {
    start() {
      return new Promise((resolveStart, reject) => {
        server.once("error", reject);
        server.listen(port, host, () => {
          server.off("error", reject);
          console.log(`Guardian Mesh OpenClaw local proxy listening on http://${host}:${port}`);
          console.log("POST /v1/chat");
          resolveStart();
        });
      });
    },
    stop() {
      return new Promise((resolveStop, reject) => {
        server.close((error) => {
          if (error) {
            reject(error);
            return;
          }

          resolveStop();
        });
      });
    }
  };
}
