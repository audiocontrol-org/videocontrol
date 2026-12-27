import { describe, expect, it } from "vitest";
import {
  combineMotions,
  getEntryMotion,
  getExitMotion,
  getTypedText,
} from "@/transitions";

describe("an entry of 10 frames from frame 20", () => {
  it.each([
    ["fade", 25, { opacity: 0.5, x: 0, y: 0 }],
    ["cut", 20, { opacity: 1, x: 0, y: 0 }],
    ["slide-up", 20, { opacity: 1, x: -0, y: 100 }],
    ["slide-up", 25, { opacity: 1, x: -0, y: 12.5 }],
    ["slide-down", 20, { opacity: 1, x: -0, y: -100 }],
    ["slide-left", 20, { opacity: 1, x: 100, y: -0 }],
    ["slide-right", 20, { opacity: 1, x: -100, y: -0 }],
  ] as const)("%s on frame %i", (type, frame, motion) => {
    expect(getEntryMotion(type, frame, 20, 10)).toEqual(motion);
  });

  it.each(["cut", "fade", "slide-left", "typewriter"] as const)(
    "%s is invisible before it, and at rest after it",
    (type) => {
      expect(getEntryMotion(type, 19, 20, 10).opacity).toBe(0);
      const { opacity, x, y } = getEntryMotion(type, 30, 20, 10);
      expect([opacity, Math.abs(x), Math.abs(y)]).toEqual([1, 0, 0]);
    }
  );
});

it.each([
  ["fade", { opacity: 0.5, x: 0, y: 0 }],
  ["slide-up", { opacity: 1, x: 0, y: -12.5 }],
  ["slide-down", { opacity: 1, x: 0, y: 12.5 }],
  ["slide-left", { opacity: 1, x: -12.5, y: 0 }],
  ["slide-right", { opacity: 1, x: 12.5, y: 0 }],
] as const)("%s is halfway out 5 frames before its end", (type, motion) => {
  expect(getExitMotion(type, 25, 30, 10)).toEqual(motion);
});

it.each(["cut", "fade", "slide-up"] as const)(
  "%s is invisible from its end on",
  (type) => {
    expect(getExitMotion(type, 30, 30, 10).opacity).toBe(0);
  }
);

it("entering and leaving at once adds the distances and multiplies the opacity", () => {
  expect(
    combineMotions({ opacity: 0.5, x: 10, y: -4 }, { opacity: 0.4, x: 5, y: 1 })
  ).toEqual({ opacity: 0.2, x: 15, y: -3 });
});

it("a transition without a length happens at once", () => {
  expect(getEntryMotion("fade", 20, 20, 0).opacity).toBe(1);
  expect(getExitMotion("fade", 29, 30, 0).opacity).toBe(1);
});

it("types 20 characters a second, and only for the typewriter", () => {
  const at = (frame: number, transitionIn: "typewriter" | "fade") =>
    getTypedText({ text: "abcdefghij", transitionIn, frame, startFrame: 20, fps: 30 });
  expect(at(10, "typewriter")).toBe("");
  expect(at(26, "typewriter")).toBe("abcd");
  expect(at(90, "typewriter")).toBe("abcdefghij");
  expect(at(20, "fade")).toBe("abcdefghij");
});
