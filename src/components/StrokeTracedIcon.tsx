import { type FC } from "react";
import { motion, type Transition } from "framer-motion";
import { useChoreography } from "../hooks/useChoreography";
import { STAGE_EASE } from "../lib/choreography";
import {
  LATTES_EMBLEM_PATHS,
  LATTES_TRANSFORM,
  LATTES_VIEWBOX,
} from "../lib/lattesEmblem";

export type StrokeTracedIconName =
  | "linkedin"
  | "x"
  | "github"
  | "email"
  | "lattes"
  | "instagram";

interface StrokeTracedIconProps {
  name: StrokeTracedIconName;
  size?: number;
  delay?: number;
  duration?: number;
  className?: string;
}

type VectorPrimitive =
  | { kind: "path"; d: string }
  | { kind: "rect"; x: number; y: number; width: number; height: number; rx?: number }
  | { kind: "circle"; cx: number; cy: number; r: number };

interface IconDefinition {
  viewBox: string;
  groupTransform?: string;
  primitives: readonly VectorPrimitive[];
}

const STROKE_PROPS = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1,
  vectorEffect: "non-scaling-stroke",
  strokeLinecap: "butt",
  strokeLinejoin: "miter",
} as const;

const ICON_DEFINITIONS: Record<StrokeTracedIconName, IconDefinition> = {
  linkedin: {
    viewBox: "0 0 24 24",
    primitives: [
      { kind: "rect", x: 3, y: 3, width: 18, height: 18, rx: 2 },
      { kind: "circle", cx: 7.5, cy: 8, r: 1 },
      { kind: "path", d: "M7.5 11v5.5M11 16.5V11m0 2.3c0-3.1 5-3.3 5 0v3.2" },
    ],
  },
  x: {
    // Padded horizontally so the 1px non-scaling stroke never clips the X extremes.
    viewBox: "-1 0 26 24",
    primitives: [
      {
        kind: "path",
        d: "M18.901 1.153h3.68l-8.04 9.19 9.46 12.504h-7.406l-5.8-7.584-6.634 7.584h-3.68l8.6-9.83L0 1.153h7.594l5.242 6.932Z",
      },
      {
        kind: "path",
        d: "M17.611 20.643h2.039L6.486 3.243h-2.19Z",
      },
    ],
  },
  github: {
    viewBox: "0 0 24 24",
    primitives: [
      {
        kind: "path",
        d: "M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4",
      },
      {
        kind: "path",
        d: "M9 18c-4.51 2-5-2-7-2",
      },
    ],
  },
  email: {
    viewBox: "0 0 24 24",
    primitives: [
      { kind: "rect", x: 3, y: 5, width: 18, height: 14, rx: 1 },
      { kind: "path", d: "M3 6.5l9 6.5 9-6.5" },
    ],
  },
  lattes: {
    viewBox: LATTES_VIEWBOX,
    groupTransform: LATTES_TRANSFORM,
    primitives: LATTES_EMBLEM_PATHS.map((d) => ({ kind: "path" as const, d })),
  },
  instagram: {
    viewBox: "0 0 24 24",
    primitives: [
      { kind: "rect", x: 3.5, y: 3.5, width: 17, height: 17, rx: 4.5 },
      { kind: "circle", cx: 12, cy: 12, r: 4 },
      { kind: "circle", cx: 17.25, cy: 6.75, r: 0.85 },
    ],
  },
};

function computePrimitiveTiming(
  index: number,
  count: number,
  delay: number,
  duration: number,
): { pathDelay: number; pathDuration: number } {
  if (count <= 1) {
    return { pathDelay: delay, pathDuration: duration };
  }
  const step = Math.min(0.05, (duration * 0.4) / (count - 1));
  const pathDuration = Math.max(0.05, duration - step * (count - 1));
  return { pathDelay: delay + index * step, pathDuration };
}

export const StrokeTracedIcon: FC<StrokeTracedIconProps> = ({
  name,
  size = 18,
  delay = 0,
  duration = 0.3,
  className = "",
}) => {
  const { reducedMotion, status } = useChoreography();
  const definition = ICON_DEFINITIONS[name];
  const isSettled = reducedMotion || status === "complete";
  const isWaiting = status === "waiting-fonts" && !reducedMotion;
  const count = definition.primitives.length;

  const renderPrimitives = () =>
    definition.primitives.map((primitive, index) => {
      const { pathDelay, pathDuration } = computePrimitiveTiming(
        index,
        count,
        delay,
        duration,
      );

      const initial = isSettled
        ? { pathLength: 1, opacity: 1 }
        : { pathLength: 0, opacity: 0 };

      const animate = isSettled
        ? { pathLength: 1, opacity: 1 }
        : isWaiting
          ? { pathLength: 0, opacity: 0 }
          : { pathLength: 1, opacity: 1 };

      const transition: Transition =
        isSettled || isWaiting
          ? { duration: 0 }
          : {
              pathLength: {
                duration: pathDuration,
                delay: pathDelay,
                ease: STAGE_EASE,
              },
              opacity: {
                duration: 0.01,
                delay: pathDelay,
              },
            };

      const sharedProps = {
        ...STROKE_PROPS,
        initial,
        animate,
        transition,
      };

      if (primitive.kind === "rect") {
        return (
          <motion.rect
            key={index}
            x={primitive.x}
            y={primitive.y}
            width={primitive.width}
            height={primitive.height}
            rx={primitive.rx}
            {...sharedProps}
          />
        );
      }

      if (primitive.kind === "circle") {
        return (
          <motion.circle
            key={index}
            cx={primitive.cx}
            cy={primitive.cy}
            r={primitive.r}
            {...sharedProps}
          />
        );
      }

      return <motion.path key={index} d={primitive.d} {...sharedProps} />;
    });

  return (
    <svg
      width={size}
      height={size}
      viewBox={definition.viewBox}
      fill="none"
      stroke="currentColor"
      overflow="visible"
      className={`text-current icon-appearance overflow-visible shrink-0 ${className}`.trim()}
      aria-hidden="true"
      focusable="false"
    >
      {definition.groupTransform ? (
        <g transform={definition.groupTransform}>{renderPrimitives()}</g>
      ) : (
        renderPrimitives()
      )}
    </svg>
  );
};
