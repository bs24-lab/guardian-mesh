import type { HostRuntimeIngressRequest } from "@guardian-mesh/contracts";
import { JsonlReplayStore } from "@guardian-mesh/replay";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createProxyApp, type ProxyApp } from "./app";
import { toHostRuntimeBoundaryResponse } from "./boundary-semantics";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const defaultReplayPath = resolve(repoRoot, "runtime", "replay");

export interface BoundaryHttpServer {
  start(): Promise<void>;
  stop(): Promise<void>;
}

export interface CreateBoundaryHttpServerOptions {
  port?: number;
  host?: string;
  opaBaseUrl?: string;
}

function getRequestBody(request: IncomingMessage): Promise<string> {
  return new Promise((resolveBody, reject) => {
    let body = "";

    request.setEncoding("utf8");
    request.on("data", (chunk) => {
      body += chunk;

      if (body.length > 1024 * 1024) {
        reject(new Error("Request body exceeded the 1MB local boundary limit."));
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

function isHostRuntimeIngressRequest(
  value: unknown
): value is HostRuntimeIngressRequest {
  if (!value || typeof value !== "object") {
    return false;
  }

  const request = value as Partial<HostRuntimeIngressRequest>;

  return (
    request.kind === "host_runtime" &&
    (request.mode === "fast" ||
      request.mode === "balanced" ||
      request.mode === "strict") &&
    request.hostRuntime === "openclaw" &&
    typeof request.requestId === "string" &&
    typeof request.sourceType === "string" &&
    typeof request.content === "string" &&
    typeof request.contentRef === "string" &&
    typeof request.adapter === "string"
  );
}

function createProxyForHttp(options: CreateBoundaryHttpServerOptions): ProxyApp {
  const replayStore = new JsonlReplayStore(defaultReplayPath);

  return createProxyApp({
    replayStore,
    replayFilePathResolver: (runId) => replayStore.getRunFilePath(runId),
    opaBaseUrl: options.opaBaseUrl
  });
}

export function createBoundaryHttpServer(
  options: CreateBoundaryHttpServerOptions = {}
): BoundaryHttpServer {
  const host = options.host ?? "127.0.0.1";
  const port = options.port ?? Number(process.env.GUARDIAN_MESH_PROXY_PORT ?? "8787");
  const app = createProxyForHttp(options);

  const server = createServer(async (request, response) => {
    try {
      if (request.method === "GET" && request.url === "/healthz") {
        sendJson(response, 200, {
          status: "ok",
          service: "guardian-mesh-proxy",
          boundary: "local"
        });
        return;
      }

      if (request.method === "GET" && request.url === "/api/boundary") {
        sendJson(response, 200, {
          service: "guardian-mesh-proxy",
          boundary: "local",
          acceptedInputKinds: ["host_runtime"],
          endpoint: "/api/boundary/host-runtime",
          responseSemantics: [
            "requestDisposition",
            "responseMode",
            "boundarySummary",
            "contributingFindings"
          ]
        });
        return;
      }

      if (request.method === "POST" && request.url === "/api/boundary/host-runtime") {
        const rawBody = await getRequestBody(request);
        const payload = JSON.parse(rawBody) as unknown;

        if (!isHostRuntimeIngressRequest(payload)) {
          sendJson(response, 400, {
            error:
              "Request body must match HostRuntimeIngressRequest for the local boundary endpoint."
          });
          return;
        }

        const result = await app.acceptHostRuntimeInput(payload);
        sendJson(response, 200, toHostRuntimeBoundaryResponse(result));
        return;
      }

      sendJson(response, 404, { error: "Boundary endpoint not found." });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unknown boundary server error.";

      sendJson(response, 500, { error: message });
    }
  });

  return {
    start() {
      return new Promise((resolveStart, reject) => {
        server.once("error", reject);
        server.listen(port, host, () => {
          server.off("error", reject);
          console.log(`Guardian Mesh local boundary listening on http://${host}:${port}`);
          console.log("POST /api/boundary/host-runtime");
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
