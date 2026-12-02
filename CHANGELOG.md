# Changelog

## 1.1.0 (Dec 2, 2026)

First release of this maintained fork of [TaherJerbi/3d-bin-packing-ts](https://github.com/TaherJerbi/3d-bin-packing-ts).

### Fixed

- Two cartons could be reported at the same coordinates. Cause: a two-line ordering error in one branch of the layer-packing code, inherited from the C# original (`EB_AFIT.cs`, around lines 957 to 961).
- `packSingle` now checks its own result: a carton that overlaps one already kept is moved to `unpackedItems`, so a result never reports overlapping cartons. `AlgorithmPackingResult.overlapsRemoved` counts how many were moved (normally 0).
- `packIncremental` never ended when an item could not fit an empty container. It now stops and returns those items in `unpackedItems`.
- `packIncremental` swapped width and height when building each container.
- Layer choice depended on the unit of measure: a hard-coded 1,000,000 stood in for infinity. The same load packed 237 of 650 items in centimetres and 37 of 650 in millimetres. It now packs 237 either way.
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
- `AlgorithmPackingResult.overlapsRemoved`.

### Changed

- The `uuid` dependency is removed. The package has no runtime dependencies. `packIncremental` uses `crypto.randomUUID()` by default.
- The source is erasable TypeScript, split by responsibility, that Node 22.18 or later runs directly. `engines.node` is `>=22.18`.
- `repository.url` points to this fork.

### Tests

- A 500-case golden set of hashed placements.
- The original project's 700 published reference results (the full set runs with `ORLIB_FULL=1`).
- Unit tests for each fix, the validator, the command line and speed.
- CI runs type check, the full test suite and the build on every push and pull request.

### Credit

The loop-condition, divide-by-zero and early-exit fixes come from the C# original's open pull requests [#42](https://github.com/davidmchapman/3DContainerPacking/pull/42), [#43](https://github.com/davidmchapman/3DContainerPacking/pull/43) and [#44](https://github.com/davidmchapman/3DContainerPacking/pull/44) (authors `psychopatt`, `brendonparker`, `Donaut`).