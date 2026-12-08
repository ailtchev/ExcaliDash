import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import {
  LASER_IDLE_MS,
  fromSlidePoint,
  pruneTrail,
  trailAlpha,
  type Rect,
  type SlidePoint,
  type TrailPoint,
} from "./laser";

export type LaserLayerHandle = {
  /** New pointer position, as a fraction of the slide. */
  move: (point: SlidePoint) => void;
  /** The pointer left the slide: hide the dot, let the trail fade. */
  leave: () => void;
  /** Laser switched off: remove everything at once. */
  clear: () => void;
};

const LASER_RGB = "255, 38, 38";

/**
 * Red laser dot with a short fading trail, drawn on a canvas covering the
 * slideshow. Positions are slide fractions mapped through `getSlideRect`
 * (the slide's on-screen rectangle), so points from the presenter view land
 * on the same spot. Animates only while something is visible.
 */
export const LaserLayer = forwardRef<
  LaserLayerHandle,
  { getSlideRect: () => Rect | null }
>(({ getSlideRect }, ref) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const trailRef = useRef<TrailPoint[]>([]);
  const headRef = useRef<{ point: SlidePoint; t: number } | null>(null);
  const frameRef = useRef(0);
  const getRectRef = useRef(getSlideRect);

  useEffect(() => {
    getRectRef.current = getSlideRect;
  });

  useEffect(
    () => () => {
      cancelAnimationFrame(frameRef.current);
    },
    [],
  );

  useImperativeHandle(ref, () => {
    const draw = () => {
      frameRef.current = 0;
      const canvas = canvasRef.current;
      const context = canvas?.getContext("2d");
      if (!canvas || !context) return;
      const ratio = window.devicePixelRatio || 1;
      const width = Math.round(canvas.clientWidth * ratio);
      const height = Math.round(canvas.clientHeight * ratio);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);

      const now = performance.now();
      trailRef.current = pruneTrail(trailRef.current, now);
      if (headRef.current && now - headRef.current.t > LASER_IDLE_MS) {
        headRef.current = null;
      }
      const rect = getRectRef.current();
      const trail = trailRef.current;
      const head = headRef.current;
      if (!rect || (!head && trail.length === 0)) return;

      // Canvas origin = viewport origin (the canvas covers the viewport).
      const canvasRect = canvas.getBoundingClientRect();
      const toCanvas = (point: SlidePoint) => {
        const position = fromSlidePoint(point, rect);
        return {
          x: position.x - canvasRect.left,
          y: position.y - canvasRect.top,
        };
      };

      context.lineCap = "round";
      context.lineJoin = "round";
      for (let i = 1; i < trail.length; i += 1) {
        const alpha = trailAlpha(now - trail[i].t);
        const from = toCanvas(trail[i - 1]);
        const to = toCanvas(trail[i]);
        context.strokeStyle = `rgba(${LASER_RGB}, ${0.55 * alpha})`;
        context.lineWidth = 2 + 5 * alpha;
        context.beginPath();
        context.moveTo(from.x, from.y);
        context.lineTo(to.x, to.y);
        context.stroke();
      }

      if (head) {
        const { x, y } = toCanvas(head.point);
        const glow = context.createRadialGradient(x, y, 0, x, y, 18);
        glow.addColorStop(0, `rgba(${LASER_RGB}, 0.55)`);
        glow.addColorStop(1, `rgba(${LASER_RGB}, 0)`);
        context.fillStyle = glow;
        context.beginPath();
        context.arc(x, y, 18, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = `rgb(${LASER_RGB})`;
        context.beginPath();
        context.arc(x, y, 6, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = "rgba(255, 255, 255, 0.85)";
        context.beginPath();
        context.arc(x, y, 2, 0, Math.PI * 2);
        context.fill();
      }
      schedule();
    };
    const schedule = () => {
      if (!frameRef.current) frameRef.current = requestAnimationFrame(draw);
    };
    return {
      move: (point) => {
        const t = performance.now();
        trailRef.current.push({ ...point, t });
        headRef.current = { point, t };
        schedule();
      },
      leave: () => {
        headRef.current = null;
        schedule();
      },
      clear: () => {
        trailRef.current = [];
        headRef.current = null;
        schedule();
      },
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="excalidash-presenter-laser"
      aria-hidden="true"
    />
  );
});
LaserLayer.displayName = "LaserLayer";
