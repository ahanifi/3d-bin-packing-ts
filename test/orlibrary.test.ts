import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Container, Item, PackingService } from "../src/index.ts";

type RefCase = {
  id: string;
  totalItems: number;
  packedItems: number;
  pctContainer: number;
  pctItems: number;
  box: [number, number, number];
  items: [string, number, number, number, number][];
};

function parseOrLibrary(text: string): RefCase[] {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 0);
  const cases: RefCase[] = [];
  let p = 0;
  while (p < lines.length) {
    const id = lines[p++];
    const head = lines[p++].split(/\s+/).map(Number);
    const box = lines[p++].split(/\s+/).map(Number) as [number, number, number];
    const k = Number(lines[p++]);
    const items: RefCase["items"] = [];
    for (let i = 0; i < k; i++) {
      const f = lines[p++].split(/\s+/).map(Number);
      items.push([String(f[0]), f[1], f[3], f[5], f[7]]);
    }
    cases.push({
      id,
      totalItems: head[1],
      packedItems: head[2],
      pctContainer: head[3],
      pctItems: head[4],
      box,
      items,
    });
  }
  return cases;
}

const all = parseOrLibrary(
  readFileSync(new URL("./fixtures/ORLibrary.txt", import.meta.url), "utf8"),
);

test("reproduces the published EB-AFIT results", { timeout: 1_800_000 }, () => {
  assert.equal(all.length, 700);
  const full = process.env.ORLIB_FULL === "1";
  const cases = full ? all : all.filter((_, i) => i % 10 === 0);
  assert.equal(cases.length, full ? 700 : 70);
  for (const c of cases) {
    const res = PackingService.packSingle(
      new Container("c", c.box[0], c.box[1], c.box[2]),
      c.items.map((i) => new Item(...i)),
    ).algorithmPackingResults[0];
    assert.equal(res.packedItems.length + res.unpackedItems.length, c.totalItems, `${c.id} item total`);
    assert.equal(res.packedItems.length, c.packedItems, `${c.id} packed count`);
    assert.ok(Math.abs(res.percentContainerVolumePacked - c.pctContainer) <= 0.011, `${c.id} container %`);
    assert.ok(Math.abs(res.percentItemVolumePacked - c.pctItems) <= 0.011, `${c.id} item %`);
  }
});
