import { test } from "node:test";
import assert from "node:assert/strict";
import { Item, PackingService } from "../src/index.ts";

test("ends when an item cannot fit an empty container", () => {
  let made = 0;
  const out = PackingService.packIncremental([new Item("big", 500, 500, 500, 1)],
    { length: 100, width: 100, height: 100 }, 100, () => { if (++made > 3) throw new Error("looping"); return "c" + made; });
  assert.equal(out.containers.length, 0);
  assert.equal(out.unpackedItems.length, 1);
});

test("packs what fits and reports what cannot", () => {
  const out = PackingService.packIncremental([new Item("ok", 10, 10, 10, 2), new Item("big", 500, 500, 500, 1)],
    { length: 100, width: 100, height: 100 }, 100, () => "c1");
  assert.equal(out.containers.length, 1);
  assert.deepEqual(out.aggregatedResults[0].itemQuantities, [{ itemId: "ok", quantity: 2 }]);
  assert.equal(out.unpackedItems.length, 1);
});

test("container keeps the requested width and height", () => {
  const out = PackingService.packIncremental([new Item("a", 10, 10, 10, 1)], { length: 300, width: 200, height: 100 }, 100, () => "c1");
  assert.equal(out.containers[0].length, 300);
  assert.equal(out.containers[0].width, 200);
  assert.equal(out.containers[0].height, 100);
});

test("scaled container keeps length, width and height order", () => {
  const out = PackingService.packIncremental([new Item("a", 10, 10, 10, 1)], { length: 200, width: 100, height: 100 }, 50, () => "c1");
  const k = Math.cbrt(0.5);
  const c = out.containers[0];
  assert.ok(Math.abs(c.length - 200 * k) < 1e-9);
  assert.ok(Math.abs(c.width - 100 * k) < 1e-9);
  assert.ok(Math.abs(c.height - 100 * k) < 1e-9);
});

test("unpackedItems is empty when everything packs", () => {
  const out = PackingService.packIncremental([new Item("a", 10, 10, 10, 1)], { length: 100, width: 100, height: 100 }, 100, () => "c1");
  assert.deepEqual(out.unpackedItems, []);
});
