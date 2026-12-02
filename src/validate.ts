import type { Container, Item } from "./types.ts";

export type PackingValidation = {
  valid: boolean;
  inBounds: boolean;
  dimsMatch: boolean;
  overlaps: [number, number][];
};

const EPS = 1e-9;

/** True when two placed cartons intersect with positive volume (faces may touch). */
export function boxesOverlap(p: Item, q: Item): boolean {
  return (
    p.coordX + p.packDimX - EPS > q.coordX &&
    q.coordX + q.packDimX - EPS > p.coordX &&
    p.coordY + p.packDimY - EPS > q.coordY &&
    q.coordY + q.packDimY - EPS > p.coordY &&
    p.coordZ + p.packDimZ - EPS > q.coordZ &&
    q.coordZ + q.packDimZ - EPS > p.coordZ
  );
}

/**
 * Physical check of a packing result, in the output frame:
 * X runs along container.length, Y along container.height, Z along container.width.
 */
export function validatePacking(
  container: Container,
  packed: Item[],
): PackingValidation {
  let inBounds = true;
  let dimsMatch = true;

  for (const it of packed) {
    /* Written as negated "inside" tests so a NaN coordinate counts as out of bounds. */
    if (
      !(it.coordX >= -EPS && it.coordX + it.packDimX <= container.length + EPS) ||
      !(it.coordY >= -EPS && it.coordY + it.packDimY <= container.height + EPS) ||
      !(it.coordZ >= -EPS && it.coordZ + it.packDimZ <= container.width + EPS)
    ) {
      inBounds = false;
    }

    const got = [it.packDimX, it.packDimY, it.packDimZ].sort((a, b) => a - b);
    const want = [it.dim1, it.dim2, it.dim3].sort((a, b) => a - b);
    if (got.some((g, k) => !(Math.abs(g - want[k]) <= EPS))) {
      dimsMatch = false;
    }
  }

  const overlaps: [number, number][] = [];
  for (let a = 0; a < packed.length; a++) {
    for (let b = a + 1; b < packed.length; b++) {
      if (boxesOverlap(packed[a], packed[b])) overlaps.push([a, b]);
    }
  }

  return {
    valid: inBounds && dimsMatch && overlaps.length === 0,
    inBounds,
    dimsMatch,
    overlaps,
  };
}
