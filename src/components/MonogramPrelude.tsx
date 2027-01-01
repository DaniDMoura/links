import { type FC, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { CHOREOGRAPHY_TIMING } from "../lib/choreography";
import {
  BOWL_FILL_PATH,
  BOWL_FILL_WIDTH,
  INSTRUMENT_D_METRICS,
  INSTRUMENT_D_OUTLINE_PATH,
  INSTRUMENT_D_VIEWBOX,
  MONOGRAM_CONSTRUCTION_ANCHORS,
  MONOGRAM_VIEWBOX_HEIGHT,
  MONOGRAM_VIEWBOX_WIDTH,
  STEM_FILL_PATH,
  STEM_FILL_WIDTH,
} from "../lib/monogramGlyph";
import { useChoreography } from "../hooks/useChoreography";

const MONOGRAM_ASPECT = MONOGRAM_VIEWBOX_WIDTH / MONOGRAM_VIEWBOX_HEIGHT;

const STEM_STROKE_START = CHOREOGRAPHY_TIMING.PRELUDE_FILL.start; // 0.30
const STEM_STROKE_END = 0.72;
const BOWL_STROKE_START = 0.42;
const BOWL_STROKE_END = CHOREOGRAPHY_TIMING.PRELUDE_FILL.end; // 0.95
const CROSSHAIR_FADE_START = CHOREOGRAPHY_TIMING.PRELUDE_HOLD.start; // 0.95
const CROSSHAIR_FADE_END = 1.38;
const HANDOFF_START = CHOREOGRAPHY_TIMING.MONOGRAM_HANDOFF.start; // 1.45
const HANDOFF_END = CHOREOGRAPHY_TIMING.MONOGRAM_HANDOFF.end; // 2.00
const HANDOFF_CROSSFADE_START = 1.9;
const OUTLINE_FADEOUT_END = 1.85;

const CROSSHAIR_HALF_ARM = 20;

interface BoxRect {
  centerX: number;
  centerY: number;
  width: number;
  height: number;
}

interface LineSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeOutQuart(t: number): number {
  const clamped = clamp01(t);
  return 1 - Math.pow(1 - clamped, 4);
}

function easeInOutCubic(t: number): number {
  const clamped = clamp01(t);
  return clamped < 0.5
    ? 4 * clamped * clamped * clamped
    : 1 - Math.pow(-2 * clamped + 2, 3) / 2;
}

function computePreludeBox(viewportWidth: number, viewportHeight: number): BoxRect {
  const maxHeightFromWidth = viewportWidth * 0.72 / MONOGRAM_ASPECT;
  const height = Math.max(
    140,
    Math.min(viewportHeight * 0.36, 320, maxHeightFromWidth),
  );
  const width = height * MONOGRAM_ASPECT;
  return {
    centerX: viewportWidth / 2,
    centerY: viewportHeight / 2,
    width,
    height,
  };
}

function extendRayToViewport(
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  viewportWidth: number,
  viewportHeight: number,
): { x: number; y: number } {
  const len = Math.hypot(dx, dy);
  if (len === 0) return { x: ox, y: oy };
  const reach = Math.hypot(viewportWidth, viewportHeight) * 1.1;
  return {
    x: ox + (dx / len) * reach,
    y: oy + (dy / len) * reach,
  };
}

function buildConstructionLines(
  box: BoxRect,
  viewportWidth: number,
  viewportHeight: number,
): LineSegment[] {
  const left = box.centerX - box.width / 2;
  const top = box.centerY - box.height / 2;
  const toX = (gx: number) => left + (gx / MONOGRAM_VIEWBOX_WIDTH) * box.width;
  const toY = (gy: number) => top + (gy / MONOGRAM_VIEWBOX_HEIGHT) * box.height;

  const optX = toX(INSTRUMENT_D_METRICS.opticalCenter.x);
  const optY = toY(INSTRUMENT_D_METRICS.opticalCenter.y);
  const lines: LineSegment[] = [];

  for (const gy of MONOGRAM_CONSTRUCTION_ANCHORS.horizontals) {
    const sy = toY(gy);
    lines.push({ x1: optX, y1: sy, x2: 0, y2: sy });
    lines.push({ x1: optX, y1: sy, x2: viewportWidth, y2: sy });
  }

  for (const gx of MONOGRAM_CONSTRUCTION_ANCHORS.verticals) {
    const sx = toX(gx);
    lines.push({ x1: sx, y1: optY, x2: sx, y2: 0 });
    lines.push({ x1: sx, y1: optY, x2: sx, y2: viewportHeight });
  }

  for (const diag of MONOGRAM_CONSTRUCTION_ANCHORS.diagonals) {
    const ax = toX(diag.x1);
    const ay = toY(diag.y1);
    const bx = toX(diag.x2);
    const by = toY(diag.y2);
    const mx = (ax + bx) / 2;
    const my = (ay + by) / 2;
    const endA = extendRayToViewport(mx, my, ax - bx, ay - by, viewportWidth, viewportHeight);
    const endB = extendRayToViewport(mx, my, bx - ax, by - ay, viewportWidth, viewportHeight);
    lines.push({ x1: mx, y1: my, x2: endA.x, y2: endA.y });
    lines.push({ x1: mx, y1: my, x2: endB.x, y2: endB.y });
  }

  return lines;
}

export const MonogramPrelude: FC = () => {
  const { status, reducedMotion, startedAt, metrics } = useChoreography();
  const [isDone, setIsDone] = useState(false);

  const clipId = useId();
  const gradId = useId();

  const metricsRef = useRef(metrics);
  metricsRef.current = metrics;

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const outlineRef = useRef<SVGPathElement | null>(null);
  const stemRef = useRef<SVGPathElement | null>(null);
  const bowlRef = useRef<SVGPathElement | null>(null);
  const fillGroupRef = useRef<SVGGElement | null>(null);
  const stemCrosshairRef = useRef<SVGGElement | null>(null);
  const bowlCrosshairRef = useRef<SVGGElement | null>(null);
  const linesGroupRef = useRef<SVGGElement | null>(null);
  const lineRefs = useRef<(SVGLineElement | null)[]>([]);

  const isActive =
    !reducedMotion &&
    !isDone &&
    status === "running" &&
    startedAt !== null;

  const initialPreludeBox = computePreludeBox(
    metrics.viewportWidth || 1280,
    metrics.viewportHeight || 800,
  );
  const initialLines = buildConstructionLines(
    initialPreludeBox,
    metrics.viewportWidth || 1280,
    metrics.viewportHeight || 800,
  );

  // Update construction line endpoints whenever viewport dimensions change.
  useLayoutEffect(() => {
    if (!isActive) return;
    const vpW = metrics.viewportWidth || 1;
    const vpH = metrics.viewportHeight || 1;
    const box = computePreludeBox(vpW, vpH);
    const segments = buildConstructionLines(box, vpW, vpH);
    for (let i = 0; i < segments.length; i += 1) {
      const el = lineRefs.current[i];
      if (!el) continue;
      const seg = segments[i];
      el.setAttribute("x1", String(seg.x1));
      el.setAttribute("y1", String(seg.y1));
      el.setAttribute("x2", String(seg.x2));
      el.setAttribute("y2", String(seg.y2));
    }
  }, [isActive, metrics.viewportWidth, metrics.viewportHeight]);

  useEffect(() => {
    if (!isActive || startedAt === null) return;

    const outlineLen = outlineRef.current?.getTotalLength() ?? 0;
    const stemLen = stemRef.current?.getTotalLength() ?? 0;
    const bowlLen = bowlRef.current?.getTotalLength() ?? 0;

    if (outlineRef.current && outlineLen > 0) {
      outlineRef.current.style.strokeDasharray = `${outlineLen}`;
      outlineRef.current.style.strokeDashoffset = `${outlineLen}`;
    }
    if (stemRef.current && stemLen > 0) {
      stemRef.current.style.strokeDasharray = `${stemLen}`;
      stemRef.current.style.strokeDashoffset = `${stemLen}`;
    }
    if (bowlRef.current && bowlLen > 0) {
      bowlRef.current.style.strokeDasharray = `${bowlLen}`;
      bowlRef.current.style.strokeDashoffset = `${bowlLen}`;
    }

    let rafId = 0;

    const tick = () => {
      const elapsed = Math.max(0, (performance.now() - startedAt) / 1000);
      const currentMetrics = metricsRef.current;
      const vpW = currentMetrics.viewportWidth || window.innerWidth || 1280;
      const vpH = currentMetrics.viewportHeight || window.innerHeight || 800;

      // 1. Box positioning: centered prelude -> live target [data-choreography-target="monogram-d"]
      const preludeBox = computePreludeBox(vpW, vpH);
      const liveTargetEl = document.querySelector<HTMLElement>(
        '[data-choreography-target="monogram-d"]',
      );
      const liveTargetRect = liveTargetEl?.getBoundingClientRect();
      const targetRect =
        liveTargetRect && liveTargetRect.height > 0
          ? {
              centerX: liveTargetRect.left + liveTargetRect.width / 2,
              centerY: liveTargetRect.top + liveTargetRect.height / 2,
              height: liveTargetRect.height,
            }
          : currentMetrics.targets["monogram-d"];
      const handoffProgress = easeOutQuart(
        (elapsed - HANDOFF_START) / (HANDOFF_END - HANDOFF_START),
      );

      let curCenterX = preludeBox.centerX;
      let curCenterY = preludeBox.centerY;
      let curHeight = preludeBox.height;

      if (targetRect && targetRect.height > 0 && handoffProgress > 0) {
        curCenterX = lerp(preludeBox.centerX, targetRect.centerX, handoffProgress);
        curCenterY = lerp(preludeBox.centerY, targetRect.centerY, handoffProgress);
        curHeight = lerp(preludeBox.height, targetRect.height, handoffProgress);
      }
      const curWidth = curHeight * MONOGRAM_ASPECT;

      if (wrapperRef.current) {
        wrapperRef.current.style.width = `${curWidth}px`;
        wrapperRef.current.style.height = `${curHeight}px`;
        wrapperRef.current.style.transform = `translate3d(${curCenterX - curWidth / 2}px, ${curCenterY - curHeight / 2}px, 0)`;

        const crossfadeT = clamp01(
          (elapsed - HANDOFF_CROSSFADE_START) / (HANDOFF_END - HANDOFF_CROSSFADE_START),
        );
        wrapperRef.current.style.opacity = `${1 - crossfadeT}`;
      }

      // 2. Phase 1a (0.00-0.50s): radiating monochrome white hairline construction lines
      const linesDrawT = easeOutQuart(
        (elapsed - CHOREOGRAPHY_TIMING.PRELUDE_OUTLINE.start) /
          (CHOREOGRAPHY_TIMING.PRELUDE_OUTLINE.end -
            CHOREOGRAPHY_TIMING.PRELUDE_OUTLINE.start),
      );
      const linesFadeT = clamp01(
        (elapsed - HANDOFF_START) / (HANDOFF_END - HANDOFF_START),
      );
      if (linesGroupRef.current) {
        linesGroupRef.current.style.opacity = `${1 - linesFadeT}`;
      }
      for (let i = 0; i < lineRefs.current.length; i += 1) {
        const lineEl = lineRefs.current[i];
        if (!lineEl) continue;
        const len = lineEl.getTotalLength();
        if (len > 0) {
          lineEl.style.strokeDasharray = `${len}`;
          lineEl.style.strokeDashoffset = `${len * (1 - linesDrawT)}`;
        }
      }

      // 3. Phase 1a (0.00-0.50s): hollow D outline draw + fade during handoff
      if (outlineRef.current && outlineLen > 0) {
        outlineRef.current.style.strokeDashoffset = `${outlineLen * (1 - linesDrawT)}`;
        const outlineFadeT = clamp01(
          (elapsed - HANDOFF_START) / (OUTLINE_FADEOUT_END - HANDOFF_START),
        );
        outlineRef.current.style.opacity = `${0.9 * (1 - outlineFadeT)}`;
      }

      // 4. Phase 1b (0.30-0.95s): dual interior fill strokes + live tip crosshairs
      const stemT = easeInOutCubic(
        (elapsed - STEM_STROKE_START) / (STEM_STROKE_END - STEM_STROKE_START),
      );
      const bowlT = easeInOutCubic(
        (elapsed - BOWL_STROKE_START) / (BOWL_STROKE_END - BOWL_STROKE_START),
      );

      if (stemRef.current && stemLen > 0) {
        stemRef.current.style.strokeDashoffset = `${stemLen * (1 - stemT)}`;
        stemRef.current.style.opacity = stemT > 0.002 ? "1" : "0";
      }
      if (bowlRef.current && bowlLen > 0) {
        bowlRef.current.style.strokeDashoffset = `${bowlLen * (1 - bowlT)}`;
        bowlRef.current.style.opacity = bowlT > 0.002 ? "1" : "0";
      }

      // Swap fill paint subtly to gradient during handoff for seamless gradient-text parity
      if (fillGroupRef.current && stemRef.current && bowlRef.current) {
        const useGradient = elapsed >= HANDOFF_START;
        const paint = useGradient ? `url(#${gradId})` : "#ffffff";
        stemRef.current.setAttribute("stroke", paint);
        bowlRef.current.setAttribute("stroke", paint);
      }

      // Phase 1c (0.95-1.45s): crosshairs fade smoothly during settled hold
      const crosshairFadeT = clamp01(
        (elapsed - CROSSHAIR_FADE_START) /
          (CROSSHAIR_FADE_END - CROSSHAIR_FADE_START),
      );
      const crosshairAlpha = 1 - crosshairFadeT;

      if (stemCrosshairRef.current && stemRef.current && stemLen > 0) {
        const pt = stemRef.current.getPointAtLength(stemT * stemLen);
        stemCrosshairRef.current.setAttribute(
          "transform",
          `translate(${pt.x} ${pt.y})`,
        );
        stemCrosshairRef.current.style.opacity =
          stemT > 0.005 ? `${crosshairAlpha}` : "0";
      }

      if (bowlCrosshairRef.current && bowlRef.current && bowlLen > 0) {
        const pt = bowlRef.current.getPointAtLength(bowlT * bowlLen);
        bowlCrosshairRef.current.setAttribute(
          "transform",
          `translate(${pt.x} ${pt.y})`,
        );
        bowlCrosshairRef.current.style.opacity =
          bowlT > 0.005 ? `${crosshairAlpha}` : "0";
      }

      if (elapsed >= HANDOFF_END) {
        setIsDone(true);
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    tick();
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [isActive, startedAt, gradId]);

  if (!isActive) {
    return null;
  }

  const vpW = metrics.viewportWidth || 1280;
  const vpH = metrics.viewportHeight || 800;

  return (
    <>
      <svg
        width="100%"
        height="100%"
        viewBox={`0 0 ${vpW} ${vpH}`}
        preserveAspectRatio="none"
        className="fixed inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <g
          ref={linesGroupRef}
          data-choreography-prelude-lines="true"
          stroke="rgba(255, 255, 255, 0.18)"
          strokeWidth={1}
        >
          {initialLines.map((seg, idx) => (
            <line
              key={idx}
              ref={(el) => {
                lineRefs.current[idx] = el;
              }}
              x1={seg.x1}
              y1={seg.y1}
              x2={seg.x2}
              y2={seg.y2}
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </g>
      </svg>

      <div
        ref={wrapperRef}
        data-choreography-monogram="true"
        aria-hidden="true"
        className="fixed top-0 left-0 pointer-events-none select-none will-change-transform"
        style={{
          width: `${initialPreludeBox.width}px`,
          height: `${initialPreludeBox.height}px`,
          transform: `translate3d(${initialPreludeBox.centerX - initialPreludeBox.width / 2}px, ${initialPreludeBox.centerY - initialPreludeBox.height / 2}px, 0)`,
        }}
      >
        <svg
          width="100%"
          height="100%"
          viewBox={INSTRUMENT_D_VIEWBOX}
          preserveAspectRatio="xMidYMid meet"
          className="block w-full h-full overflow-visible pointer-events-none"
          aria-hidden="true"
        >
          <defs>
            <clipPath id={clipId}>
              <path d={INSTRUMENT_D_OUTLINE_PATH} clipRule="evenodd" />
            </clipPath>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="50%" stopColor="rgba(255, 255, 255, 0.9)" />
              <stop offset="100%" stopColor="rgba(255, 255, 255, 0.75)" />
            </linearGradient>
          </defs>

          <g ref={fillGroupRef} clipPath={`url(#${clipId})`}>
            <path
              ref={stemRef}
              data-choreography-fill-stroke="stem"
              d={STEM_FILL_PATH}
              fill="none"
              stroke="#ffffff"
              strokeWidth={STEM_FILL_WIDTH}
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ opacity: 0 }}
            />
            <path
              ref={bowlRef}
              data-choreography-fill-stroke="bowl"
              d={BOWL_FILL_PATH}
              fill="none"
              stroke="#ffffff"
              strokeWidth={BOWL_FILL_WIDTH}
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ opacity: 0 }}
            />
          </g>

          <path
            ref={outlineRef}
            data-choreography-monogram-outline="true"
            d={INSTRUMENT_D_OUTLINE_PATH}
            fill="none"
            stroke="rgba(255, 255, 255, 0.9)"
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
            style={{ opacity: 0.9 }}
          />

          <g
            ref={stemCrosshairRef}
            data-choreography-crosshair="stem"
            stroke="#0c0c0c"
            strokeWidth={1.5}
            style={{ opacity: 0 }}
          >
            <line
              x1={-CROSSHAIR_HALF_ARM}
              y1={0}
              x2={CROSSHAIR_HALF_ARM}
              y2={0}
              vectorEffect="non-scaling-stroke"
            />
            <line
              x1={0}
              y1={-CROSSHAIR_HALF_ARM}
              x2={0}
              y2={CROSSHAIR_HALF_ARM}
              vectorEffect="non-scaling-stroke"
            />
          </g>

          <g
            ref={bowlCrosshairRef}
            data-choreography-crosshair="bowl"
            stroke="#0c0c0c"
            strokeWidth={1.5}
            style={{ opacity: 0 }}
          >
            <line
              x1={-CROSSHAIR_HALF_ARM}
              y1={0}
              x2={CROSSHAIR_HALF_ARM}
              y2={0}
              vectorEffect="non-scaling-stroke"
            />
            <line
              x1={0}
              y1={-CROSSHAIR_HALF_ARM}
              x2={0}
              y2={CROSSHAIR_HALF_ARM}
              vectorEffect="non-scaling-stroke"
            />
          </g>
        </svg>
      </div>
    </>
  );
};
