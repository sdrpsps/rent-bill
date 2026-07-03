import { disconnectPrisma } from "./db/prisma.js";
import { runCli } from "./cli.js";

try {
  await runCli(process.argv.slice(2));
} finally {
  await disconnectPrisma();
}
