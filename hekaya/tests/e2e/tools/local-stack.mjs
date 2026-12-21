// Reads the URL and keys of the local Supabase stack started with `npx supabase start`.
// Run directly, it prints them as JSON.
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

// The path as Windows spells it: a build that mixes "c:" and "C:" bundles Next twice and no page works.
export const HEKAYA_DIR = fs.realpathSync.native(path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../.."));

/** Throws unless the stack is running on this machine, so a hosted project can never be used by mistake. */
export function readLocalStack() {
  let out;
  try {
    out = execSync("npx supabase status -o env", { cwd: HEKAYA_DIR, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  } catch {
    throw new Error("The local Supabase stack is not running. Start it from hekaya/ with: npx supabase start");
  }
  const env = {};
  for (const line of out.split(/\r?\n/)) {
    const match = line.match(/^([A-Z0-9_]+)="?([^"]*)"?$/);
    if (match) env[match[1]] = match[2];
  }
  const local = /^http:\/\/(127\.0\.0\.1|localhost):(\d+)$/.exec(env.API_URL ?? "");
  if (!local || !env.ANON_KEY || !env.SERVICE_ROLE_KEY) {
    throw new Error(`Unexpected local stack status (API_URL=${env.API_URL ?? "missing"}).`);
  }
  // "localhost", not 127.0.0.1: the app's auth cookie name is derived from this host.
  return { url: `http://localhost:${local[2]}`, anonKey: env.ANON_KEY, serviceKey: env.SERVICE_ROLE_KEY };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify(readLocalStack()));
}
