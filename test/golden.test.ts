import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { goldenCases, runCase, signature, sha } from "./helpers.ts";

const golden = JSON.parse(readFileSync(new URL("./fixtures/golden.json", import.meta.url), "utf8"));

test("placements match the golden baseline", () => {
  const cases = goldenCases();
  assert.equal(cases.length, 500);
  assert.equal(golden.cases.length, 500);
  cases.forEach((c, i) => {
    const res = runCase(c);
    assert.equal(res.packedItems.length, golden.cases[i].packed, `case ${i} packed count`);
    assert.equal(res.unpackedItems.length, golden.cases[i].unpacked, `case ${i} unpacked count`);
    assert.equal(sha(signature(res)), golden.cases[i].sha, `case ${i} placements`);
  });
});
