import { createHash } from "node:crypto";
import {
  AlgorithmPackingResult,
  Container,
  EB_AFIT,
  Item,
  PackingService,
} from "../src/index.ts";

export function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function ri(r: () => number, a: number, b: number): number {
  return a + Math.floor(r() * (b - a + 1));
}

export type Case = {
  box: [number, number, number];
  items: [string, number, number, number, number][];
};

function makeCase(
  r: () => number,
  boxLo: number,
  boxHi: number,
  dimLo: number,
  dimHi: number,
  div: number,
): Case {
  const box: [number, number, number] = [
    ri(r, boxLo, boxHi) / div,
    ri(r, boxLo, boxHi) / div,
    ri(r, boxLo, boxHi) / div,
  ];
  const types = ri(r, 1, 7);
  const items: Case["items"] = [];
  for (let t = 1; t <= types; t++) {
    items.push([
      "t" + t,
      ri(r, dimLo, dimHi) / div,
      ri(r, dimLo, dimHi) / div,
      ri(r, dimLo, dimHi) / div,
      ri(r, 1, 45),
    ]);
  }
  return { box, items };
}

export function goldenCases(): Case[] {
  const cases: Case[] = [];
  const r1 = rng(20261201);
  for (let i = 0; i < 400; i++) cases.push(makeCase(r1, 60, 320, 5, 130, 1));
  const r2 = rng(20261202);
  for (let i = 0; i < 100; i++) cases.push(makeCase(r2, 240, 1280, 20, 520, 4));
  return cases;
}

export function runCase(c: Case): AlgorithmPackingResult {
  const res = PackingService.packSingle(
    new Container("c", c.box[0], c.box[1], c.box[2]),
    c.items.map((i) => new Item(...i)),
  );
  return res.algorithmPackingResults[0];
}

/** The algorithm's own output, before the overlap guard in packSingle. */
export function runAlgorithm(c: Case): AlgorithmPackingResult {
  return new EB_AFIT().run(
    new Container("c", c.box[0], c.box[1], c.box[2]),
    c.items.map((i) => new Item(...i)),
  );
}

export function signature(res: AlgorithmPackingResult): string {
  return JSON.stringify(
    res.packedItems.map((i) => [
      i.id, i.coordX, i.coordY, i.coordZ, i.packDimX, i.packDimY, i.packDimZ,
    ]),
  );
}

export function sha(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}
