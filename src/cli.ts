#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import { PackingService } from "./packing-service.ts";
import { validatePacking } from "./validate.ts";
import { parseRequest } from "./request.ts";
import type { Item } from "./types.ts";

type Options = {
  inFile?: string;
  outFile?: string;
  pretty: boolean;
  placements: boolean;
};

function parseArgs(argv: string[]): Options {
  const o: Options = { pretty: false, placements: true };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--pretty") o.pretty = true;
    else if (a === "--no-placements") o.placements = false;
    else if (a === "--in" || a === "--out") {
      const v = argv[++i];
      if (v === undefined || v.startsWith("--")) {
        throw new RangeError(`${a} needs a file path`);
      }
      if (a === "--in") o.inFile = v;
      else o.outFile = v;
    } else {
      throw new RangeError(`Unknown argument "${a}"`);
    }
  }
  return o;
}

/** Counts per id, in the order the ids first appear in the request. */
function countById(order: string[], list: Item[]) {
  const n = new Map<string, number>();
  for (const it of list) n.set(it.id, (n.get(it.id) ?? 0) + 1);
  return order
    .filter((id) => (n.get(id) ?? 0) > 0)
    .map((id) => ({ id, quantity: n.get(id) as number }));
}

function readVersion(): string {
  /* tsconfig targets CommonJS, which rejects import.meta; Node runs this file as ESM and tsup shims it for the CJS build. */
  // @ts-expect-error TS1343
  const url = new URL("../package.json", import.meta.url);
  return JSON.parse(readFileSync(url, "utf8")).version;
}

function main(): number {
  let opts: Options;
  let text: string;
  let parsed: ReturnType<typeof parseRequest>;
  try {
    opts = parseArgs(process.argv.slice(2));
    try {
      text = readFileSync(opts.inFile ?? 0, "utf8");
    } catch (e) {
      const why = e instanceof Error ? e.message : String(e);
      throw new RangeError(`Cannot read request: ${why}`);
    }
    parsed = parseRequest(text);
  } catch (e) {
    return fail(e, e instanceof RangeError ? 2 : 1);
  }

  try {
    const { container, items } = parsed;
    const r = PackingService.packSingle(container, items).algorithmPackingResults[0];
    const order = items.map((i) => i.id);
    const response: Record<string, unknown> = {
      engine: {
        name: "3d-bin-packing-ts",
        version: readVersion(),
        algorithm: "EB_AFIT",
      },
      container: {
        id: container.id,
        length: container.length,
        width: container.width,
        height: container.height,
      },
      complete: r.isCompletePacked,
      valid: validatePacking(container, r.packedItems).valid,
      overlapsRemoved: r.overlapsRemoved,
      packedCount: r.packedItems.length,
      unpackedCount: r.unpackedItems.length,
      percentContainerVolumePacked: r.percentContainerVolumePacked,
      percentItemVolumePacked: r.percentItemVolumePacked,
      packedById: countById(order, r.packedItems),
      unpackedById: countById(order, r.unpackedItems),
    };
    if (opts.placements) {
      response.placements = r.packedItems.map((p) => ({
        id: p.id,
        x: p.coordX,
        y: p.coordY,
        z: p.coordZ,
        dx: p.packDimX,
        dy: p.packDimY,
        dz: p.packDimZ,
      }));
    }
    const body = JSON.stringify(response, null, opts.pretty ? 2 : 0) + "\n";
    if (opts.outFile !== undefined) writeFileSync(opts.outFile, body, "utf8");
    else process.stdout.write(body);
    return 0;
  } catch (e) {
    /* Request is fully validated: any failure here is an engine fault, whatever its type. */
    return fail(e, 1);
  }
}

function fail(e: unknown, code: number): number {
  const message = e instanceof Error ? e.message : String(e);
  process.stderr.write(JSON.stringify({ error: message }) + "\n");
  return code;
}

process.exitCode = main();
