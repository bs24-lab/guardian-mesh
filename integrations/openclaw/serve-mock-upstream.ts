import { createOpenClawMockUpstreamServer } from "./mock-upstream-server";

function readArgument(flag: string): string | undefined {
  const index = process.argv.indexOf(flag);

  if (index === -1) {
    return undefined;
  }

  return process.argv[index + 1];
}

const host = readArgument("--host");
const portValue = readArgument("--port");

const server = createOpenClawMockUpstreamServer({
  host,
  port: portValue ? Number(portValue) : undefined
});

await server.start();
