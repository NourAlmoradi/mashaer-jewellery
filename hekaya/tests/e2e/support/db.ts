import { execFileSync, spawnSync } from "node:child_process";
import { SERVICE_KEY, SUPABASE_URL } from "./env";

const DB_CONTAINER = "supabase_db_hekaya";
const AUTH_CONTAINER = "supabase_auth_hekaya";

const serviceHeaders = {
  apikey: SERVICE_KEY,
  Authorization: `Bearer ${SERVICE_KEY}`,
};

/** Runs SQL as the postgres superuser inside the local database container. */
export function sql(query: string): string {
  return execFileSync(
    "docker",
    ["exec", "-i", DB_CONTAINER, "psql", "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1", "-tA", "-c", query],
    { encoding: "utf8" },
  ).trim();
}

/** Calls the local Supabase API with the service role key (bypasses RLS). Throws on a non-2xx answer. */
export async function api<T = unknown>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(SUPABASE_URL + path, {
    method,
    headers: { ...serviceHeaders, "Content-Type": "application/json", Prefer: "return=representation" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${method} ${path} -> ${response.status} ${text}`);
  return (text ? JSON.parse(text) : null) as T;
}

/** Uploads (or replaces) a file in a public bucket and returns its public URL. */
export async function uploadFile(bucket: string, path: string, bytes: Buffer, contentType: string): Promise<string> {
  const response = await fetch(`${SUPABASE_URL}/storage/v1/object/${bucket}/${path}`, {
    method: "POST",
    headers: { ...serviceHeaders, "Content-Type": contentType, "x-upsert": "true", "cache-control": "3600" },
    body: new Uint8Array(bytes),
  });
  if (!response.ok) throw new Error(`upload ${bucket}/${path} -> ${response.status} ${await response.text()}`);
  return publicUrl(bucket, path);
}

export function publicUrl(bucket: string, path: string): string {
  return `${SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}`;
}

/** File paths (not folders) directly under `prefix` in a bucket. */
export async function listFiles(bucket: string, prefix = ""): Promise<string[]> {
  const response = await fetch(`${SUPABASE_URL}/storage/v1/object/list/${bucket}`, {
    method: "POST",
    headers: { ...serviceHeaders, "Content-Type": "application/json" },
    body: JSON.stringify({ prefix, limit: 1000 }),
  });
  if (!response.ok) throw new Error(`list ${bucket}/${prefix} -> ${response.status} ${await response.text()}`);
  const rows = (await response.json()) as { id: string | null; name: string }[];
  return rows.filter((row) => row.id).map((row) => prefix + row.name);
}

/** Removes files from a bucket by path. Missing files are ignored. */
export async function removeFiles(bucket: string, paths: string[]): Promise<void> {
  const response = await fetch(`${SUPABASE_URL}/storage/v1/object/${bucket}`, {
    method: "DELETE",
    headers: { ...serviceHeaders, "Content-Type": "application/json" },
    body: JSON.stringify({ prefixes: paths }),
  });
  if (!response.ok) throw new Error(`remove ${bucket} -> ${response.status} ${await response.text()}`);
}

/** How many auth-server log lines written since `since` contain `text`. */
export function authLogCount(since: Date, text: string): number {
  const result = spawnSync("docker", ["logs", "--since", since.toISOString(), AUTH_CONTAINER], { encoding: "utf8" });
  const log = (result.stdout ?? "") + (result.stderr ?? "");
  return log.split(text).length - 1;
}

/** How many times the auth server answered GET /user since `since` (browser and server calls together). */
export const authUserHits = (since: Date): number => authLogCount(since, '"path":"/user"');

/** How many sessions the auth server refreshed since `since`. */
export const tokenRefreshes = (since: Date): number => authLogCount(since, '"action":"token_refreshed"');
