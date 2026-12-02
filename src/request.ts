import { Container, Item } from "./types.ts";

/**
 * Command-line limit on cartons per request; not enforced by the library.
 * Packing time grows with the square of the carton count (about 1.5 s for
 * 10,000 cartons and 12 s for 40,000).
 */
export const MAX_TOTAL_QUANTITY = 50_000;

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const isId = (v: unknown): v is string => typeof v === "string" && v !== "";

/**
 * Whole numbers only: the algorithm compares sizes for exact equality, so the
 * same geometry written as decimals can pack a different number of cartons.
 */
const isDim = (v: unknown): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v > 0;

/**
 * Parse and validate a packing request. Pure: text in, domain objects out.
 * Throws RangeError with a one-line message for the first problem found,
 * checking in this order: JSON syntax, container (id, each size, volume),
 * items array, each item in list order (id, each size, volume, quantity),
 * total quantity (above MAX_TOTAL_QUANTITY), duplicate item ids.
 * Sizes must be positive safe integers whose product is also a safe integer.
 * Unknown keys are ignored.
 */
export function parseRequest(text: string): {
  container: Container;
  items: Item[];
} {
  let root: unknown;
  try {
    root = JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text);
  } catch (e) {
    const why = e instanceof Error ? e.message : String(e);
    throw new RangeError(`Request is not valid JSON: ${why.split("\n")[0]}`);
  }

  if (!isObject(root) || !isObject(root.container)) {
    throw new RangeError("Request must have a container object");
  }
  const c = root.container;
  if (!isId(c.id)) {
    throw new RangeError("container.id must be a non-empty string");
  }
  for (const f of ["length", "width", "height"] as const) {
    if (!isDim(c[f])) {
      throw new RangeError(
        `Container "${c.id}": ${f} must be a positive whole number`,
      );
    }
  }
  const length = c.length as number;
  const width = c.width as number;
  const height = c.height as number;
  if (!Number.isSafeInteger(length * width * height)) {
    throw new RangeError(`Container "${c.id}": dimensions are too large`);
  }
  const container = new Container(c.id, length, width, height);

  if (!Array.isArray(root.items)) {
    throw new RangeError("Request must have an items array");
  }
  const items: Item[] = [];
  root.items.forEach((raw: unknown, i: number) => {
    if (!isObject(raw)) {
      throw new RangeError(`items[${i}] must be an object`);
    }
    if (!isId(raw.id)) {
      throw new RangeError(`items[${i}].id must be a non-empty string`);
    }
    for (const f of ["dim1", "dim2", "dim3"] as const) {
      if (!isDim(raw[f])) {
        throw new RangeError(
          `Item "${raw.id}": ${f} must be a positive whole number`,
        );
      }
    }
    const dim1 = raw.dim1 as number;
    const dim2 = raw.dim2 as number;
    const dim3 = raw.dim3 as number;
    if (!Number.isSafeInteger(dim1 * dim2 * dim3)) {
      throw new RangeError(`Item "${raw.id}": dimensions are too large`);
    }
    const q = raw.quantity;
    if (typeof q !== "number" || !Number.isInteger(q) || q < 0) {
      throw new RangeError(
        `Item "${raw.id}": quantity must be a non-negative integer`,
      );
    }
    items.push(new Item(raw.id, dim1, dim2, dim3, q));
  });

  let total = 0;
  for (const it of items) total += it.quantity;
  if (total > MAX_TOTAL_QUANTITY) {
    throw new RangeError(
      `Request: total quantity ${total} exceeds the limit of ${MAX_TOTAL_QUANTITY}`,
    );
  }

  const seen = new Set<string>();
  for (const it of items) {
    if (seen.has(it.id)) {
      throw new RangeError(`Duplicate item id "${it.id}"`);
    }
    seen.add(it.id);
  }

  return { container, items };
}
