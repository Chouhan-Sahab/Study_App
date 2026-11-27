import { createApp } from "./app.js";
import { config, ensureStorage } from "./config.js";
import { prisma } from "./lib/prisma.js";

ensureStorage();
const app = createApp();

const server = app.listen(config.port, () => {
  console.log(`Study API running at http://localhost:${config.port}`);
});

async function shutdown() {
  server.close();
  await prisma.$disconnect();
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
