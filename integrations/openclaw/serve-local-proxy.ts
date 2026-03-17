import { createOpenClawLocalProxyServer } from "./local-proxy-server";

function readArgument(flag: string): string | undefined {
  const index = process.argv.indexOf(flag);

  if (index === -1) {
    return undefined;
  }

  return process.argv[index + 1];
}

const host = readArgument("--host");
const portValue = readArgument("--port");
const boundaryBaseUrl = readArgument("--boundary-url");
const upstreamBaseUrl = readArgument("--upstream-url");

const server = createOpenClawLocalProxyServer({
  host,
  port: portValue ? Number(portValue) : undefined,
  boundaryBaseUrl,
  upstreamBaseUrl
});

await server.start();
