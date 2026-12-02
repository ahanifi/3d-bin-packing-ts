import { v4 as uuidv4 } from "uuid";
import { boxesOverlap, validatePacking } from "./validate.ts";

export { validatePacking };
export type { PackingValidation } from "./validate.ts";

/**
 * This is a Typescript implementation of the EB AFIT algorithm for 3D container packing.
 *
 * C# Implementation: https://github.com/davidmchapman/3DContainerPacking
 */
export enum PackingAlgorithmType {
  EB_AFIT = "EB_AFIT",
}

export class Item {
  public volume: number;
  public isPacked: boolean = false;
  public coordX: number = 0;
  public coordY: number = 0;
  public coordZ: number = 0;
  public packDimX: number = 0;
  public packDimY: number = 0;
  public packDimZ: number = 0;
  constructor(
    public id: string,
    public dim1: number,
    public dim2: number,
    public dim3: number,
    public quantity: number,
  ) {
    this.volume = dim1 * dim2 * dim3;
  }
}

export class Container {
  public volume: number;
  constructor(
    public id: string,
    public length: number,
    public width: number,
    public height: number,
  ) {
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

  constructor(public algorithm: PackingAlgorithmType) {}
}

export class ContainerPackingResult {
  public algorithmPackingResults: AlgorithmPackingResult[] = [];

  constructor(public containerId: string) {}
}

export class Layer {
  constructor(
    public layerDim: number = 0,
    public layerEval: number = 0,
  ) {}
}

export class ScrapPad {
  public cumX: number = 0;
  public cumZ: number = 0;
  public post: ScrapPad | null = null;
  public pre: ScrapPad | null = null;
}

interface IPackingAlgorithm {
  run(container: Container, items: Item[]): AlgorithmPackingResult;
}

export class EB_AFIT implements IPackingAlgorithm {
  private itemsToPack: Item[] = [];
  private itemsPackedInOrder: Item[] = [];
  private layers: Layer[] = [];
  private result?: ContainerPackingResult;

  private scrapfirst: ScrapPad = new ScrapPad();
  private smallestZ: ScrapPad = new ScrapPad();
  private trash: ScrapPad = new ScrapPad();

  private evened?: boolean;
  private hundredPercentPacked: boolean = false;
  private layerDone?: boolean;
  private packing?: boolean;
  private packingBest: boolean = false;
  private quit: boolean = false;

  private bboxi: number = 0;
  private bestIteration: number = 0;
  private bestVariant: number = 0;
  private boxi: number = 0;
  private cboxi: number = 0;
  private layerListLen: number = 0;
  private packedItemCount: number = 0;
  private x: number = 0;

  private bbfx: number = 0;
  private bbfy: number = 0;
  private bbfz: number = 0;
  private bboxx: number = 0;
  private bboxy: number = 0;
  private bboxz: number = 0;
  private bfx: number = 0;
  private bfy: number = 0;
  private bfz: number = 0;
  private boxx: number = 0;
  private boxy: number = 0;
  private boxz: number = 0;
  private cboxx: number = 0;
  private cboxy: number = 0;
  private cboxz: number = 0;
  private layerinlayer: number = 0;
  private layerThickness: number = 0;
  private lilz: number = 0;
  private packedVolume: number = 0;
  private packedy: number = 0;
  private prelayer: number = 0;
  private prepackedy: number = 0;
  private preremainpy: number = 0;
  private px: number = 0;
  private py: number = 0;
  private pz: number = 0;
  private remainpy: number = 0;
  private remainpz: number = 0;
  private itemsToPackCount: number = 0;
  private totalItemVolume: number = 0;
  private totalContainerVolume: number = 0;

  public run(container: Container, items: Item[]): AlgorithmPackingResult {
    this.initialize(container, items);
    this.executeIterations(container);
    this.report(container);

    const result = new AlgorithmPackingResult(PackingAlgorithmType.EB_AFIT);
    for (let i = 1; i <= this.itemsToPackCount; i++) {
      this.itemsToPack[i].quantity = 1;

      if (!this.itemsToPack[i].isPacked) {
        result.unpackedItems.push(this.itemsToPack[i]);
      } else {
        result.packedItems.push(this.itemsToPack[i]);
      }
    }

    if (result.unpackedItems.length === 0) {
      result.isCompletePacked = true;
    }

    return result;
  }

