// Compares two recorded runs: every value that differs, with its request breakdown.
//   node tests/e2e/tools/compare.mjs [filter] [--old <label>] [--new <label>]   (defaults: old, new)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "results");
const args = process.argv.slice(2);
const option = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 ? args.splice(i, 2)[1] : fallback;
};
const oldLabel = option("--old", "old");
const newLabel = option("--new", "new");
const filter = args[0] ?? "";
const read = (label) => JSON.parse(fs.readFileSync(path.join(dir, `${label}.json`), "utf8"));
const key = (e) => `${e.scenario} | ${e.name}`;

const before = new Map(read(oldLabel).map((e) => [key(e), e]));
let same = 0;
for (const e of read(newLabel)) {
  if (filter && !key(e).includes(filter)) continue;
  const was = before.get(key(e));
  if (!was) {
    console.log(`+ ${key(e)}\n    ${newLabel}=${JSON.stringify(e.value)}`);
    continue;
  }
  if (JSON.stringify(was.value) === JSON.stringify(e.value)) {
    same++;
    continue;
  }
  console.log(`- ${key(e)}\n    ${oldLabel}=${JSON.stringify(was.value)}  ${newLabel}=${JSON.stringify(e.value)}`);
  if (was.detail || e.detail) console.log(`    ${oldLabel} ${JSON.stringify(was.detail)}\n    ${newLabel} ${JSON.stringify(e.detail)}`);
}
console.log(`unchanged: ${same}`);
