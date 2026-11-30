import { describe, expect, it } from "vitest";
import { code128Modules, code128Values } from "../lib/cards/code128";
import { cardDate } from "../lib/cards/member-card";

describe("code 128", () => {
  it("encodes an even digit string in set C", () => {
    const values = code128Values("1161347911687003");
    expect(values[0]).toBe(105);
    expect(values.slice(1, 9)).toEqual([11, 61, 34, 79, 11, 68, 70, 3]);
    expect(values.at(-1)).toBe(106);
    const sum = values[0]! + values.slice(1, -2).reduce((s, v, i) => s + (i + 1) * v, 0);
    expect(values.at(-2)).toBe(sum % 103);
  });

  it("starts odd lengths in set B then switches to C", () => {
    const values = code128Values("12345");
    expect(values[0]).toBe(104);
    expect(values[1]).toBe("1".charCodeAt(0) - 32);
    expect(values[2]).toBe(99);
    expect(values[3]).toBe(23);
    expect(values[4]).toBe(45);
  });

  it("keeps quiet zones and a stop pattern", () => {
    const bits = code128Modules("00", 4);
    expect(bits.startsWith("0000")).toBe(true);
    expect(bits.endsWith("0000")).toBe(true);
    expect(bits.includes("1100011101011")).toBe(true);
  });
});

describe("card date", () => {
  it("pads the jalali month and day", () => {
    const text = cardDate("2026-09-23");
    expect(text).toMatch(/^[۰-۹]{4}\/[۰-۹]{2}\/[۰-۹]{2}$/);
  });
});
