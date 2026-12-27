import { describe, expect, it } from "vitest";
import { parseRange } from "@/utils/range";
import { parseTimecode } from "@/utils/timing";

const FPS = 30;

describe("parseTimecode", () => {
  it.each([
    "1.0junk",
    "0:05x",
    "0x10",
    "1e2",
    "-3",
    "1:2:3",
    "1:75",
    "0:60",
    "",
    "Infinity",
    2.5,
    -3,
    Infinity,
    NaN,
  ])("rejects malformed values: %j", (value) => {
    expect(() => parseTimecode(value, FPS)).toThrow("Invalid timecode");
  });

  it("explains how to write fractional seconds", () => {
    expect(() => parseTimecode(2.5, FPS)).toThrow('"2.5"');
  });

  it.each([-3, -2.5, "-3", "-2.5"])("reports %j as negative", (value) => {
    expect(() => parseTimecode(value, FPS)).toThrow("cannot be negative");
  });

  it.each([
    ["0:50", 1500],
    ["1:30.500", 2715],
    ["45.250", 1358],
    ["120", 120],
    [120, 120],
    [0, 0],
  ])("accepts %j", (value, frames) => {
    expect(parseTimecode(value, FPS)).toBe(frames);
  });
});

describe("parseRange", () => {
  const range = (text: string) => parseRange(text, FPS, 1500);

  it.each([
    ["45-49", 45, 49],
    ["45-45", 45, 45],
    ["0-1499", 0, 1499],
    ["0:40-0:50", 1200, 1499],
    ["45.5-46.5", 1365, 1394],
    ["45-0:02", 45, 59],
    ["0:01-45", 30, 45],
  ])("%s gives %i to %i", (text, startFrame, endFrame) => {
    expect(range(text)).toEqual({ startFrame, endFrame });
  });

  it.each([
    "0-1500",
    "0:40-0:51",
    "1500-1500",
    "10-5",
    "0:05-0:05",
    "5-",
    "-5",
    "5",
    "1-2-3",
    "",
    "abc",
    "1.0junk-2.0",
    "0:01-0:75",
  ])("rejects %j", (text) => {
    expect(() => range(text)).toThrow(`Invalid range "${text}"`);
  });
});
