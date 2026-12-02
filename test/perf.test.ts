import { test } from "node:test";
import assert from "node:assert/strict";
import { Container, Item, PackingService, validatePacking } from "../src/index.ts";

test("a 1,400-carton partial pack finishes in seconds", { timeout: 120_000 }, () => {
  const sizes: [string, number, number, number, number][] = [
    ["a", 998, 724, 145, 220], ["b", 831, 645, 124, 100], ["c", 879, 450, 109, 125], ["d", 879, 869, 102, 180],
    ["e", 478, 478, 109, 130], ["f", 1080, 1069, 109, 115], ["g", 851, 671, 109, 102], ["h", 759, 368, 119, 100],
    ["i", 429, 201, 124, 222], ["j", 483, 470, 114, 100], ["k", 870, 880, 120, 60]];
  const t0 = performance.now();
  const res = PackingService.packSingle(new Container("c", 13556, 2352, 2698), sizes.map(s => new Item(...s))).algorithmPackingResults[0];
  const seconds = (performance.now() - t0) / 1000;
  console.log(`1,400-carton pack: ${seconds.toFixed(1)} s`);
  assert.ok(res.unpackedItems.length > 0, "this load must not fully fit");
  assert.equal(validatePacking(new Container("c", 13556, 2352, 2698), res.packedItems).valid, true);
  assert.ok(seconds < 30, `took ${seconds.toFixed(1)} s`);
});

test("10,000 identical cartons finish in seconds", { timeout: 120_000 }, () => {
  const t0 = performance.now();
  const res = PackingService.packSingle(new Container("c", 13556, 2352, 2698), [new Item("x", 300, 200, 100, 10000)]).algorithmPackingResults[0];
  const seconds = (performance.now() - t0) / 1000;
  console.log(`10,000-carton pack: ${seconds.toFixed(1)} s`);
  assert.equal(res.packedItems.length + res.unpackedItems.length, 10000);
  assert.equal(validatePacking(new Container("c", 13556, 2352, 2698), res.packedItems).valid, true);
  assert.ok(seconds < 30, `took ${seconds.toFixed(1)} s`);
});
