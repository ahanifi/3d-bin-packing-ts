# Changelog

## 1.1.0 (Dec 2, 2026)

First release of this maintained fork of [TaherJerbi/3d-bin-packing-ts](https://github.com/TaherJerbi/3d-bin-packing-ts).

### Fixed

- Two cartons could be reported at the same coordinates. Cause: a two-line ordering error in one branch of the layer-packing code, inherited from the C# original (`EB_AFIT.cs`, around lines 957 to 961).
- `packSingle` now checks its own result: a carton that overlaps one already kept is moved to `unpackedItems`, so a result never reports overlapping cartons. `AlgorithmPackingResult.overlapsRemoved` counts how many were moved (normally 0).
- `packIncremental` never ended when an item could not fit an empty container. It now stops and returns those items in `unpackedItems`.
- `packIncremental` swapped width and height when building each container.
- Layer choice depended on the unit of measure: a hard-coded 1,000,000 stood in for infinity. The same load packed 237 of 650 items in centimetres and 37 of 650 in millimetres.
- Box choice depended on the unit of measure above 32,767: a hard-coded 32,767 stood in for infinity. The same load packed 237 at unit scales 1 and 10 but 201 at 100 and 1,000. With both fixes the result is the same at every unit scale tested (1, 10, 100 and 1,000).
- The item percentage was `NaN` for an empty load. It is now 0.
- Invalid sizes and quantities (zero, negative, `NaN`, infinite, non-integer or negative quantity) were accepted silently. They now throw a `RangeError`.

### Faster

Same placements, less time. 500 seeded cases and all 700 published reference results are unchanged.

| Load | Before | After |
|------|--------|-------|
| 1,454 cartons, 11 sizes, does not fully fit | 137.5 s | **1.8 s** |
| 10,000 identical cartons | 25.8 s | **3.7 s** |
| 700-case published reference set | about 236 s | **about 57 s** |

### Added

- `validatePacking(container, packedItems)` and the `PackingValidation` type: checks bounds, carton dimensions and overlaps of a result.
- Command line `pack3d`: reads a JSON request, writes a deterministic JSON response. See the README.
- `buildResponse(container, result, requested, options)` and the `PackResponse` type: the command line's response, built from one packing result.
- `AlgorithmPackingResult.overlapsRemoved`.

### Command line rules

- Sizes must be whole numbers greater than 0. A decimal such as `99.5` is rejected (exit 2), because the same geometry written as decimals can change how many cartons pack.
- A container or item whose volume is above `Number.MAX_SAFE_INTEGER` is rejected as "dimensions are too large" (exit 2).
- At most 50,000 cartons per request (exit 2 above it). Packing time grows with the square of the carton count.
- A result that loses or duplicates cartons, or that fails `validatePacking`, is exit 1 with no response. A response is only ever written with `valid: true`.
- An unwritable `--out` path is exit 2 (a bad request), not exit 1.

### Changed

- `PackingAlgorithmType` is now a constant object with a type of the same name. It was an `enum`. `PackingAlgorithmType.EB_AFIT` still works, and its value is the string `"EB_AFIT"`.
- The `uuid` dependency is removed. The package has no runtime dependencies. `packIncremental` uses `crypto.randomUUID()` by default.
- The source is erasable TypeScript, split by responsibility, that Node 22.18 or later runs directly. The built package runs on Node 20 or later (`engines.node` is `>=20`), and only `dist/` is packaged.
- `repository.url` points to this fork.

### Tests

- A 500-case golden set of hashed placements.
- The original project's 700 published reference results (the full set runs with `ORLIB_FULL=1`).
- Unit tests for each fix, the validator, the command line and speed.
- CI runs type check, the full test suite and the build on Ubuntu and Windows on every push and pull request, then runs the built command line once.

### Credit

The loop-condition, divide-by-zero and early-exit fixes come from the C# original's open pull requests [#42](https://github.com/davidmchapman/3DContainerPacking/pull/42), [#43](https://github.com/davidmchapman/3DContainerPacking/pull/43) and [#44](https://github.com/davidmchapman/3DContainerPacking/pull/44) (authors `psychopatt`, `brendonparker`, `Donaut`).