  private analyzeBox(
    hmx: number,
    hy: number,
    hmy: number,
    hz: number,
    hmz: number,
    dim1: number,
    dim2: number,
    dim3: number,
  ) {
    if (dim1 <= hmx && dim2 <= hmy && dim3 <= hmz) {
      if (dim2 <= hy) {
        if (hy - dim2 < this.bfy) {
          this.boxx = dim1;
          this.boxy = dim2;
          this.boxz = dim3;
          this.bfx = hmx - dim1;
          this.bfy = hy - dim2;
          this.bfz = Math.abs(hz - dim3);
          this.boxi = this.x;
        } else if (hy - dim2 == this.bfy && hmx - dim1 < this.bfx) {
          this.boxx = dim1;
          this.boxy = dim2;
          this.boxz = dim3;
          this.bfx = hmx - dim1;
          this.bfy = hy - dim2;
          this.bfz = Math.abs(hz - dim3);
          this.boxi = this.x;
        } else if (
          hy - dim2 == this.bfy &&
          hmx - dim1 == this.bfx &&
          Math.abs(hz - dim3) < this.bfz
        ) {
          this.boxx = dim1;
          this.boxy = dim2;
          this.boxz = dim3;
          this.bfx = hmx - dim1;
          this.bfy = hy - dim2;
          this.bfz = Math.abs(hz - dim3);
          this.boxi = this.x;
        }
      } else {
        if (dim2 - hy < this.bbfy) {
          this.bboxx = dim1;
          this.bboxy = dim2;
          this.bboxz = dim3;
          this.bbfx = hmx - dim1;
          this.bbfy = dim2 - hy;
          this.bbfz = Math.abs(hz - dim3);
          this.bboxi = this.x;
        } else if (dim2 - hy == this.bbfy && hmx - dim1 < this.bbfx) {
          this.bboxx = dim1;
          this.bboxy = dim2;
          this.bboxz = dim3;
          this.bbfx = hmx - dim1;
          this.bbfy = dim2 - hy;
          this.bbfz = Math.abs(hz - dim3);
          this.bboxi = this.x;
        } else if (
          dim2 - hy == this.bbfy &&
          hmx - dim1 == this.bbfx &&
          Math.abs(hz - dim3) < this.bbfz
        ) {
          this.bboxx = dim1;
          this.bboxy = dim2;
          this.bboxz = dim3;
          this.bbfx = hmx - dim1;
          this.bbfy = dim2 - hy;
          this.bbfz = Math.abs(hz - dim3);
          this.bboxi = this.x;
        }
      }
    }
  }

  private checkFound() {
    this.evened = false;

    if (this.boxi != 0) {
      this.cboxi = this.boxi;
      this.cboxx = this.boxx;
      this.cboxy = this.boxy;
      this.cboxz = this.boxz;
    } else {
      if (
        this.bboxi > 0 &&
        (this.layerinlayer != 0 ||
          (this.smallestZ.pre == null && this.smallestZ.post == null))
      ) {
        if (this.layerinlayer == 0) {
          this.prelayer = this.layerThickness;
          this.lilz = this.smallestZ.cumZ;
        }

        this.cboxi = this.bboxi;
        this.cboxx = this.bboxx;
        this.cboxy = this.bboxy;
        this.cboxz = this.bboxz;
        this.layerinlayer =
          this.layerinlayer + this.bboxy - this.layerThickness;
        this.layerThickness = this.bboxy;
      } else {
        if (this.smallestZ.pre == null && this.smallestZ.post == null) {
          this.layerDone = true;
        } else {
          this.evened = true;

          if (this.smallestZ.pre == null) {
            this.trash = this.smallestZ.post!;
            this.smallestZ.cumX = this.smallestZ.post!.cumX;
            this.smallestZ.cumZ = this.smallestZ.post!.cumZ;
            this.smallestZ.post = this.smallestZ.post!.post;
            if (this.smallestZ.post != null) {
              this.smallestZ.post.pre = this.smallestZ;
            }
          } else if (this.smallestZ.post == null) {
            this.smallestZ.pre.post = null;
            this.smallestZ.pre.cumX = this.smallestZ.cumX;
          } else {
            if (this.smallestZ.pre.cumZ == this.smallestZ.post.cumZ) {
              this.smallestZ.pre.post = this.smallestZ.post.post;

              if (this.smallestZ.post.post != null) {
                this.smallestZ.post.post.pre = this.smallestZ.pre;
              }

              this.smallestZ.pre.cumX = this.smallestZ.post.cumX;
            } else {
              this.smallestZ.pre.post = this.smallestZ.post;
              this.smallestZ.post.pre = this.smallestZ.pre;

              if (this.smallestZ.pre.cumZ < this.smallestZ.post.cumZ) {
                this.smallestZ.pre.cumX = this.smallestZ.cumX;
              }
            }
          }
        }
      }
    }
  }

