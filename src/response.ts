import { validatePacking } from "./validate.ts";
import type {
  AlgorithmPackingResult,
  Container,
  Item,
  PackingAlgorithmType,
} from "./types.ts";

export type PackResponse = {
  engine: { name: string; version: string; algorithm: PackingAlgorithmType };
  container: { id: string; length: number; width: number; height: number };
  complete: boolean;
  /** Always true: an invalid packing throws instead of producing a response. */
  valid: true;
  overlapsRemoved: number;
  packedCount: number;
  unpackedCount: number;
  percentContainerVolumePacked: number;
  percentItemVolumePacked: number;
  packedById: { id: string; quantity: number }[];
  unpackedById: { id: string; quantity: number }[];
  placements?: {
    id: string;
    x: number;
    y: number;
    z: number;
    dx: number;
    dy: number;
    dz: number;
  }[];
};

/** Counts per id, in the order the ids first appear in the request, zero counts omitted. */
function countById(order: string[], list: Item[]) {
  const n = new Map<string, number>();
  for (const it of list) n.set(it.id, (n.get(it.id) ?? 0) + 1);
  return order
    .filter((id) => (n.get(id) ?? 0) > 0)
    .map((id) => ({ id, quantity: n.get(id) as number }));
}

/**
 * Build the command-line response for one packing result. Pure.
 * Throws an Error, and returns nothing, when the result cannot be trusted:
 * packed plus unpacked cartons differ from the requested total, or the packed
 * cartons fail validatePacking. Keys come out in the documented order.
 */
export function buildResponse(
  container: Container,
  result: AlgorithmPackingResult,
  requested: { id: string; quantity: number }[],
  options: { placements: boolean; version: string },
): PackResponse {
  const want = requested.reduce((sum, r) => sum + r.quantity, 0);
  const got = result.packedItems.length + result.unpackedItems.length;
  if (got !== want) {
    throw new Error(
      `engine lost or duplicated cartons: requested ${want}, got ${got}`,
    );
  }
  if (!validatePacking(container, result.packedItems).valid) {
    throw new Error("engine produced an invalid packing");
  }

  const order = [...new Set(requested.map((r) => r.id))];
  const response: PackResponse = {
    engine: {
      name: "3d-bin-packing-ts",
      version: options.version,
      algorithm: result.algorithm,
    },
    container: {
      id: container.id,
      length: container.length,
      width: container.width,
      height: container.height,
    },
    complete: result.isCompletePacked && result.unpackedItems.length === 0,
    valid: true,
    overlapsRemoved: result.overlapsRemoved,
    packedCount: result.packedItems.length,
    unpackedCount: result.unpackedItems.length,
    percentContainerVolumePacked: result.percentContainerVolumePacked,
    percentItemVolumePacked: result.percentItemVolumePacked,
    packedById: countById(order, result.packedItems),
    unpackedById: countById(order, result.unpackedItems),
  };
  if (options.placements) {
    response.placements = result.packedItems.map((p) => ({
      id: p.id,
      x: p.coordX,
      y: p.coordY,
      z: p.coordZ,
      dx: p.packDimX,
      dy: p.packDimY,
      dz: p.packDimZ,
    }));
  }
  return response;
}
