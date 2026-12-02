import { test } from "node:test";
import assert from "node:assert/strict";
import {
  AlgorithmPackingResult,
  Container,
  Item,
  PackingAlgorithmType,
  PackingService,
  buildResponse,
} from "../src/index.ts";
import { cartonAt } from "./fixtures/fake-engine.ts";

const box = new Container("box", 100, 100, 100);
const opts = { placements: true, version: "9.9.9" };

function result(packed: Item[], unpacked: Item[] = []): AlgorithmPackingResult {
  const r = new AlgorithmPackingResult(PackingAlgorithmType.EB_AFIT);
  r.packedItems = packed;
  r.unpackedItems = unpacked;
  r.isCompletePacked = unpacked.length === 0;
  return r;
}

test("buildResponse: keys in contract order", () => {
  const items = [new Item("A", 10, 10, 10, 2), new Item("B", 200, 10, 10, 1)];
  const r = PackingService.packSingle(box, items).algorithmPackingResults[0];
  const res = buildResponse(box, r, items, opts);
  assert.deepEqual(Object.keys(res), [
    "engine",
    "container",
    "complete",
    "valid",
    "overlapsRemoved",
    "packedCount",
    "unpackedCount",
    "percentContainerVolumePacked",
    "percentItemVolumePacked",
    "packedById",
    "unpackedById",
    "placements",
  ]);
  assert.deepEqual(res.engine, { name: "3d-bin-packing-ts", version: "9.9.9", algorithm: "EB_AFIT" });
  assert.deepEqual(res.container, { id: "box", length: 100, width: 100, height: 100 });
  assert.equal(res.complete, false);
  assert.equal(res.valid, true);
  assert.deepEqual(res.packedById, [{ id: "A", quantity: 2 }]);
  assert.deepEqual(res.unpackedById, [{ id: "B", quantity: 1 }]);
  assert.deepEqual(Object.keys(res.placements![0]), ["id", "x", "y", "z", "dx", "dy", "dz"]);
  const without = buildResponse(box, r, items, { ...opts, placements: false });
  assert.equal("placements" in without, false);
});

test("buildResponse: lost or duplicated cartons throw", () => {
  assert.throws(
    () => buildResponse(box, result([cartonAt(0), cartonAt(10)]), [{ id: "A", quantity: 3 }], opts),
    (e: unknown) => e instanceof Error && !(e instanceof RangeError) &&
      e.message === "engine lost or duplicated cartons: requested 3, got 2",
  );
  assert.throws(
    () => buildResponse(box, result([cartonAt(0)], [cartonAt(10)]), [{ id: "A", quantity: 1 }], opts),
    { message: "engine lost or duplicated cartons: requested 1, got 2" },
  );
});

test("buildResponse: an invalid packing throws", () => {
  assert.throws(
    () => buildResponse(box, result([cartonAt(0), cartonAt(95)]), [{ id: "A", quantity: 2 }], opts),
    (e: unknown) => e instanceof Error && !(e instanceof RangeError) &&
      e.message === "engine produced an invalid packing",
  );
  assert.throws(
    () => buildResponse(box, result([cartonAt(0), cartonAt(5)]), [{ id: "A", quantity: 2 }], opts),
    { message: "engine produced an invalid packing" },
  );
});
