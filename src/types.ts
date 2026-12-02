/**
 * This is a Typescript implementation of the EB AFIT algorithm for 3D container packing.
 *
 * C# Implementation: https://github.com/davidmchapman/3DContainerPacking
 */
export const PackingAlgorithmType = { EB_AFIT: "EB_AFIT" } as const;
export type PackingAlgorithmType =
  (typeof PackingAlgorithmType)[keyof typeof PackingAlgorithmType];

export class Item {
  public volume: number;
  public isPacked: boolean = false;
  public coordX: number = 0;
  public coordY: number = 0;
  public coordZ: number = 0;
  public packDimX: number = 0;
  public packDimY: number = 0;
  public packDimZ: number = 0;
  public id: string;
  public dim1: number;
  public dim2: number;
  public dim3: number;
  public quantity: number;
  constructor(
    id: string,
    dim1: number,
    dim2: number,
    dim3: number,
    quantity: number,
  ) {
    this.id = id;
    this.dim1 = dim1;
    this.dim2 = dim2;
    this.dim3 = dim3;
    this.quantity = quantity;
    this.volume = dim1 * dim2 * dim3;
  }
}

export class Container {
  public volume: number;
  public id: string;
  public length: number;
  public width: number;
  public height: number;
  constructor(id: string, length: number, width: number, height: number) {
    this.id = id;
    this.length = length;
    this.width = width;
    this.height = height;
    this.volume = length * width * height;
  }
}

export class AlgorithmPackingResult {
  public packedItems: Item[] = [];
  public unpackedItems: Item[] = [];
  public isCompletePacked: boolean = false;
  public packTimeMilliseconds: number = 0;
  public percentContainerVolumePacked: number = 0;
  public percentItemVolumePacked: number = 0;
  /** Cartons the overlap guard in packSingle moved to unpackedItems. Nonzero means an algorithm defect. */
  public overlapsRemoved: number = 0;
  public algorithm: PackingAlgorithmType;

  constructor(algorithm: PackingAlgorithmType) {
    this.algorithm = algorithm;
  }
}

export class ContainerPackingResult {
  public algorithmPackingResults: AlgorithmPackingResult[] = [];
  public containerId: string;

  constructor(containerId: string) {
    this.containerId = containerId;
  }
}

export class Layer {
  public layerDim: number;
  public layerEval: number;
  constructor(layerDim: number = 0, layerEval: number = 0) {
    this.layerDim = layerDim;
    this.layerEval = layerEval;
  }
}
export class ScrapPad {
  public cumX: number = 0;
  public cumZ: number = 0;
  public post: ScrapPad | null = null;
  public pre: ScrapPad | null = null;
}

export interface IPackingAlgorithm {
  run(container: Container, items: Item[]): AlgorithmPackingResult;
}

export type PackIncrementalAggregatedResult = {
  containerId: string;
  itemQuantities: { itemId: string; quantity: number }[];
};

export type PackIncrementalResult = {
  containers: Container[];
  results: ContainerPackingResult[];
  aggregatedResults: PackIncrementalAggregatedResult[];
  /** Items that could not be packed into any container. */
  unpackedItems: Item[];
};