  private executeIterations(container: Container) {
    let itelayer: number;
    let layersIndex: number;
    let bestVolume = 0.0;

    for (
      let containerOrientationVariant = 1;
      containerOrientationVariant <= 6 && !this.quit;
      containerOrientationVariant++
    ) {
      switch (containerOrientationVariant) {
        case 1:
          this.px = container.length;
          this.py = container.height;
          this.pz = container.width;
          break;

        case 2:
          this.px = container.width;
          this.py = container.height;
          this.pz = container.length;
          break;

        case 3:
          this.px = container.width;
          this.py = container.length;
          this.pz = container.height;
          break;

        case 4:
          this.px = container.height;
          this.py = container.length;
          this.pz = container.width;
          break;

        case 5:
          this.px = container.length;
          this.py = container.width;
          this.pz = container.height;
          break;

        case 6:
          this.px = container.height;
          this.py = container.width;
          this.pz = container.length;
          break;
      }

      this.layers.push(new Layer(0, -1));
      this.listCanditLayers();

      this.layers.sort((a, b) => a.layerEval - b.layerEval);

      for (
        layersIndex = 1;
        layersIndex <= this.layerListLen && !this.quit;
        layersIndex++
      ) {
        this.packedVolume = 0.0;
        this.packedy = 0;
        this.packing = true;
        this.layerThickness = this.layers[layersIndex].layerDim;
        itelayer = layersIndex;
        this.remainpy = this.py;
        this.remainpz = this.pz;
        this.packedItemCount = 0;

        for (this.x = 1; this.x <= this.itemsToPackCount; this.x++) {
          this.itemsToPack[this.x].isPacked = false;
        }

        do {
          this.layerinlayer = 0;
          this.layerDone = false;

          this.packLayer();

          this.packedy = this.packedy + this.layerThickness;
          this.remainpy = this.py - this.packedy;

          if (this.layerinlayer != 0 && !this.quit) {
            this.prepackedy = this.packedy;
            this.preremainpy = this.remainpy;
            this.remainpy = this.layerThickness - this.prelayer;
            this.packedy = this.packedy - this.layerThickness + this.prelayer;
            this.remainpz = this.lilz;
            this.layerThickness = this.layerinlayer;
            this.layerDone = false;

            this.packLayer();

            this.packedy = this.prepackedy;
            this.remainpy = this.preremainpy;
            this.remainpz = this.pz;
          }

          this.findLayer(this.remainpy);
        } while (this.packing && !this.quit);

        if (this.packedVolume > bestVolume && !this.quit) {
          bestVolume = this.packedVolume;
          this.bestVariant = containerOrientationVariant;
          this.bestIteration = itelayer;
        }

        if (this.hundredPercentPacked) break;
      }

      if (this.hundredPercentPacked) break;

      if (
        container.length == container.height &&
        container.height == container.width
      )
        containerOrientationVariant = 6;

      this.layers = [];
    }
  }

  private findBox(
    hmx: number,
    hy: number,
    hmy: number,
    hz: number,
    hmz: number,
  ) {
    let y: number;
    this.bfx = 32767;
    this.bfy = 32767;
    this.bfz = 32767;
    this.bbfx = 32767;
    this.bbfy = 32767;
    this.bbfz = 32767;
    this.boxi = 0;
    this.bboxi = 0;

    for (
      y = 1;
      y <= this.itemsToPackCount;
      y = y + this.itemsToPack[y].quantity
    ) {
      for (
        this.x = y;
        this.x < this.x + this.itemsToPack[y].quantity - 1;
        this.x++
      ) {
        if (!this.itemsToPack[this.x].isPacked) break;
      }

      if (this.itemsToPack[this.x].isPacked) continue;

      if (this.x > this.itemsToPackCount) return;

      this.analyzeBox(
        hmx,
        hy,
        hmy,
        hz,
        hmz,
        this.itemsToPack[this.x].dim1,
        this.itemsToPack[this.x].dim2,
        this.itemsToPack[this.x].dim3,
      );

      if (
        this.itemsToPack[this.x].dim1 == this.itemsToPack[this.x].dim3 &&
        this.itemsToPack[this.x].dim3 == this.itemsToPack[this.x].dim2
      )
        continue;

      this.analyzeBox(
        hmx,
        hy,
        hmy,
        hz,
        hmz,
        this.itemsToPack[this.x].dim1,
        this.itemsToPack[this.x].dim3,
        this.itemsToPack[this.x].dim2,
      );
      this.analyzeBox(
        hmx,
        hy,
        hmy,
        hz,
        hmz,
        this.itemsToPack[this.x].dim2,
        this.itemsToPack[this.x].dim1,
        this.itemsToPack[this.x].dim3,
      );
      this.analyzeBox(
        hmx,
        hy,
        hmy,
        hz,
        hmz,
        this.itemsToPack[this.x].dim2,
        this.itemsToPack[this.x].dim3,
        this.itemsToPack[this.x].dim1,
      );
      this.analyzeBox(
        hmx,
        hy,
        hmy,
        hz,
        hmz,
        this.itemsToPack[this.x].dim3,
        this.itemsToPack[this.x].dim1,
        this.itemsToPack[this.x].dim2,
      );
      this.analyzeBox(
        hmx,
        hy,
        hmy,
        hz,
        hmz,
        this.itemsToPack[this.x].dim3,
        this.itemsToPack[this.x].dim2,
        this.itemsToPack[this.x].dim1,
      );
    }
  }

