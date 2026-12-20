import { expect, it } from "vitest";
import { capacity } from "./FibrePlanner";
it("does not assume download equals upload or imply either link can handle everything", () => {
  expect(capacity(["", "", "4", "5", "10"])?.shared).toBe("Not measured");
  expect(capacity(["40", "60", "14", "5", "10"])).toEqual({
    required: 100,
    shared: "Meets estimate",
    storm: "Below estimate",
    ptcl: "Below estimate",
  });
  expect(capacity(["37.5", "0", "4", "5", "10"])?.storm).toBe("Meets estimate");
  expect(capacity(["-1", "70", "4", "5", "10"])?.shared).toBe("Not measured");
  expect(capacity(["40", "60", "1.5", "5", "10"])).toBeNull();
});
