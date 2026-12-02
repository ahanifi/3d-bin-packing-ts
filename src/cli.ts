#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import { PackingService } from "./packing-service.ts";
import { parseRequest } from "./request.ts";
import { buildResponse } from "./response.ts";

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

  let body: string;
  try {
    const { container, items } = parsed;
    const r = PackingService.packSingle(container, items).algorithmPackingResults[0];
    const response = buildResponse(container, r, items, {
      placements: opts.placements,
      version: readVersion(),
    });
    body = JSON.stringify(response, null, opts.pretty ? 2 : 0) + "\n";
  } catch (e) {
    /* Request is fully validated: any failure here, including an untrustworthy result, is an engine fault. */
    return fail(e, 1);
  }

  if (opts.outFile === undefined) {
    process.stdout.write(body);
    return 0;
  }
  try {
    writeFileSync(opts.outFile, body, "utf8");
  } catch (e) {
    const why = e instanceof Error ? e.message : String(e);
    return fail(`Cannot write response: ${why}`, 2);
  }
  return 0;
}

function fail(e: unknown, code: number): number {
  const message = e instanceof Error ? e.message : String(e);
  process.stderr.write(JSON.stringify({ error: message }) + "\n");
  return code;
}

process.exitCode = main();