  private findLayer(thickness: number) {
    let exdim = 0;
    let dimdif;
    let dimen2 = 0;
    let dimen3 = 0;
    let y: number;
    let z: number;
    let layereval: number;
    let evaluation: number;
    this.layerThickness = 0;
    evaluation = Infinity;

    for (this.x = 1; this.x <= this.itemsToPackCount; this.x++) {
      if (this.itemsToPack[this.x].isPacked) continue;

      for (y = 1; y <= 3; y++) {
        switch (y) {
          case 1:
            exdim = this.itemsToPack[this.x].dim1;
            dimen2 = this.itemsToPack[this.x].dim2;
            dimen3 = this.itemsToPack[this.x].dim3;
            break;

          case 2:
            exdim = this.itemsToPack[this.x].dim2;
            dimen2 = this.itemsToPack[this.x].dim1;
            dimen3 = this.itemsToPack[this.x].dim3;
            break;

          case 3:
            exdim = this.itemsToPack[this.x].dim3;
            dimen2 = this.itemsToPack[this.x].dim1;
            dimen3 = this.itemsToPack[this.x].dim2;
            break;
        }

        layereval = 0;

        if (
          exdim <= thickness &&
          ((dimen2 <= this.px && dimen3 <= this.pz) ||
            (dimen3 <= this.px && dimen2 <= this.pz))
        ) {
          for (z = 1; z <= this.itemsToPackCount; z++) {
            if (!(this.x == z) && !this.itemsToPack[z].isPacked) {
              dimdif = Math.abs(exdim - this.itemsToPack[z].dim1);

              if (Math.abs(exdim - this.itemsToPack[z].dim2) < dimdif) {
                dimdif = Math.abs(exdim - this.itemsToPack[z].dim2);
              }

              if (Math.abs(exdim - this.itemsToPack[z].dim3) < dimdif) {
                dimdif = Math.abs(exdim - this.itemsToPack[z].dim3);
              }

              layereval = layereval + dimdif;
            }
          }

          if (layereval < evaluation) {
            evaluation = layereval;
            this.layerThickness = exdim;
          }
        }
      }
    }

    if (this.layerThickness == 0 || this.layerThickness > this.remainpy)
      this.packing = false;
  }

  private findSmallestZ() {
    let scrapmemb = this.scrapfirst;
    this.smallestZ = scrapmemb;

    while (scrapmemb.post != null) {
      if (scrapmemb.post.cumZ < this.smallestZ.cumZ) {
        this.smallestZ = scrapmemb.post;
      }

      scrapmemb = scrapmemb.post;
    }
  }

  private initialize(container: Container, items: Item[]) {
    this.itemsToPack = [];
    this.itemsPackedInOrder = [];
    this.result = new ContainerPackingResult(container.id);

    // The original code uses 1-based indexing everywhere. This fake entry is added to the beginning
    // of the list to make that possible.
    this.itemsToPack.push(new Item("init", 0, 0, 0, 0));

    this.layers = [];
    this.itemsToPackCount = 0;

    items.forEach((item) => {
      for (let i = 1; i <= item.quantity; i++) {
        const newItem = new Item(
          item.id,
          item.dim1,
          item.dim2,
          item.dim3,
          item.quantity,
        );
        this.itemsToPack.push(newItem);
      }

      this.itemsToPackCount += item.quantity;
    });

    this.itemsToPack.push(new Item("init", 0, 0, 0, 0));

    this.totalContainerVolume =
      container.length * container.height * container.width;
    this.totalItemVolume = 0.0;

    for (this.x = 1; this.x <= this.itemsToPackCount; this.x++) {
      this.totalItemVolume =
        this.totalItemVolume + this.itemsToPack[this.x].volume;
    }

    this.scrapfirst = new ScrapPad();

    this.scrapfirst.pre = null;
    this.scrapfirst.post = null;
    this.packingBest = false;
    this.hundredPercentPacked = false;
    this.quit = false;
  }

  private listCanditLayers() {
    let same: boolean;
    let exdim = 0;
    let dimdif: number;
    let dimen2 = 0;
    let dimen3 = 0;
    let y: number;
    let z: number;
    let k: number;
    let layereval: number;

    this.layerListLen = 0;

    for (this.x = 1; this.x <= this.itemsToPackCount; this.x++) {
      for (y = 1; y <= 3; y++) {
        switch (y) {
          case 1:
            exdim = this.itemsToPack[this.x].dim1;
            dimen2 = this.itemsToPack[this.x].dim2;
            dimen3 = this.itemsToPack[this.x].dim3;
            break;

          case 2:
            exdim = this.itemsToPack[this.x].dim2;
            dimen2 = this.itemsToPack[this.x].dim1;
            dimen3 = this.itemsToPack[this.x].dim3;
            break;

          case 3:
            exdim = this.itemsToPack[this.x].dim3;
            dimen2 = this.itemsToPack[this.x].dim1;
            dimen3 = this.itemsToPack[this.x].dim2;
            break;
        }

        if (
          exdim > this.py ||
          ((dimen2 > this.px || dimen3 > this.pz) &&
            (dimen3 > this.px || dimen2 > this.pz))
        )
          continue;

        same = false;

        for (k = 1; k <= this.layerListLen; k++) {
          if (exdim == this.layers[k].layerDim) {
            same = true;
            continue;
          }
        }

        if (same) continue;

        layereval = 0;

        for (z = 1; z <= this.itemsToPackCount; z++) {
          if (!(this.x == z)) {
            dimdif = Math.abs(exdim - this.itemsToPack[z].dim1);

            if (Math.abs(exdim - this.itemsToPack[z].dim2) < dimdif) {
              dimdif = Math.abs(exdim - this.itemsToPack[z].dim2);
            }
            if (Math.abs(exdim - this.itemsToPack[z].dim3) < dimdif) {
              dimdif = Math.abs(exdim - this.itemsToPack[z].dim3);
            }
            layereval = layereval + dimdif;
          }
        }

        this.layerListLen++;

        this.layers.push(new Layer());
        this.layers[this.layerListLen].layerEval = layereval;
        this.layers[this.layerListLen].layerDim = exdim;
      }
    }
  }

