function need(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. Run the tests through tests/e2e/playwright.config.ts.`);
  return value;
}

export const SUPABASE_URL = need("E2E_SUPABASE_URL");
// These tests write and delete data, so they must never reach a hosted project.
if (!/^http:\/\/localhost:\d+$/.test(SUPABASE_URL)) {
  throw new Error(`E2E tests run against the local Supabase stack only, got ${SUPABASE_URL}`);
}

export const ANON_KEY = need("E2E_ANON_KEY");
export const SERVICE_KEY = need("E2E_SERVICE_KEY");
export const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:3101";

/** Names the results file, e.g. "old" or "new". */
export const LABEL = process.env.E2E_LABEL ?? "run";

/** Highest plan checkpoint the build under test has reached. 0 is the original code. */
export const CHECKPOINT = Number(process.env.E2E_CHECKPOINT ?? 0);

/** True when the build under test should already meet the pass conditions of checkpoint `cp`. */
export const reached = (cp: number): boolean => CHECKPOINT >= cp;
