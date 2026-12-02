import { boxesOverlap } from "./validate.ts";
import { EB_AFIT } from "./eb-afit.ts";
import {
  Container,
  ContainerPackingResult,
  Item,
  PackingAlgorithmType,
} from "./types.ts";
import type {
  IPackingAlgorithm,
  PackIncrementalAggregatedResult,
  PackIncrementalResult,
} from "./types.ts";

export class PackingService {
  public static pack(
    containers: Container[],
    itemsToPack: Item[],
    algorithmTypeIDs: PackingAlgorithmType[] = [PackingAlgorithmType.EB_AFIT],
  ): ContainerPackingResult[] {
    const results = containers.map((container) =>
      this.packSingle(container, itemsToPack, algorithmTypeIDs),
    );

    return results;
  }

  private static assertValidInput(container: Container, items: Item[]): void {
    const goodDim = (v: unknown) =>
      typeof v === "number" && Number.isFinite(v) && v > 0;
    for (const f of ["length", "width", "height"] as const) {
      if (!goodDim(container[f])) {
        throw new RangeError(
          `Container "${container.id}": ${f} must be a finite number greater than 0`,
        );
      }
    }
    for (const item of items) {
      for (const f of ["dim1", "dim2", "dim3"] as const) {
        if (!goodDim(item[f])) {
          throw new RangeError(
            `Item "${item.id}": ${f} must be a finite number greater than 0`,
          );
        }
      }
      if (!Number.isInteger(item.quantity) || item.quantity < 0) {
        throw new RangeError(
          `Item "${item.id}": quantity must be a non-negative integer`,
        );
      }
    }
  }

  public static packSingle(
    container: Container,
    itemsToPack: Item[],
    algorithmTypeIDs: PackingAlgorithmType[] = [PackingAlgorithmType.EB_AFIT],
  ): ContainerPackingResult {
    PackingService.assertValidInput(container, itemsToPack);
    const containerPackingResult = new ContainerPackingResult(container.id);

    algorithmTypeIDs.forEach((algorithmTypeID) => {
      const algorithm = PackingService.getAlgorithmByID(algorithmTypeID);

      const items: Item[] = [];

      itemsToPack.forEach((item) => {
        items.push(
          new Item(item.id, item.dim1, item.dim2, item.dim3, item.quantity),
        );
      });

      const startTime = Date.now();
      const algorithmResult = algorithm.run(container, items);
      const endTime = Date.now();

      algorithmResult.packTimeMilliseconds = endTime - startTime;

      // Guard: never report overlapping cartons as packed. One greedy pass over
      // packedItems, which is in request order with the copies of one id
      // together (not the order the algorithm placed them): a carton is kept
      // only if it overlaps no carton already kept; every other carton moves
      // to the unpacked list.
      const kept: Item[] = [];
      algorithmResult.packedItems.forEach((item) => {
        if (kept.some((k) => boxesOverlap(k, item))) {
          item.isPacked = false;
          algorithmResult.unpackedItems.push(item);
          algorithmResult.overlapsRemoved++;
        } else {
          kept.push(item);
        }
      });
      algorithmResult.packedItems = kept;
      algorithmResult.isCompletePacked =
        algorithmResult.unpackedItems.length === 0;

      const containerVolume =
        container.length * container.height * container.width;
      const itemVolumePacked = algorithmResult.packedItems.reduce(
        (acc, item) => acc + item.volume,
        0,
      );
      const itemVolumeUnpacked = algorithmResult.unpackedItems.reduce(
        (acc, item) => acc + item.volume,
        0,
      );

      algorithmResult.percentContainerVolumePacked =
        Math.round((itemVolumePacked / containerVolume) * 100 * 100) / 100;
      const totalItemVolume = itemVolumePacked + itemVolumeUnpacked;
      algorithmResult.percentItemVolumePacked =
        totalItemVolume > 0
          ? Math.round((itemVolumePacked / totalItemVolume) * 100 * 100) / 100
          : 0;

      containerPackingResult.algorithmPackingResults.push(algorithmResult);
    });

    return containerPackingResult;
  }

  /**
   * Generate as many containers of the same dimensions as needed to pack all items.
   *
   * @param itemsToPack Items to pack, with their quantities.
   * @param containerDimensions Size of every container.
   * @param maxVolumePercentage Each side is scaled by the cube root of this percentage (default 100).
   * @param idGenerator Id for each new container (default `crypto.randomUUID()`).
   * @returns The containers used, one result and one count per id for each, and in
   *   `unpackedItems` the items that cannot fit an empty container.
   */
  public static packIncremental(
    itemsToPack: Item[],
    containerDimensions: { length: number; height: number; width: number },
    maxVolumePercentage = 100,
    idGenerator: () => string = () => globalThis.crypto.randomUUID(),
  ): PackIncrementalResult {
    const containers: Container[] = [];
    const results: ContainerPackingResult[] = [];
    let remainingItems = itemsToPack;

    while (remainingItems.length > 0) {
      const containerId = idGenerator();
      const scaleFactor = Math.cbrt(maxVolumePercentage / 100);
      const container = new Container(
        containerId,
        containerDimensions.length * scaleFactor,
        containerDimensions.width * scaleFactor,
        containerDimensions.height * scaleFactor,
      );

      const result = this.packSingle(container, remainingItems);
      const passResult = result.algorithmPackingResults[0];

      if (passResult.packedItems.length === 0) {
        // Nothing fits an empty container: stop, or this would never end.
        remainingItems = passResult.unpackedItems;
        break;
      }

      results.push(result);
      containers.push(container);

      remainingItems = passResult.unpackedItems;
    }

    const aggregatedResults: PackIncrementalAggregatedResult[] = [];

    results.forEach((result, index) => {
      const itemQuantities: { itemId: string; quantity: number }[] = [];

      result.algorithmPackingResults[0].packedItems.forEach((item) => {
        const existingItem = itemQuantities.find((i) => i.itemId === item.id);

        if (existingItem) {
          existingItem.quantity++;
        } else {
          itemQuantities.push({ itemId: item.id, quantity: 1 });
        }
      });

      aggregatedResults.push({
        containerId: containers[index].id,
        itemQuantities,
      });
    });

    return {
      containers,
      results,
      aggregatedResults,
      unpackedItems: remainingItems,
    };
  }

  private static getAlgorithmByID(
    algorithmTypeID: PackingAlgorithmType,
  ): IPackingAlgorithm {
    switch (algorithmTypeID) {
      case PackingAlgorithmType.EB_AFIT:
        return new EB_AFIT();
      default:
        throw new Error("Invalid algorithm type ID");
    }
  }
}