  private outputBoxList() {
    let packCoordX = 0;
    let packCoordY = 0;
    let packCoordZ = 0;
    let packDimX = 0;
    let packDimY = 0;
    let packDimZ = 0;

    switch (this.bestVariant) {
      case 1:
        packCoordX = this.itemsToPack[this.cboxi].coordX;
        packCoordY = this.itemsToPack[this.cboxi].coordY;
        packCoordZ = this.itemsToPack[this.cboxi].coordZ;
        packDimX = this.itemsToPack[this.cboxi].packDimX;
        packDimY = this.itemsToPack[this.cboxi].packDimY;
        packDimZ = this.itemsToPack[this.cboxi].packDimZ;
        break;

      case 2:
        packCoordX = this.itemsToPack[this.cboxi].coordZ;
        packCoordY = this.itemsToPack[this.cboxi].coordY;
        packCoordZ = this.itemsToPack[this.cboxi].coordX;
        packDimX = this.itemsToPack[this.cboxi].packDimZ;
        packDimY = this.itemsToPack[this.cboxi].packDimY;
        packDimZ = this.itemsToPack[this.cboxi].packDimX;
        break;

      case 3:
        packCoordX = this.itemsToPack[this.cboxi].coordY;
        packCoordY = this.itemsToPack[this.cboxi].coordZ;
        packCoordZ = this.itemsToPack[this.cboxi].coordX;
        packDimX = this.itemsToPack[this.cboxi].packDimY;
        packDimY = this.itemsToPack[this.cboxi].packDimZ;
        packDimZ = this.itemsToPack[this.cboxi].packDimX;
        break;

      case 4:
        packCoordX = this.itemsToPack[this.cboxi].coordY;
        packCoordY = this.itemsToPack[this.cboxi].coordX;
        packCoordZ = this.itemsToPack[this.cboxi].coordZ;
        packDimX = this.itemsToPack[this.cboxi].packDimY;
        packDimY = this.itemsToPack[this.cboxi].packDimX;
        packDimZ = this.itemsToPack[this.cboxi].packDimZ;
        break;

      case 5:
        packCoordX = this.itemsToPack[this.cboxi].coordX;
        packCoordY = this.itemsToPack[this.cboxi].coordZ;
        packCoordZ = this.itemsToPack[this.cboxi].coordY;
        packDimX = this.itemsToPack[this.cboxi].packDimX;
        packDimY = this.itemsToPack[this.cboxi].packDimZ;
        packDimZ = this.itemsToPack[this.cboxi].packDimY;
        break;

      case 6:
        packCoordX = this.itemsToPack[this.cboxi].coordZ;
        packCoordY = this.itemsToPack[this.cboxi].coordX;
        packCoordZ = this.itemsToPack[this.cboxi].coordY;
        packDimX = this.itemsToPack[this.cboxi].packDimZ;
        packDimY = this.itemsToPack[this.cboxi].packDimX;
        packDimZ = this.itemsToPack[this.cboxi].packDimY;
        break;
    }

    this.itemsToPack[this.cboxi].coordX = packCoordX;
    this.itemsToPack[this.cboxi].coordY = packCoordY;
    this.itemsToPack[this.cboxi].coordZ = packCoordZ;
    this.itemsToPack[this.cboxi].packDimX = packDimX;
    this.itemsToPack[this.cboxi].packDimY = packDimY;
    this.itemsToPack[this.cboxi].packDimZ = packDimZ;

    this.itemsPackedInOrder.push(this.itemsToPack[this.cboxi]);
  }

