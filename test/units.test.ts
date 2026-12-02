import { test } from "node:test";
import assert from "node:assert/strict";
import { Container, Item, PackingService } from "../src/index.ts";

const load = (k: number) => PackingService.packSingle(new Container("c", 1000 * k, 1000 * k, 1000 * k),
  [new Item("crate", 800 * k, 800 * k, 800 * k, 150), new Item("small", 100 * k, 100 * k, 100 * k, 500)]).algorithmPackingResults[0];
test("the same load packs the same at every unit scale", () => {
  for (const k of [1, 10, 100, 1000]) {
    assert.equal(load(k).packedItems.length, 237, `scale ${k}`);
  }
});
