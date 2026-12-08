import { execFileSync } from "node:child_process";
import path from "node:path";
import { defineConfig } from "@playwright/test";
import { SPLASH_OFF } from "./support/splash";

// The local stack's keys are read once here; worker processes inherit them through the environment.
if (!process.env.E2E_SUPABASE_URL) {
  try {
    const stack = JSON.parse(
      execFileSync(process.execPath, [path.join(__dirname, "tools", "local-stack.mjs")], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }),
    ) as { url: string; anonKey: string; serviceKey: string };
    process.env.E2E_SUPABASE_URL = stack.url;
    process.env.E2E_ANON_KEY = stack.anonKey;
    process.env.E2E_SERVICE_KEY = stack.serviceKey;
  } catch {
    // Stack down: tests can still be listed. A run stops in serve.mjs with the reason.
    process.env.E2E_SUPABASE_URL = "http://localhost:54321";
    process.env.E2E_ANON_KEY = "stack-not-running";
    process.env.E2E_SERVICE_KEY = "stack-not-running";
  }
}

// E2E_TARGET=new (default) tests the working tree, E2E_TARGET=old the original commit. Playwright
// builds and starts that copy before the run and stops it after, so no server is left running.
const TARGETS = { new: { ref: "worktree", port: 3102 }, old: { ref: "dd739de", port: 3101 } } as const;
const targetName = (process.env.E2E_TARGET ?? "new") as keyof typeof TARGETS;
const target = TARGETS[targetName];
if (!target) throw new Error(`E2E_TARGET must be one of: ${Object.keys(TARGETS).join(", ")}`);
process.env.E2E_BASE_URL = `http://localhost:${target.port}`;
process.env.E2E_LABEL ??= targetName;

export default defineConfig({
  testDir: ".",
  testMatch: "*.spec.ts",
  outputDir: "test-results",
  // One worker: the scenarios share one database, and signOut() revokes every session of a user.
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 180_000,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL,
    channel: "chrome",
    // The production CSP allows only https:// for Supabase, and the local stack is http://.
    bypassCSP: true,
    locale: "ar-AE",
    storageState: SPLASH_OFF,
    viewport: { width: 1280, height: 800 },
    trace: "retain-on-failure",
  },
  webServer: {
    command: `node tools/serve.mjs ${target.ref} ${target.port}`,
    cwd: __dirname,
    url: `http://localhost:${target.port}/about`,
    reuseExistingServer: false,
    timeout: 600_000,
    stdout: "ignore",
  },
});
