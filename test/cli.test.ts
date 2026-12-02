import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { MAX_TOTAL_QUANTITY, parseRequest } from "../src/request.ts";

const NODE = ["--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", "src/cli.ts"];

function run(input: string, args: string[] = [], pre: string[] = []) {
  const r = spawnSync(
    process.execPath,
    [...pre, ...NODE, ...args],
    { input, cwd: process.cwd(), encoding: "utf8" },
  );
  return { code: r.status, out: r.stdout, err: r.stderr };
}

const container = { id: "45HQ", length: 13500, width: 2340, height: 2650 };
const full = JSON.stringify({
  container,
  items: [{ id: "A", dim1: 998, dim2: 724, dim3: 145, quantity: 45 }],
});
const oversize = JSON.stringify({
  container,
  items: [
    { id: "A", dim1: 998, dim2: 724, dim3: 145, quantity: 2 },
    { id: "big", dim1: 20000, dim2: 10, dim3: 10, quantity: 1 },
  ],
});

test("full fit: exit 0, complete, valid, packedById", () => {
  const r = run(full);
  assert.equal(r.code, 0);
  assert.equal(r.err, "");
  assert.ok(r.out.endsWith("}\n") && r.out.indexOf("\n") === r.out.length - 1);
  const j = JSON.parse(r.out);
  assert.equal(j.complete, true);
  assert.equal(j.valid, true);
  assert.equal(j.overlapsRemoved, 0);
  assert.deepEqual(j.packedById, [{ id: "A", quantity: 45 }]);
  assert.deepEqual(j.unpackedById, []);
  assert.equal(j.packedCount, 45);
  assert.equal(j.unpackedCount, 0);
  assert.equal(j.placements.length, 45);
  assert.deepEqual(j.container, container);
  assert.equal(j.engine.name, "3d-bin-packing-ts");
  assert.equal(j.engine.algorithm, "EB_AFIT");
  assert.equal(
    j.engine.version,
    JSON.parse(readFileSync("package.json", "utf8")).version,
  );
  assert.equal(j.engine.version, "1.1.0");
});

test("oversize item: exit 0, incomplete, listed in unpackedById", () => {
  const r = run(oversize);
  assert.equal(r.code, 0);
  const j = JSON.parse(r.out);
  assert.equal(j.complete, false);
  assert.deepEqual(j.unpackedById, [{ id: "big", quantity: 1 }]);
  assert.deepEqual(j.packedById, [{ id: "A", quantity: 2 }]);
  assert.equal(j.unpackedCount, 1);
});

test("same request twice gives byte-identical stdout", () => {
  assert.equal(run(full).out, run(full).out);
  assert.equal(run(full, ["--pretty"]).out, run(full, ["--pretty"]).out);
});

test("key order is exact", () => {
  const j = JSON.parse(run(full).out);
  assert.deepEqual(Object.keys(j), [
    "engine",
    "container",
    "complete",
    "valid",
    "overlapsRemoved",
    "packedCount",
    "unpackedCount",
    "percentContainerVolumePacked",
    "percentItemVolumePacked",
    "packedById",
    "unpackedById",
    "placements",
  ]);
  assert.deepEqual(Object.keys(j.engine), ["name", "version", "algorithm"]);
  assert.deepEqual(Object.keys(j.container), ["id", "length", "width", "height"]);
  assert.deepEqual(Object.keys(j.packedById[0]), ["id", "quantity"]);
  assert.deepEqual(Object.keys(j.placements[0]), ["id", "x", "y", "z", "dx", "dy", "dz"]);
});

test("packedById follows request order and omits zero quantities", () => {
  const req = JSON.stringify({
    container,
    items: [
      { id: "Z", dim1: 100, dim2: 100, dim3: 100, quantity: 3 },
      { id: "Q", dim1: 100, dim2: 100, dim3: 100, quantity: 0 },
      { id: "A", dim1: 100, dim2: 100, dim3: 100, quantity: 2 },
    ],
  });
  const j = JSON.parse(run(req).out);
  assert.deepEqual(j.packedById, [
    { id: "Z", quantity: 3 },
    { id: "A", quantity: 2 },
  ]);
});

