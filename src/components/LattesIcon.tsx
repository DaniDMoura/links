import { type FC, type SVGProps } from "react";
import {
  LATTES_EMBLEM_PATHS,
  LATTES_TRANSFORM,
  LATTES_VIEWBOX,
} from "../lib/lattesEmblem";

export const LattesIcon: FC<SVGProps<SVGSVGElement>> = ({
  className = "",
  ...props
}) => (
  <svg
    viewBox={LATTES_VIEWBOX}
    fill="none"
    stroke="currentColor"
    overflow="visible"
    aria-hidden="true"
    focusable="false"
    className={`text-current icon-appearance overflow-visible ${className}`.trim()}
    {...props}
  >
    <g transform={LATTES_TRANSFORM}>
      {LATTES_EMBLEM_PATHS.map((d, index) => (
        <path
          key={index}
          d={d}
          fill="none"
          stroke="currentColor"
          strokeWidth={1}
          vectorEffect="non-scaling-stroke"
          strokeLinecap="butt"
          strokeLinejoin="miter"
        />
      ))}
    </g>
  </svg>
);
