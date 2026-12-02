import { PackingService } from "../../src/packing-service.ts";

PackingService.packSingle = () => {
  throw new RangeError("Maximum call stack size exceeded");
};
