import { test } from "node:test";
import assert from "node:assert/strict";
import { Container, Item, PackingService } from "../src/index.ts";

const box = new Container("c", 10, 10, 10);
const first = (c: Container, items: Item[]) =>
  PackingService.packSingle(c, items).algorithmPackingResults[0];

test("empty item list gives 0% and complete", () => {
  const r = first(box, []);
  assert.equal(r.percentItemVolumePacked, 0);
  assert.equal(r.percentContainerVolumePacked, 0);
  assert.equal(r.isCompletePacked, true);
  assert.equal(r.packedItems.length, 0);
  assert.equal(r.unpackedItems.length, 0);
  assert.equal(r.overlapsRemoved, 0);
});

test("all quantity 0 gives 0% and complete", () => {
  const r = first(box, [new Item("z", 2, 2, 2, 0)]);
  assert.equal(r.percentItemVolumePacked, 0);
  assert.equal(r.isCompletePacked, true);
  assert.equal(r.unpackedItems.length, 0);
});

for (const q of [1.5, -1, NaN]) {
  test(`quantity ${q} throws RangeError`, () => {
    assert.throws(
      () => first(box, [new Item("a", 1, 1, 1, q)]),
      (e: Error) =>
        e instanceof RangeError &&
        e.message === 'Item "a": quantity must be a non-negative integer',
    );
  });
}

for (const d of [0, -5, NaN, Infinity]) {
  for (const f of ["dim1", "dim2", "dim3"] as const) {
    test(`item ${f} ${d} throws RangeError`, () => {
      const it = new Item("a", 1, 1, 1, 1);
      it[f] = d;
      assert.throws(
        () => first(box, [it]),
        (e: Error) =>
          e instanceof RangeError &&
          e.message === `Item "a": ${f} must be a finite number greater than 0`,
      );
    });
  }
}

test("wrong-typed values throw RangeError", () => {
  const bad = new Item("s", 1, 1, 1, 1);
  (bad as any).dim2 = "3";
  assert.throws(() => first(box, [bad]), RangeError);
  const q = new Item("u", 1, 1, 1, 1);
  (q as any).quantity = undefined;
  assert.throws(() => first(box, [q]), RangeError);
});

test("bad item late in the list throws before packing", () => {
  assert.throws(
    () =>
      first(box, [new Item("ok", 1, 1, 1, 1), new Item("bad", 1, 0, 1, 1)]),
    RangeError,
  );
});

for (const [name, c] of [
  ["length", new Container("c", 0, 10, 10)],
  ["width", new Container("c", 10, -1, 10)],
  ["height", new Container("c", 10, 10, NaN)],
] as const) {
  test(`container ${name} invalid throws RangeError`, () => {
    assert.throws(
      () => first(c, [new Item("a", 1, 1, 1, 1)]),
      (e: Error) =>
        e instanceof RangeError &&
        e.message ===
          `Container "c": ${name} must be a finite number greater than 0`,
    );
  });
}

test("quantity 0 item is ignored beside a normal item", () => {
  const r = first(box, [
    new Item("n", 2, 2, 2, 1),
    new Item("z", 2, 2, 2, 0),
  ]);
  assert.equal(r.packedItems.length, 1);
  assert.equal(r.unpackedItems.length, 0);
  assert.equal(r.isCompletePacked, true);
});

test("oversize item is unpacked without throwing", () => {
  const r = first(box, [new Item("big", 11, 11, 11, 1)]);
  assert.equal(r.packedItems.length, 0);
  assert.equal(r.unpackedItems.length, 1);
  assert.equal(r.isCompletePacked, false);
});
