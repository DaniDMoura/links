import {
  type FC,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { useChoreography } from "../hooks/useChoreography";

type WireframeRevealBaseProps = {
  className?: string;
  children: ReactNode;
};

export type WireframeInkWaveProps = WireframeRevealBaseProps & {
  mode: "ink-wave";
  delay: number;
  duration: number;
  as?: "span" | "div";
  textClassName?: string;
  ghostText?: string;
};

export type WireframeFineStrokeProps = WireframeRevealBaseProps & {
  mode: "fine-stroke";
  delay: number;
  duration: number;
  as?: "span" | "div";
  textClassName?: string;
  ghostText?: string;
};

export type WireframeFrameCurtainProps = WireframeRevealBaseProps & {
  mode: "frame-curtain";
  frameDelay: number;
  frameDuration: number;
  wipeDelay: number;
  wipeDuration: number;
};

export type WireframeRevealProps =
  | WireframeInkWaveProps
  | WireframeFineStrokeProps
  | WireframeFrameCurtainProps;

function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

function easeOutCubic(t: number): number {
  const clamped = clamp01(t);
  return 1 - Math.pow(1 - clamped, 3);
}

function easeInOutCubic(t: number): number {
  const clamped = clamp01(t);
  return clamped < 0.5
    ? 4 * clamped * clamped * clamped
    : 1 - Math.pow(-2 * clamped + 2, 3) / 2;
}

function buildOrganicWavePath(progress: number, timeSec: number): string {
  const p = clamp01(progress);
  const edgeBase = -0.12 + p * 1.28;
  const amp = 0.045 * Math.sin(p * Math.PI);
  const phase = timeSec * 7.5;
  const x0 = edgeBase + Math.sin(phase) * amp;
  const x1 = edgeBase + Math.sin(phase + 1.4) * amp * 1.2;
  const x2 = edgeBase + Math.sin(phase + 2.8) * amp * 1.2;
  const x3 = edgeBase + Math.sin(phase + 4.2) * amp;

  return [
    "M -0.15 -0.25",
    `L ${x0.toFixed(4)} -0.25`,
    `C ${x1.toFixed(4)} 0.25 ${x2.toFixed(4)} 0.75 ${x3.toFixed(4)} 1.25`,
    "L -0.15 1.25",
    "Z",
  ].join(" ");
}

function combineClasses(...parts: Array<string | undefined>): string | undefined {
  const merged = parts.filter(Boolean).join(" ");
  return merged.length > 0 ? merged : undefined;
}

const TextWireframeReveal: FC<WireframeInkWaveProps | WireframeFineStrokeProps> = ({
  mode,
  delay,
  duration,
  as = "span",
  textClassName,
  ghostText,
  className,
  children,
}) => {
  const { status, reducedMotion, startedAt } = useChoreography();
  const [isDone, setIsDone] = useState(false);

  const rawId = useId();
  const clipId = `wireframe-clip-${rawId.replace(/:/g, "")}`;

  const ghostRef = useRef<HTMLSpanElement | null>(null);
  const inkRef = useRef<HTMLSpanElement | null>(null);
  const wavePathRef = useRef<SVGPathElement | null>(null);

  const isInkWave = mode === "ink-wave";
  const isSettled = reducedMotion || status === "complete" || isDone;
  const isWaitingFonts = status === "waiting-fonts";

  const resolvedGhostText =
    ghostText ?? (typeof children === "string" ? children : undefined);

  useEffect(() => {
    if (isSettled || status !== "running" || startedAt === null) {
      return;
    }

    const settleTime = delay + duration;
    const ghostDuration = Math.max(0.01, duration * 0.58);
    const inkDelay = delay + duration * 0.14;
    const inkDuration = Math.max(0.01, duration * 0.86);
    const ghostFadeStart = delay + duration * 0.78;

    let rafId = 0;

    const tick = () => {
      const elapsed = Math.max(0, (performance.now() - startedAt) / 1000);

      const ghostT = easeOutCubic(
        (elapsed - delay) / ghostDuration,
      );
      const inkT = easeInOutCubic(
        (elapsed - inkDelay) / inkDuration,
      );

      if (ghostRef.current) {
        if (elapsed < delay) {
          ghostRef.current.style.opacity = "0";
          ghostRef.current.style.clipPath = "inset(0 100% 0 0)";
        } else {
          const fadeT =
            settleTime > ghostFadeStart
              ? clamp01((elapsed - ghostFadeStart) / (settleTime - ghostFadeStart))
              : 0;
          ghostRef.current.style.opacity = `${1 - fadeT}`;
          const rightPct = (1 - ghostT) * 100;
          ghostRef.current.style.clipPath = `inset(0 ${rightPct.toFixed(3)}% 0 0)`;
        }
      }

      if (inkRef.current) {
        if (elapsed < inkDelay) {
          inkRef.current.style.clipPath = "inset(0 100% 0 0)";
        } else if (isInkWave) {
          if (wavePathRef.current) {
            wavePathRef.current.setAttribute(
              "d",
              buildOrganicWavePath(inkT, elapsed),
            );
          }
          inkRef.current.style.clipPath = `url(#${clipId})`;
        } else {
          const rightPct = (1 - inkT) * 100;
          inkRef.current.style.clipPath = `inset(0 ${rightPct.toFixed(3)}% 0 0)`;
        }
      }

      if (elapsed >= settleTime) {
        if (inkRef.current) {
          inkRef.current.style.clipPath = "";
        }
        setIsDone(true);
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    tick();
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [isSettled, status, startedAt, delay, duration, isInkWave, clipId]);

  const Wrapper = as;
  const wrapperBaseClass = as === "span" ? "relative inline" : "relative";
  const outlineClass = isInkWave
    ? "wireframe-outline-display"
    : "wireframe-outline-fine";

  if (isSettled) {
    return (
      <Wrapper
        className={combineClasses(wrapperBaseClass, textClassName, className)}
      >
        {children}
      </Wrapper>
    );
  }

  return (
    <Wrapper className={combineClasses(wrapperBaseClass, className)}>
      <span
        ref={inkRef}
        data-wireframe-ink="true"
        className={combineClasses(
          as === "span" ? "inline" : "block",
          textClassName,
        )}
        style={{ clipPath: "inset(0 100% 0 0)" }}
      >
        {children}
      </span>
      {isInkWave && !isWaitingFonts && (
        <svg
          width={0}
          height={0}
          aria-hidden="true"
          focusable="false"
          className="absolute pointer-events-none select-none overflow-hidden"
        >
          <defs>
            <clipPath id={clipId} clipPathUnits="objectBoundingBox">
              <path
                ref={wavePathRef}
                d="M -0.15 -0.25 L -0.12 -0.25 C -0.12 0.25 -0.12 0.75 -0.12 1.25 L -0.15 1.25 Z"
              />
            </clipPath>
          </defs>
        </svg>
      )}
      {!isWaitingFonts && resolvedGhostText !== undefined && (
        <span
          ref={ghostRef}
          aria-hidden="true"
          data-wireframe-ghost="true"
          data-wireframe-text={resolvedGhostText}
          className={combineClasses(
            "absolute inset-0 select-none pointer-events-none",
            outlineClass,
          )}
          style={{ opacity: 0, clipPath: "inset(0 100% 0 0)" }}
        />
      )}
    </Wrapper>
  );
};

const FrameCurtainReveal: FC<WireframeFrameCurtainProps> = ({
  frameDelay,
  frameDuration,
  wipeDelay,
  wipeDuration,
  className,
  children,
}) => {
  const { status, reducedMotion, startedAt } = useChoreography();
  const [isDone, setIsDone] = useState(false);

  const ghostSvgRef = useRef<SVGSVGElement | null>(null);
  const frameRectRef = useRef<SVGRectElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);

  const isSettled = reducedMotion || status === "complete" || isDone;
  const isWaitingFonts = status === "waiting-fonts";

  useEffect(() => {
    if (isSettled || status !== "running" || startedAt === null) {
      return;
    }

    const settleTime = Math.max(
      frameDelay + frameDuration,
      wipeDelay + wipeDuration,
    );
    const fadeStart = wipeDelay + wipeDuration * 0.72;
    const fadeEnd = settleTime;

    let rafId = 0;

    const tick = () => {
      const elapsed = Math.max(0, (performance.now() - startedAt) / 1000);

      const frameT = easeOutCubic(
        frameDuration > 0 ? (elapsed - frameDelay) / frameDuration : 1,
      );
      const wipeT = easeOutCubic(
        wipeDuration > 0 ? (elapsed - wipeDelay) / wipeDuration : 1,
      );

      if (frameRectRef.current) {
        frameRectRef.current.style.strokeDasharray = "1";
        frameRectRef.current.style.strokeDashoffset = `${1 - frameT}`;
      }

      if (ghostSvgRef.current) {
        const fadeT =
          fadeEnd > fadeStart
            ? clamp01((elapsed - fadeStart) / (fadeEnd - fadeStart))
            : 0;
        const opacity = elapsed >= frameDelay ? 1 - fadeT : 0;
        ghostSvgRef.current.style.opacity = `${opacity}`;
      }

      if (contentRef.current) {
        if (wipeT >= 1) {
          contentRef.current.style.clipPath = "";
        } else {
          const rightPct = (1 - wipeT) * 100;
          contentRef.current.style.clipPath = `inset(0 ${rightPct.toFixed(3)}% 0 0)`;
        }
      }

      if (elapsed >= settleTime) {
        if (contentRef.current) {
          contentRef.current.style.clipPath = "";
        }
        setIsDone(true);
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    tick();
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [
    isSettled,
    status,
    startedAt,
    frameDelay,
    frameDuration,
    wipeDelay,
    wipeDuration,
  ]);

  if (isSettled) {
    return (
      <div className={combineClasses("relative", className)}>
        {children}
      </div>
    );
  }

  return (
    <div className={combineClasses("relative", className)}>
      <div
        ref={contentRef}
        data-wireframe-content="true"
        className="w-full h-full"
        style={{ clipPath: "inset(0 100% 0 0)" }}
      >
        {children}
      </div>
      {!isWaitingFonts && (
        <svg
          ref={ghostSvgRef}
          aria-hidden="true"
          focusable="false"
          data-wireframe-ghost="true"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none select-none overflow-visible"
          style={{ opacity: 0 }}
        >
          <rect
            ref={frameRectRef}
            x={0}
            y={0}
            width={100}
            height={100}
            pathLength={1}
            fill="none"
            stroke="rgba(255, 255, 255, 0.72)"
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
            style={{ strokeDasharray: "1", strokeDashoffset: "1" }}
          />
        </svg>
      )}
    </div>
  );
};

export const WireframeReveal: FC<WireframeRevealProps> = (props) => {
  if (props.mode === "frame-curtain") {
    return <FrameCurtainReveal {...props} />;
  }
  return <TextWireframeReveal {...props} />;
};
