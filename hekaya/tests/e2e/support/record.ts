import fs from "node:fs";
import path from "node:path";
import { LABEL } from "./env";

type Entry = { scenario: string; name: string; value: string | number | boolean; detail?: unknown };

const file = path.join(__dirname, "..", "results", `${LABEL}.json`);

/** Saves one measurement into results/<label>.json, replacing an earlier value of the same name. */
export function record(scenario: string, name: string, value: Entry["value"], detail?: unknown): void {
  const all: Entry[] = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : [];
  const entry: Entry = detail === undefined ? { scenario, name, value } : { scenario, name, value, detail };
  const index = all.findIndex((e) => e.scenario === scenario && e.name === name);
  if (index >= 0) all[index] = entry;
  else all.push(entry);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(all, null, 2));
}
