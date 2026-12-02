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
  const out = PackingService.packIncremental([new Item("a", 10, 10, 10, 1)], { length: 200, width: 150, height: 100 }, 50, () => "c1");
  const k = Math.cbrt(0.5);
  const c = out.containers[0];
  assert.ok(Math.abs(c.length - 200 * k) < 1e-9);
  assert.ok(Math.abs(c.width - 150 * k) < 1e-9);
  assert.ok(Math.abs(c.height - 100 * k) < 1e-9);
});

test("a load a little larger than one container uses two and accounts for every carton", () => {
  let made = 0;
  const items = [new Item("a", 10, 10, 10, 6), new Item("b", 10, 10, 5, 6)];
  const out = PackingService.packIncremental(items, { length: 20, width: 20, height: 20 }, 100, () => "c" + ++made);
  assert.equal(out.containers.length, 2);
  assert.equal(out.aggregatedResults.length, 2);
  assert.deepEqual(out.unpackedItems, []);
  const counted = new Map<string, number>();
  for (const r of out.aggregatedResults) {
    for (const q of r.itemQuantities) counted.set(q.itemId, (counted.get(q.itemId) ?? 0) + q.quantity);
  }
  for (const u of out.unpackedItems) counted.set(u.id, (counted.get(u.id) ?? 0) + 1);
  assert.deepEqual([...counted].sort(), [["a", 6], ["b", 6]]);
});

test("unpackedItems is empty when everything packs", () => {
  const out = PackingService.packIncremental([new Item("a", 10, 10, 10, 1)], { length: 100, width: 100, height: 100 }, 100, () => "c1");
  assert.deepEqual(out.unpackedItems, []);
});
