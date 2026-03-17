import type { PolicyMode } from "@guardian-mesh/contracts";
import type { OpenClawLocalProxyResponse } from "./local-proxy-adapter";
import {
  createExampleOpenClawEnvelope,
  isOpenClawExampleScenario,
  type OpenClawExampleScenario
} from "./example-envelope";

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

const mode = readMode();
const scenario = readScenario();
const proxyBaseUrl =
  readArgument("--proxy-url") ??
  `http://127.0.0.1:${process.env.GUARDIAN_MESH_OPENCLAW_PROXY_PORT ?? "8791"}`;
const envelope = createExampleOpenClawEnvelope(mode, scenario);

const response = await fetch(`${proxyBaseUrl}/v1/chat`, {
  method: "POST",
  headers: {
    "content-type": "application/json"
  },
  body: JSON.stringify(envelope)
});

if (!response.ok) {
  const errorBody = await response.text();
  throw new Error(
    `OpenClaw local proxy request failed with HTTP ${response.status}: ${errorBody}`
  );
}

const payload = (await response.json()) as OpenClawLocalProxyResponse;

console.log("Guardian Mesh OpenClaw proxy request completed.");
console.log(JSON.stringify(payload, null, 2));
