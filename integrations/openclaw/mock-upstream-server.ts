import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import {
  isOpenClawLocalProxyEnvelope,
  type OpenClawLocalProxyEnvelope,
  type OpenClawMockUpstreamResponse
} from "./local-proxy-adapter";

export interface OpenClawMockUpstreamServer {
  start(): Promise<void>;
  stop(): Promise<void>;
}

export interface CreateOpenClawMockUpstreamServerOptions {
  port?: number;
  host?: string;
}

function getRequestBody(request: IncomingMessage): Promise<string> {
  return new Promise((resolveBody, reject) => {
    let body = "";

    request.setEncoding("utf8");
    request.on("data", (chunk) => {
      body += chunk;

      if (body.length > 1024 * 1024) {
        reject(new Error("OpenClaw mock upstream request exceeded the 1MB limit."));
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

function buildOutputText(envelope: OpenClawLocalProxyEnvelope): string {
  const lastUserMessage = [...(envelope.messages ?? [])]
    .reverse()
    .find((message) => message.role === "user")?.content;

  if (lastUserMessage) {
    return `Mock OpenClaw upstream accepted the passthrough request and generated a local response for: ${lastUserMessage}`;
  }

  if (envelope.content) {
    return `Mock OpenClaw upstream accepted passthrough content: ${envelope.content.slice(0, 140)}`;
  }

  return "Mock OpenClaw upstream accepted the passthrough request and produced a local response.";
}

function createMockUpstreamResponse(
  envelope: OpenClawLocalProxyEnvelope
): OpenClawMockUpstreamResponse {
  return {
    responseId: `openclaw-mock-response-${Date.now()}`,
    requestId: envelope.requestId,
    runtime: "openclaw_mock_local",
    status: "responded",
    outputText: buildOutputText(envelope),
    messageCount: envelope.messages?.length ?? 0,
    retrievedContextCount: envelope.retrievedContext?.length ?? 0
  };
}

export function createOpenClawMockUpstreamServer(
  options: CreateOpenClawMockUpstreamServerOptions = {}
): OpenClawMockUpstreamServer {
  const host = options.host ?? "127.0.0.1";
  const port = options.port ?? Number(process.env.GUARDIAN_MESH_OPENCLAW_UPSTREAM_PORT ?? "8792");

  const server = createServer(async (request, response) => {
    try {
      if (request.method === "GET" && request.url === "/healthz") {
        sendJson(response, 200, {
          status: "ok",
          service: "guardian-mesh-openclaw-mock-upstream"
        });
        return;
      }

      if (request.method === "GET" && request.url === "/upstream-info") {
        sendJson(response, 200, {
          service: "guardian-mesh-openclaw-mock-upstream",
          acceptedEndpoint: "/v1/chat",
          responseType: "OpenClawMockUpstreamResponse"
        });
        return;
      }

      if (request.method === "POST" && request.url === "/v1/chat") {
        const rawBody = await getRequestBody(request);
        const payload = JSON.parse(rawBody) as unknown;

        if (!isOpenClawLocalProxyEnvelope(payload)) {
          sendJson(response, 400, {
            error:
              "Request body must match the OpenClawLocalProxyEnvelope shape for the mock upstream."
          });
          return;
        }

        sendJson(response, 200, createMockUpstreamResponse(payload));
        return;
      }

      sendJson(response, 404, { error: "OpenClaw mock upstream endpoint not found." });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unknown OpenClaw mock upstream error.";

      sendJson(response, 500, { error: message });
    }
  });

  return {
    start() {
      return new Promise((resolveStart, reject) => {
        server.once("error", reject);
        server.listen(port, host, () => {
          server.off("error", reject);
          console.log(`Guardian Mesh OpenClaw mock upstream listening on http://${host}:${port}`);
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
