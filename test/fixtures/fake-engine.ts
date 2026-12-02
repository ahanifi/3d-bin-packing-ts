import { EB_AFIT } from "../../src/eb-afit.ts";
import {
  AlgorithmPackingResult,
  Item,
  PackingAlgorithmType,
} from "../../src/types.ts";

/** A packed 10 x 10 x 10 carton with id "A" whose origin is at (x, 0, 0). */
export function cartonAt(x: number): Item {
  const it = new Item("A", 10, 10, 10, 1);
  it.isPacked = true;
  it.coordX = x;
  it.packDimX = it.packDimY = it.packDimZ = 10;
  return it;
}

/** Replace the algorithm so every run returns these packed cartons and nothing unpacked. */
export function fakeRun(xs: number[]): void {
  EB_AFIT.prototype.run = function () {
    const r = new AlgorithmPackingResult(PackingAlgorithmType.EB_AFIT);
    r.packedItems = xs.map(cartonAt);
    r.isCompletePacked = true;
    return r;
  };
}
