# 3D Container Packing in TypeScript

This is a maintained fork of [TaherJerbi/3d-bin-packing-ts](https://github.com/TaherJerbi/3d-bin-packing-ts), which is a TypeScript port of the [3DContainerPacking C# library by davidmchapman](https://github.com/davidmchapman/3DContainerPacking). See the [changelog](./CHANGELOG.md) for what this fork fixed and added.

It contains an implementation of the EB-AFIT algorithm, a heuristic approach designed to solve the three-dimensional pallet-packing problem, also known as 3D bin packing. It was developed by Erhan Baltacıoğlu (EB) at the U.S. Air Force Institute of Technology (AFIT) as part of his master's thesis in 2001, and later described in a paper co-authored with James T. Moore and Raymond R. Hill Jr. in 2006. If you want to learn more about the algorithm and its' history, visit reference implementation repository: https://github.com/wknechtel/3d-bin-pack.

This TypeScript port includes all the original functionality plus a `packIncremental` feature that automatically distributes items across multiple containers of the same dimensions.

## Features

- Pack items into containers with optimal space utilization.
- Incremental packing to distribute items across multiple containers of the same size.
- TypeScript support with full type definitions.
- A result never reports overlapping cartons, and `validatePacking` checks any result.
- A command line (`pack3d`) that reads a JSON request and writes a JSON response.
- No runtime dependencies. The built package runs on Node 20 or later; running the TypeScript source directly needs Node 22.18 or later.

Check out the [examples](./examples) folder for runnable code samples.

## Usage

### Installation

This fork is not published to npm. `npm install 3d-bin-packing-ts` and `npx pack3d` deliver the upstream package, which does not have this fork's fixes. Installing from a git URL is not supported either: the package is built by `npm run build`, and the built `dist/` folder is not in the repository.

Use a clone:

```bash
git clone https://github.com/ahanifi/3d-bin-packing-ts.git
cd 3d-bin-packing-ts
npm ci
npm run build
```

The examples below import from `'3d-bin-packing-ts'`. From a clone, after `npm run build`, import from `./dist/index.mjs` (or `require('./dist/index.js')`), or import from `./src/index.ts` on Node 22.18 or later.

### Basic Usage

```typescript
import { Container, Item, PackingService, PackingAlgorithmType } from '3d-bin-packing-ts';

// Create a container
const container = new Container('container1', 100, 100, 100);

// Create items to pack
const items = [
  new Item('item1', 30, 40, 50, 1),
  new Item('item2', 20, 30, 40, 2),
  new Item('item3', 10, 20, 30, 3)
];

// Pack items into the container
const result = PackingService.packSingle(container, items);

// Check if all items were packed
console.log(`All items packed: ${result.algorithmPackingResults[0].isCompletePacked}`);

// Get packed items with their positions
const packedItems = result.algorithmPackingResults[0].packedItems;
console.log('Packed items:', packedItems);

// Get unpacked items
const unpackedItems = result.algorithmPackingResults[0].unpackedItems;
console.log('Unpacked items:', unpackedItems);
```

### Packing Multiple Containers

```typescript
import { Container, Item, PackingService } from '3d-bin-packing-ts';

// Create multiple containers
const containers = [
  new Container('container1', 100, 100, 100),
  new Container('container2', 150, 150, 150)
];

// Create items to pack
const items = [
  new Item('item1', 30, 40, 50, 1),
  new Item('item2', 20, 30, 40, 2),
  new Item('item3', 10, 20, 30, 3)
];

// Pack items into containers
const results = PackingService.pack(containers, items);

// Process results for each container
results.forEach(result => {
  console.log(`Container ${result.containerId}:`);
  console.log(`- Packed items: ${result.algorithmPackingResults[0].packedItems.length}`);
  console.log(`- Unpacked items: ${result.algorithmPackingResults[0].unpackedItems.length}`);
  console.log(`- Volume utilization: ${result.algorithmPackingResults[0].percentContainerVolumePacked}%`);
});
```

### Incremental Packing

```typescript
import { Item, PackingService } from '3d-bin-packing-ts';

// Create items to pack
const items = [
  new Item('item1', 30, 40, 50, 1),
  new Item('item2', 20, 30, 40, 2),
  new Item('item3', 10, 20, 30, 3)
];

// Define container dimensions
const containerDimensions = { length: 100, width: 100, height: 100 };

// Pack items incrementally (creates as many containers as needed)
const result = PackingService.packIncremental(items, containerDimensions);

// Get information about containers and item distribution
console.log(`Number of containers needed: ${result.containers.length}`);

// Get aggregated results (which items went into which container)
result.aggregatedResults.forEach(aggResult => {
  console.log(`Container ${aggResult.containerId}:`);
  aggResult.itemQuantities.forEach(itemQty => {
    console.log(`- Item ${itemQty.itemId}: ${itemQty.quantity} units`);
  });
});
```

## API Reference

### Classes

#### `Container`

Represents a 3D container to pack items into.

```typescript
new Container(id: string, length: number, width: number, height: number)
```

#### `Item`

Represents a 3D item to be packed.

```typescript
new Item(id: string, dim1: number, dim2: number, dim3: number, quantity: number)
```

#### `PackingService`

Static service for packing operations.

Methods:
- `packSingle(container, items, algorithmTypeIDs?)`: Pack items into a single container
- `pack(containers, items, algorithmTypeIDs?)`: Pack items into multiple containers
- `packIncremental(items, containerDimensions, maxVolumePercentage?, idGenerator?)`: Pack items into as many containers as needed. Items that cannot fit an empty container are returned in `unpackedItems`. The default `idGenerator` is `crypto.randomUUID()`

Sizes must be finite numbers greater than 0 and quantities non-negative integers, or the call throws a `RangeError`. The library still accepts decimal sizes, but results for them can differ from the same load in whole units (see [Units](#units)).

### Interfaces and Types

#### `AlgorithmPackingResult`

Contains the results of a packing operation.

Properties:
- `packedItems`: Array of packed items with their positions, in request order with the copies of one id together (not the order in which they were packed)
- `unpackedItems`: Array of items that couldn't be packed
- `isCompletePacked`: Boolean indicating if all items were packed
- `packTimeMilliseconds`: Time taken for packing
- `percentContainerVolumePacked`: Percentage of container volume utilized
- `percentItemVolumePacked`: Percentage of total item volume packed (0 for an empty load)
- `overlapsRemoved`: Cartons the overlap check moved to `unpackedItems` (normally 0)

### `validatePacking`

```typescript
import { validatePacking } from '3d-bin-packing-ts';

const check = validatePacking(container, result.algorithmPackingResults[0].packedItems);
// { valid, inBounds, dimsMatch, overlaps: [index, index][] }
```

Checks that every carton lies inside the container, that its packed dimensions are a rotation of its sizes, and that no two cartons overlap (touching faces are fine).

### `buildResponse`

```typescript
buildResponse(container, result, requested, { placements, version }): PackResponse
```

Builds the command line's response (see [Response](#response)) from one `AlgorithmPackingResult`. `requested` lists `{ id, quantity }` in request order. It throws an `Error` instead of returning a response when packed plus unpacked cartons differ from the requested total, or when the packed cartons fail `validatePacking`.

## Coordinates

A placed carton has its origin corner at (`coordX`, `coordY`, `coordZ`) and extends `packDimX`, `packDimY`, `packDimZ` from it. **X runs along the container length, Y along its height, Z along its width.** Cartons are packed from the origin (0, 0, 0) outward.

## Units

The inherited algorithm compares sizes for exact equality, so the same geometry written in a different number form (decimals instead of whole numbers) can change how many cartons pack. Measured on random loads, sending the same sizes as decimals changed the packed count in about one load in six.

- The command line accepts whole numbers only. Send whole units, such as millimetres, rounded up.
- Whole-number loads give the same result at every unit scale tested (the same load in units of 1, 10, 100 and 1,000).
- The library itself still accepts decimal sizes, and results for them can differ from the same load in whole units.

## Command line

`pack3d` reads one JSON request and writes one JSON response. Run it from a clone of this repository, either from the TypeScript source (Node 22.18 or later, no build step):

```bash
npm run pack3d -- --in request.json --pretty
```

or from the build (Node 20 or later):

```bash
npm run build
node dist/cli.js --in request.json --pretty
```

The `pack3d` script passes `--disable-warning=MODULE_TYPELESS_PACKAGE_JSON` to Node. Without it, Node prints a warning on stderr that the source file has no module type, which would mix into the output of a tool that is meant to be piped.

**A load fits only when `complete` is `true`.** A response is only written for a packing that passes `validatePacking`; anything else is exit 1 with no response.

### Request

```json
{
  "container": { "id": "demo", "length": 1000, "width": 500, "height": 400 },
  "items": [
    { "id": "A", "dim1": 400, "dim2": 300, "dim3": 200, "quantity": 2 },
    { "id": "B", "dim1": 600, "dim2": 500, "dim3": 100, "quantity": 1 },
    { "id": "C", "dim1": 1200, "dim2": 100, "dim3": 100, "quantity": 1 }
  ]
}
```

| Field | Rule |
|-------|------|
| `container.id`, `items[].id` | Non-empty string. Item ids must be unique |
| `length`, `width`, `height`, `dim1`, `dim2`, `dim3` | Whole number greater than 0. A decimal such as `99.5` is rejected (see [Units](#units)) |
| Volume | `length * width * height` of the container and `dim1 * dim2 * dim3` of each item must be at most 9,007,199,254,740,991 (`Number.MAX_SAFE_INTEGER`), or the request is rejected with "dimensions are too large" |
| `quantity` | Integer, 0 or more |
| Total quantity | At most 50,000 across all items (a limit of the command line, not the library) |

Unknown keys are ignored. A leading byte-order mark and CRLF line endings are accepted.

Packing time grows with the square of the carton count: about 1.5 s for 10,000 cartons, 4 s for 20,000 and 12 s for 40,000 on one test machine. Set your own process timeout when you call the command line.

### Options

| Option | Effect |
|--------|--------|
| `--in <file>` | Read the request from a file instead of standard input |
| `--out <file>` | Write the response to a file instead of standard output |
| `--pretty` | Indent the JSON with two spaces (default is one compact line) |
| `--no-placements` | Leave out the `placements` array |

### Response

The same request always gives byte-identical output. Keys appear in this order:

| Key | Meaning |
|-----|---------|
| `engine` | `name`, `version`, `algorithm` (`EB_AFIT`) |
| `container` | `id`, `length`, `width`, `height` as read |
| `complete` | `true` when every carton was packed. The load fits only when this is `true` |
| `valid` | Always `true`: a packing that fails `validatePacking` is exit 1 with no response |
| `overlapsRemoved` | Cartons the overlap check moved to unpacked (normally 0). They are counted in `unpackedCount` |
| `packedCount`, `unpackedCount` | Carton counts. Together they always equal the total requested quantity |
| `percentContainerVolumePacked`, `percentItemVolumePacked` | Percentages, rounded to 2 decimals |
| `packedById`, `unpackedById` | `{ id, quantity }` per item id, in request order, zero counts omitted |
| `placements` | One `{ id, x, y, z, dx, dy, dz }` per packed carton, in request order with the copies of one id together (not in packing order). Omitted by `--no-placements` |

Response for the request above (`npm run pack3d -- --in request.json`):

```json
{"engine":{"name":"3d-bin-packing-ts","version":"1.1.0","algorithm":"EB_AFIT"},"container":{"id":"demo","length":1000,"width":500,"height":400},"complete":false,"valid":true,"overlapsRemoved":0,"packedCount":3,"unpackedCount":1,"percentContainerVolumePacked":39,"percentItemVolumePacked":86.67,"packedById":[{"id":"A","quantity":2},{"id":"B","quantity":1}],"unpackedById":[{"id":"C","quantity":1}],"placements":[{"id":"A","x":0,"y":0,"z":0,"dx":400,"dy":200,"dz":300},{"id":"A","x":400,"y":0,"z":0,"dx":400,"dy":200,"dz":300},{"id":"B","x":0,"y":200,"z":0,"dx":600,"dy":100,"dz":500}]}
```

Carton C is 1,200 long and cannot fit a 1,000 container in any rotation, so it is reported as unpacked. A load that does not fully fit is still a successful run (exit 0, `complete: false`).

### Exit codes and errors

| Code | Meaning |
|------|---------|
| 0 | Response written |
| 1 | Engine fault: an unexpected failure while packing, cartons lost or duplicated (packed plus unpacked differs from the requested total), or a packing that fails `validatePacking`. Nothing is written to standard output or to `--out` |
| 2 | Bad request or bad arguments, including an unreadable input file or an unwritable `--out` path |

Errors go to standard error as one line of JSON and nothing is written to standard output:

```json
{"error":"Container \"demo\": length must be a positive whole number"}
```

The two engine-fault messages are `engine lost or duplicated cartons: requested <n>, got <m>` and `engine produced an invalid packing`.

## Tests

Node's built-in test runner runs the tests (Node 22.18 or later). Run `npm ci` once first to install the type and build tools:

```bash
npm test
```

This takes about 15 seconds and checks 70 of the original project's 700 published reference results (every tenth), a 500-case golden set of placements, and unit tests for each fix. To check all 700 (under a minute):

```bash
ORLIB_FULL=1 npm test            # bash
$env:ORLIB_FULL = "1"; npm test  # PowerShell
```

The reference data is in `test/fixtures/ORLibrary.txt`, from the MIT-licensed C# project (license copy beside it). CI runs the type check, the full set and the build on Ubuntu and Windows on every push and pull request, then runs the built command line once.

## License

MIT. See [LICENSE.md](./LICENSE.md).
