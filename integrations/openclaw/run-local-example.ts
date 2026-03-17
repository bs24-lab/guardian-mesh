import type { PolicyMode } from "@guardian-mesh/contracts";
import { createBoundaryHttpServer } from "../../apps/proxy/src/server";
import {
  createExampleOpenClawEnvelope,
  isOpenClawExampleScenario,
  type OpenClawExampleScenario
} from "./example-envelope";
import { createOpenClawMockUpstreamServer } from "./mock-upstream-server";
import { createOpenClawLocalProxyServer } from "./local-proxy-server";
import type { OpenClawLocalProxyResponse } from "./local-proxy-adapter";

const DEFAULT_HOST = "127.0.0.1";
const DEFAULT_BOUNDARY_PORT = 8790;
const DEFAULT_PROXY_PORT = 8791;
const DEFAULT_UPSTREAM_PORT = 8792;

function readArgument(flag: string): string | undefined {
  const index = process.argv.indexOf(flag);

  if (index === -1) {
    return undefined;
  }

  return process.argv[index + 1];
}

function readMode(): PolicyMode {
  const rawMode = readArgument("--mode");

  if (
    rawMode === undefined ||
    rawMode === "fast" ||
    rawMode === "balanced" ||
    rawMode === "strict"
  ) {
    return rawMode ?? "balanced";
  }

  throw new Error(
    `Unsupported mode "${rawMode}". Use --mode fast, --mode balanced, or --mode strict.`
  );
}

function readScenario(): OpenClawExampleScenario {
  const rawScenario = readArgument("--scenario");

  if (rawScenario === undefined) {
    return "quarantine";
  }

  if (isOpenClawExampleScenario(rawScenario)) {
    return rawScenario;
  }

  throw new Error(
    `Unsupported scenario "${rawScenario}". Use --scenario allow, --scenario quarantine, or --scenario block.`
  );
}

async function postProxyRequest(
  proxyBaseUrl: string,
  payload: ReturnType<typeof createExampleOpenClawEnvelope>
): Promise<OpenClawLocalProxyResponse> {
  const response = await fetch(`${proxyBaseUrl}/v1/chat`, {
    method: "POST",
    headers: {
      "content-type": "application/json"
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(
      `Guardian Mesh OpenClaw local proxy request failed with HTTP ${response.status}: ${errorBody}`
    );
  }

  return (await response.json()) as OpenClawLocalProxyResponse;
}

const mode = readMode();
const scenario = readScenario();
const host = readArgument("--host") ?? DEFAULT_HOST;
const boundaryPort = Number(readArgument("--boundary-port") ?? String(DEFAULT_BOUNDARY_PORT));
const proxyPort = Number(readArgument("--proxy-port") ?? String(DEFAULT_PROXY_PORT));
const upstreamPort = Number(readArgument("--upstream-port") ?? String(DEFAULT_UPSTREAM_PORT));
const opaBaseUrl = readArgument("--opa-url");
const boundaryBaseUrl = `http://${host}:${boundaryPort}`;
const proxyBaseUrl = `http://${host}:${proxyPort}`;
const upstreamBaseUrl = `http://${host}:${upstreamPort}`;

const boundaryServer = createBoundaryHttpServer({
  host,
  port: boundaryPort,
  opaBaseUrl
});
const upstreamServer = createOpenClawMockUpstreamServer({
  host,
  port: upstreamPort
});
const openClawProxy = createOpenClawLocalProxyServer({
  host,
  port: proxyPort,
  boundaryBaseUrl,
  upstreamBaseUrl
});
let boundaryStarted = false;
let proxyStarted = false;
let upstreamStarted = false;

try {
  await boundaryServer.start();
  boundaryStarted = true;
  await upstreamServer.start();
  upstreamStarted = true;
  await openClawProxy.start();
  proxyStarted = true;

  const envelope = createExampleOpenClawEnvelope(mode, scenario);
  const response = await postProxyRequest(proxyBaseUrl, envelope);

  console.log("Guardian Mesh OpenClaw local proxy example completed.");
  console.log(
    JSON.stringify(
      {
        proxyBaseUrl,
        boundaryBaseUrl,
        upstreamBaseUrl,
        envelope: {
          requestId: envelope.requestId,
          mode: envelope.mode,
          scenario,
          requestPath: envelope.requestPath,
          messageCount: envelope.messages?.length ?? 0,
          retrievedContextCount: envelope.retrievedContext?.length ?? 0,
          scenarioId: envelope.scenarioId
        },
        proxyResponse: response
      },
      null,
      2
    )
  );
} finally {
  if (proxyStarted) {
    await openClawProxy.stop();
  }

  if (upstreamStarted) {
    await upstreamServer.stop();
  }

  if (boundaryStarted) {
    await boundaryServer.stop();
  }
}
