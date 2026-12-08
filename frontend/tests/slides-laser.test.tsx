import { describe, expect, it } from "vitest";
import {
  LASER_TRAIL_MS,
  containedRect,
  fromSlidePoint,
  isSlidePoint,
  pruneTrail,
  toSlidePoint,
  trailAlpha,
} from "../src/pages/editor/slides/laser";

const slide = { left: 100, top: 50, width: 800, height: 450 };

describe("laser coordinates", () => {
  it("maps client positions to slide fractions and back", () => {
    expect(toSlidePoint(500, 275, slide)).toEqual({ x: 0.5, y: 0.5 });
    expect(toSlidePoint(100, 50, slide)).toEqual({ x: 0, y: 0 });
    expect(toSlidePoint(900, 500, slide)).toEqual({ x: 1, y: 1 });
    expect(fromSlidePoint({ x: 0.25, y: 0.5 }, slide)).toEqual({
      x: 300,
      y: 275,
    });
  });

  it("returns null outside the slide or for an empty rect", () => {
    expect(toSlidePoint(99, 275, slide)).toBeNull();
    expect(toSlidePoint(500, 501, slide)).toBeNull();
    expect(
      toSlidePoint(0, 0, { left: 0, top: 0, width: 0, height: 10 }),
    ).toBeNull();
  });

  it("lands on the same spot in a preview and on the projector", () => {
    // Same slide shown 400 px wide in the presenter view, 1920 px on the projector.
    const preview = { left: 10, top: 10, width: 400, height: 225 };
    const projector = { left: 0, top: 0, width: 1920, height: 1080 };
    const point = toSlidePoint(10 + 100, 10 + 150, preview)!;
    expect(fromSlidePoint(point, projector)).toEqual({ x: 480, y: 720 });
  });

  it("finds the drawn part of an object-fit: contain image", () => {
    // 16:9 box showing a square image: centred, full height.
    expect(
      containedRect(
        { left: 0, top: 0, width: 1600, height: 900 },
        { width: 500, height: 500 },
      ),
    ).toEqual({ left: 350, top: 0, width: 900, height: 900 });
    // No natural size yet: whole box.
    expect(
      containedRect(
        { left: 5, top: 5, width: 10, height: 10 },
        { width: 0, height: 0 },
      ),
    ).toEqual({ left: 5, top: 5, width: 10, height: 10 });
  });

  it("validates slide fractions", () => {
    expect(isSlidePoint({ x: 0, y: 1 })).toBe(true);
    expect(isSlidePoint({ x: 1.01, y: 0.5 })).toBe(false);
    expect(isSlidePoint({ x: Number.NaN, y: 0.5 })).toBe(false);
    expect(isSlidePoint({ x: "0.5", y: 0.5 })).toBe(false);
    expect(isSlidePoint(null)).toBe(false);
  });
});

describe("laser trail", () => {
  it("keeps only recent points, in order", () => {
    const now = 10_000;
    const points = [
      { x: 0.1, y: 0.1, t: now - LASER_TRAIL_MS - 10 },
      { x: 0.2, y: 0.2, t: now - LASER_TRAIL_MS + 10 },
      { x: 0.3, y: 0.3, t: now },
    ];
    expect(pruneTrail(points, now).map((p) => p.x)).toEqual([0.2, 0.3]);
    expect(pruneTrail(points, now + 10_000)).toEqual([]);
  });

  it("fades with age", () => {
    expect(trailAlpha(0)).toBe(1);
    expect(trailAlpha(LASER_TRAIL_MS / 2)).toBeCloseTo(0.5);
    expect(trailAlpha(LASER_TRAIL_MS * 2)).toBe(0);
  });
});
