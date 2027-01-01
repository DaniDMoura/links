import { type FC, useEffect, useId, useRef } from "react";
import { useChoreography } from "../hooks/useChoreography";
import {
  CHOREOGRAPHY_TIMING,
  type ChoreographyLayoutMetrics,
} from "../lib/choreography";
import {
  MONOGRAM_VIEWBOX_HEIGHT,
  MONOGRAM_VIEWBOX_WIDTH,
} from "../lib/monogramGlyph";

const MONOGRAM_ASPECT = MONOGRAM_VIEWBOX_WIDTH / MONOGRAM_VIEWBOX_HEIGHT;

const EXPAND_START = CHOREOGRAPHY_TIMING.MONOGRAM_HANDOFF.start; // 1.45
const EXPAND_END = CHOREOGRAPHY_TIMING.MONOGRAM_HANDOFF.end; // 2.00
const FADE_IN_END = 1.6;
const FADEOUT_START = CHOREOGRAPHY_TIMING.GUIDES_FADEOUT.start; // 3.85
const FADEOUT_END = CHOREOGRAPHY_TIMING.GUIDES_FADEOUT.end; // 4.25

const GUIDE_STROKE = "rgba(255, 255, 255, 0.17)";

interface GuideLine {
  anchor: string;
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
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 4);
}

function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

