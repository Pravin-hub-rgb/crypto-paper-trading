import { describe, expect, it } from "vitest";
import { beep } from "./sound";

describe("beep (TR-17, SET-3)", () => {
  it("stays silent instead of throwing where Web Audio is missing", () => {
    // jsdom has no AudioContext — the guarded early return is the whole test
    expect(typeof AudioContext).toBe("undefined");
    expect(() => beep()).not.toThrow();
  });
});