test("--no-placements omits the placements key", () => {
  const j = JSON.parse(run(full, ["--no-placements"]).out);
  assert.equal("placements" in j, false);
  assert.equal(j.packedCount, 45);
});

test("compact by default, --pretty indents with two spaces, same data", () => {
  const compact = run(full).out;
  const pretty = run(full, ["--pretty"]).out;
  assert.equal(compact.trimEnd().includes("\n"), false);
  assert.ok(pretty.startsWith('{\n  "engine": {\n    "name"'));
  assert.ok(pretty.endsWith("}\n"));
  assert.deepEqual(JSON.parse(pretty), JSON.parse(compact));
});

function bad(input: string, args: string[] = []) {
  const r = run(input, args);
  assert.equal(r.code, 2);
  assert.equal(r.out, "");
  assert.ok(r.err.endsWith("\n") && r.err.indexOf("\n") === r.err.length - 1);
  const e = JSON.parse(r.err);
  assert.deepEqual(Object.keys(e), ["error"]);
  assert.equal(typeof e.error, "string");
  return e.error as string;
}

const withItem = (patch: object) =>
  JSON.stringify({
    container,
    items: [{ id: "a", dim1: 1, dim2: 1, dim3: 1, quantity: 1, ...patch }],
  });

test("bad requests exit 2 with a one-line JSON error", () => {
  assert.match(bad("{not json"), /JSON/i);
  assert.match(bad(""), /JSON/i);
  assert.match(
    bad(JSON.stringify({ container, items: [
      { id: "a", dim1: 1, dim2: 1, dim3: 1, quantity: 1 },
      { id: "a", dim1: 2, dim2: 2, dim3: 2, quantity: 1 },
    ] })),
    /duplicate.*"a"/i,
  );
  assert.match(bad(withItem({ dim2: 0 })), /Item "a": dim2/);
  assert.match(bad(withItem({ quantity: 1.5 })), /Item "a": quantity must be a non-negative integer/);
});

test("--in and --out read and write UTF-8 files", () => {
  const dir = mkdtempSync(join(tmpdir(), "pack3d-"));
  const inp = join(dir, "req.json");
  const outp = join(dir, "res.json");
  writeFileSync(inp, full, "utf8");
  const r = run("", ["--in", inp, "--out", outp]);
  assert.equal(r.code, 0);
  assert.equal(r.out, "");
  assert.equal(r.err, "");
  const viaFile = readFileSync(outp, "utf8");
  assert.equal(viaFile, run(full).out);
  assert.equal(run("", ["--in", inp]).out, viaFile);
});

test("bad arguments exit 2", () => {
  for (const args of [["--bogus"], ["--in"], ["--out"], ["--in", "--pretty"]]) {
    const r = run(full, args);
    assert.equal(r.code, 2, args.join(" "));
    assert.equal(r.out, "");
    assert.equal(typeof JSON.parse(r.err).error, "string");
  }
  const r = run("", ["--in", join(tmpdir(), "no-such-pack3d-file.json")]);
  assert.equal(r.code, 2);
  assert.equal(r.out, "");
});

test("an unexpected exception during packing exits 1 with the error JSON", () => {
  const r = run(full, [], ["--import", "./test/fixtures/throwing-preload.ts"]);
  assert.equal(r.code, 1);
  assert.equal(r.out, "");
  assert.deepEqual(JSON.parse(r.err), { error: "boom" });
});

test("parseRequest: unknown keys ignored, returns Container and Item", () => {
  const { container: c, items } = parseRequest(
    JSON.stringify({
      extra: 1,
      container: { ...container, note: "x" },
      items: [{ id: "A", dim1: 1, dim2: 2, dim3: 3, quantity: 4, tag: 1 }],
    }),
  );
  assert.equal(c.id, "45HQ");
  assert.equal(c.volume, 13500 * 2340 * 2650);
  assert.equal(items[0].volume, 6);
  assert.equal(items[0].quantity, 4);
});

