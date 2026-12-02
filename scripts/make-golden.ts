import { execSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { goldenCases, runCase, sha, signature } from "../test/helpers.ts";

const path = new URL("../test/fixtures/golden.json", import.meta.url);
const update = process.argv.includes("--update");
if (existsSync(path) && !update) {
  console.error("test/fixtures/golden.json exists; pass --update to overwrite it and list changed cases.");
  process.exit(1);
}
const old = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : null;

const cases = goldenCases().map((c) => {
  const res = runCase(c);
  return {
    packed: res.packedItems.length,
    unpacked: res.unpackedItems.length,
    sha: sha(signature(res)),
  };
});
const source = execSync("git rev-parse --short HEAD").toString().trim();
writeFileSync(path, JSON.stringify({ source, cases }, null, 1) + "\n");
console.log(`wrote ${cases.length} cases (source ${source})`);

if (update && old) {
  const changed = cases.flatMap((c, i) => (old.cases[i]?.sha !== c.sha ? [i] : []));
  console.log(`changed cases (${changed.length}): ${changed.join(", ")}`);
}
