import { fakeRun } from "./fake-engine.ts";

/* Two cartons at the same place: the overlap guard in packSingle removes one. */
fakeRun([0, 0]);
