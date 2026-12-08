/**
 * Laser pointer geometry and trail. Pure, unit-tested.
 *
 * Positions travel as fractions of the slide (0..1 on both axes), so a point
 * taken on the presenter-view preview lands on the same spot of the slide
 * shown to the audience, whatever the size of either window.
 */

export type SlidePoint = { x: number; y: number };
export type Rect = { left: number; top: number; width: number; height: number };
export type TrailPoint = SlidePoint & { t: number };

/** How long a trail point stays visible, in ms. */
export const LASER_TRAIL_MS = 450;
/** The dot disappears when no position arrived for this long, in ms. */
export const LASER_IDLE_MS = 2500;

/** Slide fraction for a client position, or null when outside the slide. */
export const toSlidePoint = (
  clientX: number,
  clientY: number,
  rect: Rect,
): SlidePoint | null => {
  if (!(rect.width > 0 && rect.height > 0)) return null;
  const x = (clientX - rect.left) / rect.width;
  const y = (clientY - rect.top) / rect.height;
  return x >= 0 && x <= 1 && y >= 0 && y <= 1 ? { x, y } : null;
};

/** Client position for a slide fraction. */
export const fromSlidePoint = (point: SlidePoint, rect: Rect) => ({
  x: rect.left + point.x * rect.width,
  y: rect.top + point.y * rect.height,
});

/**
 * Where an image with `object-fit: contain` is actually drawn inside its box
 * (letterboxing removed), in the box's coordinate space.
 */
export const containedRect = (
  box: Rect,
  natural: { width: number; height: number },
): Rect => {
  if (!(natural.width > 0 && natural.height > 0)) return box;
  const scale = Math.min(
    box.width / natural.width,
    box.height / natural.height,
  );
  const width = natural.width * scale;
  const height = natural.height * scale;
  return {
    left: box.left + (box.width - width) / 2,
    top: box.top + (box.height - height) / 2,
    width,
    height,
  };
};

/** Drops trail points older than `ttl` (points are in time order). */
export const pruneTrail = (
  points: readonly TrailPoint[],
  now: number,
  ttl = LASER_TRAIL_MS,
): TrailPoint[] => {
  const first = points.findIndex((point) => now - point.t <= ttl);
  return first < 0 ? [] : points.slice(first);
};

/** Opacity of a trail point by age: 1 when new, 0 at `ttl`. */
export const trailAlpha = (age: number, ttl = LASER_TRAIL_MS) =>
  Math.max(0, Math.min(1, 1 - age / ttl));

/** Valid slide fraction (finite, within 0..1). */
export const isSlidePoint = (value: unknown): value is SlidePoint => {
  const point = value as SlidePoint | null | undefined;
  return (
    !!point &&
    typeof point.x === "number" &&
    typeof point.y === "number" &&
    Number.isFinite(point.x) &&
    Number.isFinite(point.y) &&
    point.x >= 0 &&
    point.x <= 1 &&
    point.y >= 0 &&
    point.y <= 1
  );
};