function easeInOutCubic(t: number): number {
  const c = clamp01(t);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function computePreludeOriginBox(viewportWidth: number, viewportHeight: number) {
  const maxHeightFromWidth = (viewportWidth * 0.72) / MONOGRAM_ASPECT;
  const height = Math.max(
    140,
    Math.min(viewportHeight * 0.36, 320, maxHeightFromWidth),
  );
  const width = height * MONOGRAM_ASPECT;
  return {
    left: (viewportWidth - width) / 2,
    top: (viewportHeight - height) / 2,
    width,
    height,
  };
}

function buildGuideLines(metrics: ChoreographyLayoutMetrics): GuideLine[] {
  const vpW = metrics.viewportWidth || 1;
  const vpH = metrics.viewportHeight || 1;
  const { portrait, "identity-block": identity, "social-stack": social, "primary-cta": cta } =
    metrics.targets;

  const lines: GuideLine[] = [];

  if (portrait) {
    lines.push(
      { anchor: "portrait-top", x1: 0, y1: portrait.top, x2: vpW, y2: portrait.top },
      { anchor: "portrait-bottom", x1: 0, y1: portrait.bottom, x2: vpW, y2: portrait.bottom },
      { anchor: "portrait-left", x1: portrait.left, y1: 0, x2: portrait.left, y2: vpH },
      { anchor: "portrait-right", x1: portrait.right, y1: 0, x2: portrait.right, y2: vpH },
      {
        anchor: "portrait-diag-1",
        x1: portrait.left,
        y1: portrait.top,
        x2: portrait.right,
        y2: portrait.bottom,
      },
      {
        anchor: "portrait-diag-2",
        x1: portrait.right,
        y1: portrait.top,
        x2: portrait.left,
        y2: portrait.bottom,
      },
    );
  }

  if (identity) {
    lines.push(
      { anchor: "identity-top", x1: 0, y1: identity.top, x2: vpW, y2: identity.top },
      { anchor: "identity-bottom", x1: 0, y1: identity.bottom, x2: vpW, y2: identity.bottom },
      { anchor: "identity-left", x1: identity.left, y1: 0, x2: identity.left, y2: vpH },
    );
  }

  if (social) {
    lines.push(
      { anchor: "social-top", x1: 0, y1: social.top, x2: vpW, y2: social.top },
      { anchor: "social-bottom", x1: 0, y1: social.bottom, x2: vpW, y2: social.bottom },
      { anchor: "social-left", x1: social.left, y1: 0, x2: social.left, y2: vpH },
      { anchor: "social-right", x1: social.right, y1: 0, x2: social.right, y2: vpH },
    );
  }

  if (cta) {
    lines.push(
      { anchor: "cta-top", x1: 0, y1: cta.top, x2: vpW, y2: cta.top },
      { anchor: "cta-bottom", x1: 0, y1: cta.bottom, x2: vpW, y2: cta.bottom },
    );
  }

  lines.push(
    { anchor: "viewport-center-x", x1: vpW / 2, y1: 0, x2: vpW / 2, y2: vpH },
    { anchor: "viewport-diag-1", x1: 0, y1: 0, x2: vpW, y2: vpH },
    { anchor: "viewport-diag-2", x1: vpW, y1: 0, x2: 0, y2: vpH },
  );

  return lines;
}

export const DraftingGuides: FC = () => {
  const { status, reducedMotion, startedAt, metrics } = useChoreography();
  const clipId = useId();

  const groupRef = useRef<SVGGElement | null>(null);
  const clipRectRef = useRef<SVGRectElement | null>(null);
  const metricsRef = useRef(metrics);
  metricsRef.current = metrics;

  const isRunning = !reducedMotion && status === "running" && startedAt !== null;

  useEffect(() => {
    const group = groupRef.current;
    const clipRect = clipRectRef.current;
    if (!group || !clipRect) return;

    if (!isRunning || startedAt === null) {
      group.setAttribute("data-guides-active", "false");
      group.style.opacity = "0";
      return;
    }

    let rafId = 0;

    const tick = () => {
      const elapsed = Math.max(0, (performance.now() - startedAt) / 1000);
      const current = metricsRef.current;
      const vpW = current.viewportWidth || window.innerWidth || 1;
      const vpH = current.viewportHeight || window.innerHeight || 1;

      const active = elapsed >= EXPAND_START && elapsed < FADEOUT_END;
      group.setAttribute("data-guides-active", active ? "true" : "false");

      let opacity = 0;
      if (active) {
        if (elapsed < FADE_IN_END) {
          opacity = easeOutCubic(
            (elapsed - EXPAND_START) / (FADE_IN_END - EXPAND_START),
          );
        } else if (elapsed >= FADEOUT_START) {
          opacity =
            1 -
            easeInOutCubic(
              (elapsed - FADEOUT_START) / (FADEOUT_END - FADEOUT_START),
            );
        } else {
          opacity = 1;
        }
      }
      group.style.opacity = `${opacity}`;

      // Expand the clip mask outward from the Monogram Prelude bounds across the full viewport.
      const expandT = easeOutQuart(
        (elapsed - EXPAND_START) / (EXPAND_END - EXPAND_START),
      );
      const origin = computePreludeOriginBox(vpW, vpH);
      clipRect.setAttribute("x", String(lerp(origin.left, 0, expandT)));
      clipRect.setAttribute("y", String(lerp(origin.top, 0, expandT)));
      clipRect.setAttribute("width", String(lerp(origin.width, vpW, expandT)));
      clipRect.setAttribute("height", String(lerp(origin.height, vpH, expandT)));

      if (elapsed >= FADEOUT_END) {
        group.setAttribute("data-guides-active", "false");
        group.style.opacity = "0";
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    tick();
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [isRunning, startedAt]);

  if (reducedMotion || status === "waiting-fonts") {
    return null;
  }

  const vpW = metrics.viewportWidth || 1;
  const vpH = metrics.viewportHeight || 1;
  const origin = computePreludeOriginBox(vpW, vpH);
  const lines = buildGuideLines(metrics);

  return (
    <>
      <defs>
        <clipPath id={clipId}>
          <rect
            ref={clipRectRef}
            x={origin.left}
            y={origin.top}
            width={origin.width}
            height={origin.height}
          />
        </clipPath>
      </defs>
      <g
        ref={groupRef}
        data-choreography-guides="true"
        data-guides-active="false"
        aria-hidden="true"
        pointerEvents="none"
        clipPath={`url(#${clipId})`}
        stroke={GUIDE_STROKE}
        strokeWidth={1}
        style={{ opacity: 0, pointerEvents: "none" }}
      >
        {lines.map((line) => (
          <line
            key={line.anchor}
            data-guide-anchor={line.anchor}
            x1={line.x1}
            y1={line.y1}
            x2={line.x2}
            y2={line.y2}
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </g>
    </>
  );
};
