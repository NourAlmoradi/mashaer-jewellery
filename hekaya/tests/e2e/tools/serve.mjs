// Builds a copy of the app against the local Supabase stack and serves it with `next start`.
//   node tests/e2e/tools/serve.mjs <git-ref | worktree> <port>
// The copy lives in the OS temp folder, so the repository's own .next is never touched,
// and it holds no .env file, so it can only ever talk to the local stack.
import { execFileSync, spawn } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { HEKAYA_DIR, readLocalStack } from "./local-stack.mjs";

const [target, portArg] = process.argv.slice(2);
const port = Number(portArg);
if (!target || !Number.isInteger(port)) {
  console.error("usage: node tests/e2e/tools/serve.mjs <git-ref | worktree> <port>");
  process.exit(1);
}

// First, so a stopped stack ends the run before any copy or build.
let stack;
try {
  stack = readLocalStack();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

const REPO_DIR = path.dirname(HEKAYA_DIR);
const root = path.join(os.tmpdir(), "mashaer-e2e", `${target.replace(/[^\w.-]/g, "_")}-${port}`);
const appDir = path.join(root, "hekaya");
const modulesLink = path.join(appDir, "node_modules");
const realModules = path.join(HEKAYA_DIR, "node_modules");
const stampFile = path.join(root, ".built");

const git = (...args) => execFileSync("git", args, { cwd: REPO_DIR, encoding: "utf8" });

/** Tracked and untracked files of the app, minus ignored ones and the tests (the build does not use them). */
function worktreeFiles() {
  return git("ls-files", "-z", "-co", "--exclude-standard", "--", "hekaya")
    .split("\0")
    .filter((file) => file && !file.startsWith("hekaya/tests/") && fs.existsSync(path.join(REPO_DIR, file)));
}

/** Changes whenever the source to build changes, so an unchanged copy is not rebuilt. */
function fingerprint() {
  if (target !== "worktree") return `${git("rev-parse", target).trim()}:${port}`;
  const hash = crypto.createHash("sha1");
  for (const file of worktreeFiles()) {
    const stat = fs.statSync(path.join(REPO_DIR, file));
    hash.update(`${file}:${stat.size}:${stat.mtimeMs}\n`);
  }
  return `${hash.digest("hex")}:${port}`;
}

/** The copy's node_modules is a junction to the real folder; anything else means the copy is broken. */
function linkIsSound() {
  const stat = fs.lstatSync(modulesLink, { throwIfNoEntry: false });
  return !!stat?.isSymbolicLink() && fs.realpathSync(modulesLink) === fs.realpathSync(realModules);
}

function removeCopy() {
  // Unlink the junction before deleting anything, so the real node_modules is never touched.
  const stat = fs.lstatSync(modulesLink, { throwIfNoEntry: false });
  if (stat) {
    if (stat.isSymbolicLink()) fs.rmdirSync(modulesLink);
    else if (fs.realpathSync(modulesLink) === fs.realpathSync(realModules)) throw new Error(`${modulesLink} is the real node_modules; refusing to delete it`);
    if (stat.isSymbolicLink() && fs.lstatSync(modulesLink, { throwIfNoEntry: false })) throw new Error(`could not unlink ${modulesLink}`);
  }
  fs.rmSync(root, { recursive: true, force: true });
  if (!fs.existsSync(path.join(realModules, "next", "package.json"))) {
    throw new Error("the real node_modules is damaged; run npm install in hekaya/");
  }
}

function copySource() {
  fs.mkdirSync(root, { recursive: true });
  if (target === "worktree") {
    for (const file of worktreeFiles()) {
      const to = path.join(root, file);
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.copyFileSync(path.join(REPO_DIR, file), to);
    }
  } else {
    execFileSync("git", ["archive", "--format=tar", "-o", path.join(root, "source.tar"), target, "hekaya"], { cwd: REPO_DIR });
    execFileSync("tar", ["-xf", "source.tar"], { cwd: root });
    fs.rmSync(path.join(root, "source.tar"));
  }
  fs.symlinkSync(realModules, modulesLink, "junction");
}

const env = {
  ...process.env,
  NEXT_PUBLIC_SUPABASE_URL: stack.url,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: stack.anonKey,
  SUPABASE_SERVICE_ROLE_KEY: stack.serviceKey,
  NEXT_PUBLIC_SITE_URL: `http://localhost:${port}`,
  NEXT_TELEMETRY_DISABLED: "1",
};
const next = path.join(realModules, "next", "dist", "bin", "next");

const print = fingerprint();
const upToDate =
  fs.existsSync(stampFile) &&
  fs.readFileSync(stampFile, "utf8") === print &&
  fs.existsSync(path.join(appDir, ".next", "BUILD_ID")) &&
  linkIsSound();

if (upToDate) {
  console.log(`[serve] ${target}: build is up to date`);
} else {
  console.log(`[serve] ${target}: copying to ${root}`);
  removeCopy();
  copySource();
  // next/font fetches Google Fonts during the build, and that fetch sometimes fails for a moment.
  for (let attempt = 1; ; attempt++) {
    console.log(`[serve] ${target}: building (attempt ${attempt})`);
    try {
      execFileSync(process.execPath, [next, "build"], { cwd: appDir, env, stdio: "inherit" });
      break;
    } catch (error) {
      if (attempt === 3) throw error;
    }
  }
  fs.writeFileSync(stampFile, print);
}

console.log(`[serve] ${target}: http://localhost:${port}`);
const server = spawn(process.execPath, [next, "start", "-p", String(port)], { cwd: appDir, env, stdio: "inherit" });
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => server.kill());
server.on("exit", (code) => process.exit(code ?? 0));
