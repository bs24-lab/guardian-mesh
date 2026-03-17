import { createBoundaryHttpServer } from "./server";

const server = createBoundaryHttpServer();

await server.start();
