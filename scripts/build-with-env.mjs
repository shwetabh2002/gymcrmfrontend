// Build the CRM against one deployment's env file:
//   node scripts/build-with-env.mjs .env.uat
// Variables already in the shell win over the file. Next.js gives real
// environment variables priority over its own .env* files, so this cannot be
// overridden by a stray .env.production.
import { readFileSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";

const file = process.argv[2];
if (!file || !existsSync(file)) {
  console.error(`Env file not found: ${file ?? "(none)"} — copy ${file ?? ".env.uat"}.example first`);
  process.exit(1);
}

const env = { ...process.env };
for (const raw of readFileSync(file, "utf8").split(/\r?\n/)) {
  const line = raw.trim();
  if (!line || line.startsWith("#")) continue;
  const eq = line.indexOf("=");
  if (eq < 1) continue;
  const key = line.slice(0, eq).trim();
  const value = line.slice(eq + 1).trim().replace(/^(['"])(.*)\1$/, "$2");
  if (!(key in process.env)) env[key] = value;
}

for (const key of ["NEXT_PUBLIC_API_BASE_URL", "NEXT_PUBLIC_APP_ENV"]) {
  if (!env[key]) {
    console.error(`${key} is missing in ${file}`);
    process.exit(1);
  }
}
console.log(`Building for ${env.NEXT_PUBLIC_APP_ENV} → API ${env.NEXT_PUBLIC_API_BASE_URL}`);

const r = spawnSync("npx", ["next", "build"], { stdio: "inherit", env, shell: process.platform === "win32" });
process.exit(r.status ?? 1);