  private packLayer() {
    let lenx: number;
    let lenz: number;
    let lpz: number;

    if (this.layerThickness == 0) {
      this.packing = false;
      return;
    }

    this.scrapfirst.cumX = this.px;
    this.scrapfirst.cumZ = 0;

    for (; !this.quit; ) {
      this.findSmallestZ();

      if (this.smallestZ.pre == null && this.smallestZ.post == null) {
        //*** SITUATION-1: NO BOXES ON THE RIGHT AND LEFT SIDES ***

        lenx = this.smallestZ.cumX;
        lpz = this.remainpz - this.smallestZ.cumZ;
        this.findBox(lenx, this.layerThickness, this.remainpy, lpz, lpz);
        this.checkFound();

        if (this.layerDone) break;
        if (this.evened) continue;

        this.itemsToPack[this.cboxi].coordX = 0;
        this.itemsToPack[this.cboxi].coordY = this.packedy;
        this.itemsToPack[this.cboxi].coordZ = this.smallestZ.cumZ;
        if (this.cboxx == this.smallestZ.cumX) {
          this.smallestZ.cumZ = this.smallestZ.cumZ + this.cboxz;
        } else {
          this.smallestZ.post = new ScrapPad();

          this.smallestZ.post.post = null;
          this.smallestZ.post.pre = this.smallestZ;
          this.smallestZ.post.cumX = this.smallestZ.cumX;
          this.smallestZ.post.cumZ = this.smallestZ.cumZ;
          this.smallestZ.cumX = this.cboxx;
          this.smallestZ.cumZ = this.smallestZ.cumZ + this.cboxz;
        }
      } else if (this.smallestZ.pre == null) {
        //*** SITUATION-2: NO BOXES ON THE LEFT SIDE ***

        lenx = this.smallestZ.cumX;
        lenz = this.smallestZ.post!.cumZ - this.smallestZ.cumZ;
        lpz = this.remainpz - this.smallestZ.cumZ;
        this.findBox(lenx, this.layerThickness, this.remainpy, lenz, lpz);
        this.checkFound();

        if (this.layerDone) break;
        if (this.evened) continue;

        this.itemsToPack[this.cboxi].coordY = this.packedy;
        this.itemsToPack[this.cboxi].coordZ = this.smallestZ.cumZ;
        if (this.cboxx == this.smallestZ.cumX) {
          this.itemsToPack[this.cboxi].coordX = 0;

          if (this.smallestZ.cumZ + this.cboxz == this.smallestZ.post!.cumZ) {
            this.smallestZ.cumZ = this.smallestZ.post!.cumZ;
            this.smallestZ.cumX = this.smallestZ.post!.cumX;
            this.trash = this.smallestZ.post!;
            this.smallestZ.post = this.smallestZ.post!.post;

            if (this.smallestZ.post != null) {
              this.smallestZ.post.pre = this.smallestZ;
            }
          } else {
            this.smallestZ.cumZ = this.smallestZ.cumZ + this.cboxz;
          }
        } else {
          this.itemsToPack[this.cboxi].coordX =
            this.smallestZ.cumX - this.cboxx;

          if (this.smallestZ.cumZ + this.cboxz == this.smallestZ.post!.cumZ) {
            this.smallestZ.cumX = this.smallestZ.cumX - this.cboxx;
          } else {
            this.smallestZ.post!.pre = new ScrapPad();

            this.smallestZ.post!.pre.post = this.smallestZ.post;
            this.smallestZ.post!.pre.pre = this.smallestZ;
            this.smallestZ.post! = this.smallestZ.post!.pre;
            this.smallestZ.post!.cumX = this.smallestZ.cumX;
            this.smallestZ.cumX = this.smallestZ.cumX - this.cboxx;
            this.smallestZ.post!.cumZ = this.smallestZ.cumZ + this.cboxz;
          }
        }
      } else if (this.smallestZ.post == null) {
        //*** SITUATION-3: NO BOXES ON THE RIGHT SIDE ***

        lenx = this.smallestZ.cumX - this.smallestZ.pre.cumX;
        lenz = this.smallestZ.pre.cumZ - this.smallestZ.cumZ;
        lpz = this.remainpz - this.smallestZ.cumZ;
        this.findBox(lenx, this.layerThickness, this.remainpy, lenz, lpz);
        this.checkFound();

        if (this.layerDone) break;
        if (this.evened) continue;

        this.itemsToPack[this.cboxi].coordY = this.packedy;
        this.itemsToPack[this.cboxi].coordZ = this.smallestZ.cumZ;
        this.itemsToPack[this.cboxi].coordX = this.smallestZ.pre.cumX;

        if (this.cboxx == this.smallestZ.cumX - this.smallestZ.pre.cumX) {
          if (this.smallestZ.cumZ + this.cboxz == this.smallestZ.pre.cumZ) {
            this.smallestZ.pre.cumX = this.smallestZ.cumX;
            this.smallestZ.pre.post = null;
          } else {
            this.smallestZ.cumZ = this.smallestZ.cumZ + this.cboxz;
          }
        } else {
          if (this.smallestZ.cumZ + this.cboxz == this.smallestZ.pre.cumZ) {
            this.smallestZ.pre.cumX = this.smallestZ.pre.cumX + this.cboxx;
          } else {
            this.smallestZ.pre.post = new ScrapPad();

            this.smallestZ.pre.post.pre = this.smallestZ.pre;
            this.smallestZ.pre.post.post = this.smallestZ;
            this.smallestZ.pre = this.smallestZ.pre.post;
            this.smallestZ.pre!.cumX =
              this.smallestZ.pre.pre!.cumX + this.cboxx;
            this.smallestZ.pre!.cumZ = this.smallestZ.cumZ + this.cboxz;
          }
        }
      } else if (this.smallestZ.pre.cumZ == this.smallestZ.post.cumZ) {
        //*** SITUATION-4: THERE ARE BOXES ON BOTH OF THE SIDES ***

        //*** SUBSITUATION-4A: SIDES ARE EQUAL TO EACH OTHER ***

        lenx = this.smallestZ.cumX - this.smallestZ.pre.cumX;
        lenz = this.smallestZ.pre.cumZ - this.smallestZ.cumZ;
        lpz = this.remainpz - this.smallestZ.cumZ;

        this.findBox(lenx, this.layerThickness, this.remainpy, lenz, lpz);
        this.checkFound();

        if (this.layerDone) break;
        if (this.evened) continue;

        this.itemsToPack[this.cboxi].coordY = this.packedy;
        this.itemsToPack[this.cboxi].coordZ = this.smallestZ.cumZ;

        if (this.cboxx == this.smallestZ.cumX - this.smallestZ.pre.cumX) {
          this.itemsToPack[this.cboxi].coordX = this.smallestZ.pre.cumX;

          if (this.smallestZ.cumZ + this.cboxz == this.smallestZ.post.cumZ) {
            this.smallestZ.pre.cumX = this.smallestZ.post.cumX;

            if (this.smallestZ.post.post != null) {
              this.smallestZ.pre.post = this.smallestZ.post.post;
              this.smallestZ.post.post.pre = this.smallestZ.pre;
            } else {
              this.smallestZ.pre.post = null;
            }
          } else {
            this.smallestZ.cumZ = this.smallestZ.cumZ + this.cboxz;
          }
        } else if (this.smallestZ.pre.cumX < this.px - this.smallestZ.cumX) {
          if (this.smallestZ.cumZ + this.cboxz == this.smallestZ.pre.cumZ) {
            this.smallestZ.cumX = this.smallestZ.cumX - this.cboxx;
            this.itemsToPack[this.cboxi].coordX = this.smallestZ.cumX;
          } else {
            this.itemsToPack[this.cboxi].coordX = this.smallestZ.pre.cumX;
            this.smallestZ.pre.post = new ScrapPad();

            this.smallestZ.pre.post.pre = this.smallestZ.pre;
            this.smallestZ.pre.post.post = this.smallestZ;
            this.smallestZ.pre = this.smallestZ.pre.post;
            this.smallestZ.pre.cumX = this.smallestZ.pre.pre!.cumX + this.cboxx;
            this.smallestZ.pre.cumZ = this.smallestZ.cumZ + this.cboxz;
          }
        } else {
          if (this.smallestZ.cumZ + this.cboxz == this.smallestZ.pre.cumZ) {
            // The carton sits at the old pre.cumX, then the pre segment grows over it.
            // Upstream assigns coordX after the increment, one carton width to the right
            // of the space the scrap pad marks as filled (duplicate placement defect).
            this.itemsToPack[this.cboxi].coordX = this.smallestZ.pre.cumX;
            this.smallestZ.pre.cumX = this.smallestZ.pre.cumX + this.cboxx;
          } else {
            this.itemsToPack[this.cboxi].coordX =
              this.smallestZ.cumX - this.cboxx;
            this.smallestZ.post.pre = new ScrapPad();

            this.smallestZ.post.pre.post = this.smallestZ.post;
            this.smallestZ.post.pre.pre = this.smallestZ;
            this.smallestZ.post = this.smallestZ.post.pre;
            this.smallestZ.post!.cumX = this.smallestZ.cumX;
            this.smallestZ.post!.cumZ = this.smallestZ.cumZ + this.cboxz;
            this.smallestZ.cumX = this.smallestZ.cumX - this.cboxx;
          }
        }
      } else {
        //*** SUBSITUATION-4B: SIDES ARE NOT EQUAL TO EACH OTHER ***

        lenx = this.smallestZ.cumX - this.smallestZ.pre.cumX;
        lenz = this.smallestZ.pre.cumZ - this.smallestZ.cumZ;
        lpz = this.remainpz - this.smallestZ.cumZ;
        this.findBox(lenx, this.layerThickness, this.remainpy, lenz, lpz);
        this.checkFound();

        if (this.layerDone) break;
        if (this.evened) continue;

        this.itemsToPack[this.cboxi].coordY = this.packedy;
        this.itemsToPack[this.cboxi].coordZ = this.smallestZ.cumZ;
        this.itemsToPack[this.cboxi].coordX = this.smallestZ.pre.cumX;

        if (this.cboxx == this.smallestZ.cumX - this.smallestZ.pre.cumX) {
          if (this.smallestZ.cumZ + this.cboxz == this.smallestZ.pre.cumZ) {
            this.smallestZ.pre.cumX = this.smallestZ.cumX;
            this.smallestZ.pre.post = this.smallestZ.post;
            this.smallestZ.post.pre = this.smallestZ.pre;
          } else {
            this.smallestZ.cumZ = this.smallestZ.cumZ + this.cboxz;
          }
        } else {
          if (this.smallestZ.cumZ + this.cboxz == this.smallestZ.pre.cumZ) {
            this.smallestZ.pre.cumX = this.smallestZ.pre.cumX + this.cboxx;
          } else if (
            this.smallestZ.cumZ + this.cboxz ==
            this.smallestZ.post.cumZ
          ) {
            this.itemsToPack[this.cboxi].coordX =
              this.smallestZ.cumX - this.cboxx;
            this.smallestZ.cumX = this.smallestZ.cumX - this.cboxx;
          } else {
            this.smallestZ.pre.post = new ScrapPad();

            this.smallestZ.pre.post.pre = this.smallestZ.pre;
            this.smallestZ.pre.post.post = this.smallestZ;
            this.smallestZ.pre = this.smallestZ.pre.post;
            this.smallestZ.pre!.cumX =
              this.smallestZ.pre.pre!.cumX + this.cboxx;
            this.smallestZ.pre!.cumZ = this.smallestZ.cumZ + this.cboxz;
          }
        }
      }

      this.volumeCheck();
    }
  }
  private report(container: Container) {
    this.quit = false;

    switch (this.bestVariant) {
      case 1:
        this.px = container.length;
        this.py = container.height;
        this.pz = container.width;
        break;

      case 2:
        this.px = container.width;
        this.py = container.height;
        this.pz = container.length;
        break;

      case 3:
        this.px = container.width;
        this.py = container.length;
        this.pz = container.height;
        break;

      case 4:
        this.px = container.height;
        this.py = container.length;
        this.pz = container.width;
        break;

      case 5:
        this.px = container.length;
        this.py = container.width;
        this.pz = container.height;
        break;

      case 6:
        this.px = container.height;
        this.py = container.width;
        this.pz = container.length;
        break;
    }

    this.packingBest = true;
    this.layers = [];
    this.layers.push(new Layer(0, -1));
    this.listCanditLayers();
    this.layers.sort((a, b) => a.layerEval - b.layerEval);
    this.packedVolume = 0;
    this.packedy = 0;
    this.packing = true;
    this.layerThickness = this.layers[this.bestIteration].layerDim;
    this.remainpy = this.py;
    this.remainpz = this.pz;

    for (this.x = 1; this.x <= this.itemsToPackCount; this.x++) {
      this.itemsToPack[this.x].isPacked = false;
    }

    do {
      this.layerinlayer = 0;
      this.layerDone = false;
      this.packLayer();
      this.packedy = this.packedy + this.layerThickness;
      this.remainpy = this.py - this.packedy;

      if (this.layerinlayer > 0.0001) {
        this.prepackedy = this.packedy;
        this.preremainpy = this.remainpy;
        this.remainpy = this.layerThickness - this.prelayer;
        this.packedy = this.packedy - this.layerThickness + this.prelayer;
        this.remainpz = this.lilz;
        this.layerThickness = this.layerinlayer;
        this.layerDone = false;
        this.packLayer();
        this.packedy = this.prepackedy;
        this.remainpy = this.preremainpy;
        this.remainpz = this.pz;
      }

      if (!this.quit) {
        this.findLayer(this.remainpy);
      }
    } while (this.packing && !this.quit);
  }

