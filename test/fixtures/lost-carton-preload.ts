import { fakeRun } from "./fake-engine.ts";

/* Two cartons packed, none unpacked: a request for three loses one. */
fakeRun([0, 10]);
