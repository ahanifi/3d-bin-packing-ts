import { PackingService } from "../../src/packing-service.ts";

PackingService.packSingle = () => {
  throw new Error("boom");
};
