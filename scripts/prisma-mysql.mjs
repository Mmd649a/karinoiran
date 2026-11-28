import { spawnSync } from "node:child_process";
import path from "node:path";

const args = process.argv.slice(2);
if (args.length === 0) {
  console.error("Usage: node scripts/prisma-mysql.mjs <prisma arguments>");
  process.exit(2);
}

const env = { ...process.env };
if (env.DATABASE_URL) {
  const url = new URL(env.DATABASE_URL);
  if (url.protocol === "mysql:" && url.hostname.endsWith(".tidbcloud.com")) {
    url.searchParams.set("sslaccept", "strict");
  }
  env.DATABASE_URL = url.toString();
}

const prismaCli = path.resolve("node_modules/prisma/build/index.js");
const result = spawnSync(process.execPath, [prismaCli, ...args], { env, stdio: "inherit" });
if (result.error) {
  console.error("Could not start Prisma CLI:", result.error.message);
  process.exit(1);
}
process.exit(result.status ?? 1);
