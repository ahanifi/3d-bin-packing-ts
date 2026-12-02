import { test } from "node:test";
import assert from "node:assert/strict";
import {
  AlgorithmPackingResult,
  Container,
  EB_AFIT,
  Item,
  PackingAlgorithmType,
  PackingService,
  validatePacking,
} from "../src/index.ts";
import { goldenCases, runAlgorithm, runCase } from "./helpers.ts";

function placed(
  id: string,
  dims: [number, number, number],
  coord: [number, number, number],
  packDim: [number, number, number] = dims,
): Item {
  const it = new Item(id, dims[0], dims[1], dims[2], 1);
  it.isPacked = true;
  [it.coordX, it.coordY, it.coordZ] = coord;
  [it.packDimX, it.packDimY, it.packDimZ] = packDim;
  return it;
}

test("validatePacking accepts an empty packed list", () => {
  const v = validatePacking(new Container("c", 100, 100, 100), []);
  assert.equal(v.valid, true);
  assert.deepEqual(v.overlaps, []);
});

test("validatePacking flags a duplicate placement", () => {
  const a = new Item("a", 10, 10, 10, 1); a.isPacked = true; a.packDimX = a.packDimY = a.packDimZ = 10;
  const b = new Item("a", 10, 10, 10, 1); b.isPacked = true; b.packDimX = b.packDimY = b.packDimZ = 10;
  const v = validatePacking(new Container("c", 100, 100, 100), [a, b]);
  assert.equal(v.valid, false);
  assert.deepEqual(v.overlaps, [[0, 1]]);
});

test("validatePacking flags an item outside the container", () => {
  const a = placed("a", [10, 10, 10], [95, 0, 0]);
  const v = validatePacking(new Container("c", 100, 100, 100), [a]);
  assert.equal(v.inBounds, false);
  assert.equal(v.valid, false);
  assert.deepEqual(v.overlaps, []);
});

test("validatePacking checks each axis against its own container side", () => {
  /* X runs along length, Y along height, Z along width. */
  const c = new Container("c", 30, 20, 10);
  assert.equal(validatePacking(c, [placed("a", [30, 10, 20], [0, 0, 0])]).inBounds, true);
  assert.equal(validatePacking(c, [placed("a", [30, 20, 10], [0, 0, 0])]).inBounds, false);
  assert.equal(validatePacking(c, [placed("a", [5, 5, 5], [0, -1, 0])]).inBounds, false);
});

test("validatePacking flags packed dims that are not a rotation of the item", () => {
  const a = placed("a", [10, 20, 30], [0, 0, 0], [30, 10, 20]);
  assert.equal(validatePacking(new Container("c", 100, 100, 100), [a]).dimsMatch, true);
  const b = placed("b", [10, 20, 30], [0, 0, 0], [10, 20, 31]);
  const v = validatePacking(new Container("c", 100, 100, 100), [b]);
  assert.equal(v.dimsMatch, false);
  assert.equal(v.valid, false);
});

test("touching faces are not an overlap", () => {
  const a = placed("a", [10, 10, 10], [0, 0, 0]);
  const b = placed("b", [10, 10, 10], [10, 0, 0]);
  const c = placed("c", [10, 10, 10], [0, 10, 0]);
  const d = placed("d", [10, 10, 10], [0, 0, 10]);
  const v = validatePacking(new Container("c", 100, 100, 100), [a, b, c, d]);
  assert.deepEqual(v.overlaps, []);
  assert.equal(v.valid, true);
});

test("tolerance absorbs floating-point noise at a shared face", () => {
  const a = placed("a", [0.1 + 0.2, 1, 1], [0, 0, 0]);
  const b = placed("b", [1, 1, 1], [0.3, 0, 0]);
  const v = validatePacking(new Container("c", 0.1 + 0.2 + 1, 1, 1), [a, b]);
  assert.deepEqual(v.overlaps, []);
  assert.equal(v.valid, true);
});

test("packSingle moves the later of two overlapping cartons to unpacked", () => {
  const original = EB_AFIT.prototype.run;
  EB_AFIT.prototype.run = function () {
    const r = new AlgorithmPackingResult(PackingAlgorithmType.EB_AFIT);
    r.packedItems = [
      placed("a", [10, 10, 10], [0, 0, 0]),
      placed("b", [10, 10, 10], [0, 0, 0]),
      placed("c", [10, 10, 10], [10, 0, 0]),
    ];
    r.isCompletePacked = true;
    return r;
  };
  try {
    const box = new Container("c", 100, 100, 100);
    const res = PackingService.packSingle(box, [new Item("x", 10, 10, 10, 3)])
      .algorithmPackingResults[0];
    assert.deepEqual(res.packedItems.map((i) => i.id), ["a", "c"]);
    assert.deepEqual(res.unpackedItems.map((i) => i.id), ["b"]);
    assert.equal(res.unpackedItems[0].isPacked, false);
    assert.equal(res.isCompletePacked, false);
    assert.equal(res.overlapsRemoved, 1);
    assert.equal(res.percentContainerVolumePacked, 0.2);
    assert.equal(res.percentItemVolumePacked, 66.67);
    assert.equal(validatePacking(box, res.packedItems).valid, true);
  } finally {
    EB_AFIT.prototype.run = original;
  }
});

test("packSingle keeps a carton whose only collision was with a dropped one", () => {
  const original = EB_AFIT.prototype.run;
  EB_AFIT.prototype.run = function () {
    const r = new AlgorithmPackingResult(PackingAlgorithmType.EB_AFIT);
    /* a overlaps b, b overlaps c, a does not overlap c. */
    r.packedItems = [
      placed("a", [10, 10, 10], [0, 0, 0]),
      placed("b", [10, 10, 10], [5, 0, 0]),
      placed("c", [10, 10, 10], [12, 0, 0]),
    ];
    r.isCompletePacked = true;
    return r;
  };
  try {
    const box = new Container("c", 100, 100, 100);
    const res = PackingService.packSingle(box, [new Item("x", 10, 10, 10, 3)])
      .algorithmPackingResults[0];
    assert.deepEqual(res.packedItems.map((i) => i.id), ["a", "c"]);
    assert.deepEqual(res.unpackedItems.map((i) => i.id), ["b"]);
    assert.equal(res.unpackedItems[0].isPacked, false);
    assert.equal(res.isCompletePacked, false);
    assert.equal(res.overlapsRemoved, 1);
    assert.equal(res.percentContainerVolumePacked, 0.2);
    assert.equal(res.percentItemVolumePacked, 66.67);
    assert.equal(validatePacking(box, res.packedItems).valid, true);
  } finally {
    EB_AFIT.prototype.run = original;
  }
});

test("a normal pack reports no cartons removed by the guard", () => {
  const res = runCase(goldenCases()[0]);
  assert.ok(res.packedItems.length > 0);
  assert.equal(res.overlapsRemoved, 0);
});

/* These two check the algorithm before the guard: through packSingle they
   would pass by construction, since the guard strips every overlap. */
test("golden case 187 packs with no overlapping cartons", () => {
  const res = runAlgorithm(goldenCases()[187]);
  const v = validatePacking(new Container("c", 203, 64, 130), res.packedItems);
  assert.deepEqual(v.overlaps, []);
  assert.equal(v.valid, true);
});

test("every golden case is physically valid", () => {
  const bad: number[] = [];
  goldenCases().forEach((c, i) => {
    const res = runAlgorithm(c);
    const v = validatePacking(new Container("c", c.box[0], c.box[1], c.box[2]), res.packedItems);
    if (!v.valid) bad.push(i);
  });
  assert.deepEqual(bad, []);
});