  private volumeCheck() {
    this.itemsToPack[this.cboxi].isPacked = true;
    this.itemsToPack[this.cboxi].packDimX = this.cboxx;
    this.itemsToPack[this.cboxi].packDimY = this.cboxy;
    this.itemsToPack[this.cboxi].packDimZ = this.cboxz;
    this.packedVolume = this.packedVolume + this.itemsToPack[this.cboxi].volume;
    this.packedItemCount++;

    if (this.packingBest) {
      this.outputBoxList();
    } else if (
      this.packedVolume == this.totalContainerVolume ||
      this.packedVolume == this.totalItemVolume
    ) {
      this.packing = false;
      this.hundredPercentPacked = true;
    }
  }
}

export type PackIncrementalAggregatedResult = {
  containerId: string;
  itemQuantities: { itemId: string; quantity: number }[];
};

export type PackIncrementalResult = {
  containers: Container[];
  results: ContainerPackingResult[];
  aggregatedResults: PackIncrementalAggregatedResult[];
};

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

      // Guard: never report overlapping cartons as packed. One greedy pass in
      // packing order: a carton is kept only if it overlaps no carton already
      // kept; every other carton moves to the unpacked list.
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
   *
   * @param itemsToPack
   * @param algorithmTypeIDs
   *
   * Generate as many containers of the same dimensions as needed to pack all items.
   */
  public static packIncremental(
    itemsToPack: Item[],
    containerDimensions: { length: number; height: number; width: number },
    maxVolumePercentage = 100,
    idGenerator: () => string = uuidv4,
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
        containerDimensions.height * scaleFactor,
        containerDimensions.width * scaleFactor,
      );

      const result = this.packSingle(container, remainingItems);
      results.push(result);
      containers.push(container);

      remainingItems = result.algorithmPackingResults[0].unpackedItems;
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

    return { containers, results, aggregatedResults };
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
