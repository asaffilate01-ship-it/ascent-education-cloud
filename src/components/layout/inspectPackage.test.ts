import { it, expect } from "vitest";
import { inspect } from "./inspectPackage";
it("rejects missing manifests before trying to load launch content", async () => {
  const zip = new Uint8Array(22);
  new DataView(zip.buffer).setUint32(0, 0x06054b50, true);
  const file = {
    size: zip.length,
    arrayBuffer: async () => zip.buffer,
  } as File;
  await expect(inspect(file, "School")).rejects.toThrow();
});
it("rejects oversize packages before reading bytes", async () => {
  let read = false;
  const file = {
    size: 33 * 1024 * 1024,
    arrayBuffer: async () => {
      read = true;
      return new ArrayBuffer(0);
    },
  } as File;
  await expect(inspect(file, "School")).rejects.toThrow();
  expect(read).toBe(false);
});