test("parseRequest: reports the first problem in the documented order", () => {
  const msg = (t: string) => {
    try {
      parseRequest(t);
    } catch (e) {
      assert.ok(e instanceof RangeError);
      assert.equal(e.message.includes("\n"), false);
      return e.message;
    }
    assert.fail("should have thrown");
  };
  assert.match(msg("nope"), /JSON/);
  assert.match(msg("[]"), /container/);
  assert.match(msg("{}"), /container/);
  assert.match(msg('{"container":5,"items":[]}'), /container/);
  assert.match(msg('{"container":{"id":"","length":1,"width":1,"height":1},"items":[]}'), /container\.id/);
  assert.match(msg('{"container":{"id":"c","length":"1","width":1,"height":1},"items":[]}'), /Container "c": length/);
  assert.match(msg('{"container":{"id":"c","length":1,"width":0,"height":1},"items":[]}'), /Container "c": width/);
  assert.match(msg('{"container":{"id":"c","length":1,"width":1,"height":1}}'), /items/);
  assert.match(msg('{"container":{"id":"c","length":1,"width":1,"height":1},"items":{}}'), /items/);
  const c = '"container":{"id":"c","length":1,"width":1,"height":1}';
  assert.match(msg(`{${c},"items":[7]}`), /items\[0\]/);
  assert.match(msg(`{${c},"items":[{"id":"","dim1":1,"dim2":1,"dim3":1,"quantity":1}]}`), /items\[0\]\.id/);
  assert.match(msg(`{${c},"items":[{"id":"a","dim2":1,"dim3":1,"quantity":1}]}`), /Item "a": dim1/);
  assert.match(msg(`{${c},"items":[{"id":"a","dim1":1,"dim2":1,"dim3":1}]}`), /Item "a": quantity/);
  /* A field problem in a later item beats an earlier duplicate. */
  assert.match(
    msg(`{${c},"items":[{"id":"a","dim1":1,"dim2":1,"dim3":1,"quantity":1},{"id":"a","dim1":1,"dim2":1,"dim3":1,"quantity":-1}]}`),
    /Item "a": quantity/,
  );
});

test("a RangeError thrown during packing is still exit 1", () => {
  const r = run(full, [], ["--import", "./test/fixtures/throwing-range-preload.ts"]);
  assert.equal(r.code, 1);
  assert.equal(r.out, "");
  assert.ok(r.err.endsWith("\n") && r.err.indexOf("\n") === r.err.length - 1);
  assert.deepEqual(JSON.parse(r.err), { error: "Maximum call stack size exceeded" });
});

test("a leading BOM and CRLF line endings are accepted", () => {
  const plain = run(full);
  assert.equal(plain.code, 0);
  const bom = run("\uFEFF" + full);
  assert.equal(bom.code, 0);
  assert.equal(bom.out, plain.out);
  const crlf = run("\uFEFF" + JSON.stringify(JSON.parse(full), null, 2).replace(/\n/g, "\r\n") + "\r\n");
  assert.equal(crlf.code, 0);
  assert.equal(crlf.out, plain.out);
  const dir = mkdtempSync(join(tmpdir(), "pack3d-"));
  const inp = join(dir, "bom.json");
  writeFileSync(inp, "\uFEFF" + full, "utf8");
  assert.equal(run("", ["--in", inp]).out, plain.out);
});

test("total quantity above MAX_TOTAL_QUANTITY is rejected", () => {
  const msg = bad(withItem({ quantity: 1000001 }));
  assert.equal(msg, "Request: total quantity 1000001 exceeds the limit of 1000000");
  const two = JSON.stringify({
    container,
    items: [
      { id: "a", dim1: 1, dim2: 1, dim3: 1, quantity: 500000 },
      { id: "b", dim1: 1, dim2: 1, dim3: 1, quantity: 500001 },
    ],
  });
  assert.match(bad(two), /total quantity 1000001 exceeds the limit of 1000000/);
});

test("total quantity of exactly MAX_TOTAL_QUANTITY passes parseRequest", () => {
  assert.equal(MAX_TOTAL_QUANTITY, 1_000_000);
  const { items } = parseRequest(
    JSON.stringify({
      container,
      items: [
        { id: "a", dim1: 1, dim2: 1, dim3: 1, quantity: 500000 },
        { id: "b", dim1: 1, dim2: 1, dim3: 1, quantity: 500000 },
      ],
    }),
  );
  assert.equal(items.length, 2);
});
