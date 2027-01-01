import { type FC, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { buttonHoverTap } from "../lib/animations";
import { useChoreography } from "../hooks/useChoreography";

type Variant = "primary" | "secondary" | "ghost";

interface BaseProps {
  variant?: Variant;
  children: React.ReactNode;
  className?: string;
  icon?: React.ReactNode;
  target?: string;
  rel?: string;
  revealDelay?: number;
  revealDuration?: number;
  labelText?: string;
}

interface ButtonAsLink extends BaseProps {
  as: "a";
  href: string;
}

interface ButtonAsButton extends BaseProps {
  as?: "button";
  href?: never;
}

type ButtonProps = (ButtonAsLink | ButtonAsButton) & {
  as?: "a" | "button";
};

function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

const variantStyles: Record<Variant, string> = {
  primary:
    "bg-white text-[var(--color-text-on-light)] hover:bg-zinc-100 border border-transparent",
  secondary:
    "bg-transparent text-white border border-white/25 hover:border-white/40 hover:bg-white/5",
  ghost: "bg-transparent text-white/80 border border-transparent hover:text-white hover:bg-white/5",
};

const baseStyles =
  "inline-flex items-center justify-center gap-2 rounded-[var(--radius-button)] font-normal tracking-tight transition-colors duration-200 focus:outline-none focus-visible:ring-1 focus-visible:ring-white/60 px-5 py-3 min-h-[2.75rem] sm:px-6 sm:py-3";

const SecondaryChoreographedButton: FC<
  ButtonProps & { revealDelay: number; revealDuration: number }
> = ({
  variant = "secondary",
  as: Component = "button",
  href,
  target,
  rel,
  children,
  className = "",
  icon,
  revealDelay,
  revealDuration,
}) => {
  const { status, reducedMotion, startedAt } = useChoreography();
  const [isDone, setIsDone] = useState(false);

  const linkRef = useRef<HTMLAnchorElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const borderOverlayRef = useRef<HTMLSpanElement | null>(null);

  const isSettled = reducedMotion || status === "complete" || isDone;
  const isWaitingFonts = status === "waiting-fonts";

  useEffect(() => {
    if (isSettled || status !== "running" || startedAt === null) {
      return;
    }

    const settleTime = revealDelay + revealDuration;
    const targetEl = Component === "a" ? linkRef.current : buttonRef.current;
    let rafId = 0;

    const tick = () => {
      const el = targetEl;
      const overlay = borderOverlayRef.current;
      const elapsed = Math.max(0, (performance.now() - startedAt) / 1000);

      if (el) {
        if (elapsed < revealDelay) {
          el.style.pointerEvents = "none";
          el.style.borderColor = "transparent";
          el.style.transition = "none";
        } else {
          // Immediately clickable once the reveal begins.
          el.style.pointerEvents = "auto";
          const t = clamp01(
            (elapsed - revealDelay) / Math.max(0.01, revealDuration),
          );
          const settleT = clamp01((t - 0.65) / 0.35);
          el.style.transition = "none";
          el.style.borderColor =
            settleT > 0
              ? `rgba(255, 255, 255, ${(0.25 * settleT).toFixed(4)})`
              : "transparent";
        }
      }

      if (overlay) {
        if (elapsed < revealDelay) {
          overlay.style.opacity = "0";
          overlay.style.clipPath = "inset(0 100% 0 0)";
        } else {
          const t = clamp01(
            (elapsed - revealDelay) / Math.max(0.01, revealDuration),
          );
          const sweepT = easeOutCubic(Math.min(1, t / 0.72));
          const settleT = clamp01((t - 0.65) / 0.35);
          overlay.style.opacity = `${1 - settleT}`;
          overlay.style.clipPath = `inset(0 ${((1 - sweepT) * 100).toFixed(3)}% 0 0)`;
        }
      }

      if (elapsed >= settleTime) {
        if (el) {
          el.style.borderColor = "";
          el.style.pointerEvents = "";
          el.style.transition = "";
        }
        setIsDone(true);
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    tick();
    return () => {
      window.cancelAnimationFrame(rafId);
      if (targetEl) {
        targetEl.style.borderColor = "";
        targetEl.style.pointerEvents = "";
        targetEl.style.transition = "";
      }
    };
  }, [isSettled, status, startedAt, revealDelay, revealDuration, Component]);

  const classes = `${baseStyles} ${variantStyles[variant]} ${isSettled ? "" : "relative"} ${className}`.trim();

  const innerStyle = isSettled
    ? undefined
    : ({
        borderColor: "transparent",
        pointerEvents: "none",
        transition: "none",
      } as const);

  const content = (
    <>
      {!isSettled && !isWaitingFonts && (
        <span
          ref={borderOverlayRef}
          aria-hidden="true"
          data-border-trace="true"
          className="absolute -inset-px border border-white/65 pointer-events-none select-none"
          style={{ opacity: 0, clipPath: "inset(0 100% 0 0)" }}
        />
      )}
      {icon}
      {children}
    </>
  );

  const motionProps = {
    className: classes,
    style: innerStyle,
    ...buttonHoverTap,
  };

  if (Component === "a" && href) {
    return (
      <motion.a
        ref={linkRef}
        href={href}
        target={target}
        rel={rel}
        {...motionProps}
      >
        {content}
      </motion.a>
    );
  }

  return (
    <motion.button ref={buttonRef} type="button" {...motionProps}>
      {content}
    </motion.button>
  );
};

function easeInOutCubic(t: number): number {
  const c = clamp01(t);
  return c < 0.5
    ? 4 * c * c * c
    : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

const PrimaryChoreographedButton: FC<
  ButtonProps & { revealDelay: number; revealDuration: number }
> = ({
  variant = "primary",
  as: Component = "button",
  href,
  target,
  rel,
  children,
  className = "",
  icon,
  revealDelay,
  revealDuration,
  labelText,
}) => {
  const { status, reducedMotion, startedAt } = useChoreography();
  const [isDone, setIsDone] = useState(false);

  const linkRef = useRef<HTMLAnchorElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const outlineRef = useRef<HTMLSpanElement | null>(null);
  const fillRef = useRef<HTMLSpanElement | null>(null);
  const ghostLabelRef = useRef<HTMLSpanElement | null>(null);
  const darkLabelRef = useRef<HTMLSpanElement | null>(null);

  const isSettled = reducedMotion || status === "complete" || isDone;
  const isWaitingFonts = status === "waiting-fonts";
  const resolvedLabelText =
    labelText ?? (typeof children === "string" ? children : undefined);

  useEffect(() => {
    if (isSettled || status !== "running" || startedAt === null) {
      return;
    }

    const settleTime = revealDelay + revealDuration;
    const outlineEndRatio = 0.425; // 3.55–3.72s when duration is 0.40s
    const fillStartRatio = 0.325; // 3.68–3.95s when duration is 0.40s
    const targetEl = Component === "a" ? linkRef.current : buttonRef.current;
    let rafId = 0;

    const tick = () => {
      const el = targetEl;
      const outline = outlineRef.current;
      const fill = fillRef.current;
      const ghostLabel = ghostLabelRef.current;
      const darkLabel = darkLabelRef.current;
      const elapsed = Math.max(0, (performance.now() - startedAt) / 1000);

      if (el) {
        if (elapsed < revealDelay) {
          el.style.pointerEvents = "none";
        } else {
          // Immediately clickable once the hollow outline begins drawing.
          el.style.pointerEvents = "auto";
        }
        el.style.backgroundColor = "transparent";
        el.style.borderColor = "transparent";
        el.style.transition = "none";
      }

      if (elapsed < revealDelay) {
        if (outline) {
          outline.style.opacity = "0";
          outline.style.clipPath = "inset(0 100% 0 0)";
        }
        if (fill) {
          fill.style.clipPath = "inset(0 100% 0 0)";
        }
        if (ghostLabel) {
          ghostLabel.style.opacity = "0";
          ghostLabel.style.clipPath = "inset(0 100% 0 0)";
        }
        if (darkLabel) {
          darkLabel.style.clipPath = "inset(0 100% 0 0)";
        }
      } else {
        const t = clamp01(
          (elapsed - revealDelay) / Math.max(0.01, revealDuration),
        );
        const outlineT = easeOutCubic(Math.min(1, t / outlineEndRatio));
        const fillT =
          t <= fillStartRatio
            ? 0
            : easeInOutCubic((t - fillStartRatio) / (1 - fillStartRatio));
        const outlineRightPct = (1 - outlineT) * 100;
        const fillRightPct = (1 - fillT) * 100;
        const fillLeftPct = fillT * 100;
        const outlineFadeT = clamp01((t - 0.85) / 0.15);

        if (outline) {
          outline.style.opacity = `${1 - outlineFadeT}`;
          outline.style.clipPath = `inset(0 ${outlineRightPct.toFixed(3)}% 0 0)`;
        }
        if (fill) {
          fill.style.clipPath = `inset(0 ${fillRightPct.toFixed(3)}% 0 0)`;
        }
        if (ghostLabel) {
          ghostLabel.style.opacity = fillT >= 1 ? "0" : "1";
          ghostLabel.style.clipPath = `inset(0 ${outlineRightPct.toFixed(3)}% 0 ${fillLeftPct.toFixed(3)}%)`;
        }
        if (darkLabel) {
          darkLabel.style.clipPath = `inset(0 ${fillRightPct.toFixed(3)}% 0 0)`;
        }
      }

      if (elapsed >= settleTime) {
        if (el) {
          el.style.backgroundColor = "";
          el.style.borderColor = "";
          el.style.pointerEvents = "";
          el.style.transition = "";
        }
        setIsDone(true);
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    tick();
    return () => {
      window.cancelAnimationFrame(rafId);
      if (targetEl) {
        targetEl.style.backgroundColor = "";
        targetEl.style.borderColor = "";
        targetEl.style.pointerEvents = "";
        targetEl.style.transition = "";
      }
    };
  }, [isSettled, status, startedAt, revealDelay, revealDuration, Component]);

  const classes = `${baseStyles} ${variantStyles[variant]} ${isSettled ? "" : "relative"} ${className}`.trim();

  const innerStyle = isSettled
    ? undefined
    : ({
        backgroundColor: "transparent",
        borderColor: "transparent",
        pointerEvents: "none",
        transition: "none",
      } as const);

  const content = isSettled ? (
    <>
      {icon}
      {children}
    </>
  ) : (
    <>
      {!isWaitingFonts && (
        <>
          <span
            ref={fillRef}
            aria-hidden="true"
            data-cta-fill="true"
            className="absolute -inset-px bg-white pointer-events-none select-none"
            style={{ clipPath: "inset(0 100% 0 0)" }}
          />
          <span
            ref={outlineRef}
            aria-hidden="true"
            data-cta-outline="true"
            className="absolute -inset-px border border-white/80 pointer-events-none select-none"
            style={{ opacity: 0, clipPath: "inset(0 100% 0 0)" }}
          />
        </>
      )}
      <span className="relative z-10 inline-flex items-center justify-center gap-2 pointer-events-none">
        <span
          ref={darkLabelRef}
          data-cta-label="true"
          className="inline-flex items-center justify-center gap-2"
          style={{ clipPath: "inset(0 100% 0 0)" }}
        >
          {icon}
          {children}
        </span>
        {!isWaitingFonts && resolvedLabelText !== undefined && (
          <span
            ref={ghostLabelRef}
            aria-hidden="true"
            data-wireframe-ghost="true"
            data-wireframe-text={resolvedLabelText}
            className="absolute inset-0 flex items-center justify-center wireframe-outline-fine pointer-events-none select-none"
            style={{
              opacity: 0,
              clipPath: "inset(0 100% 0 0)",
              WebkitTextStrokeColor: "rgba(255, 255, 255, 0.85)",
            }}
          />
        )}
      </span>
    </>
  );

  const motionProps = {
    className: classes,
    style: innerStyle,
    ...buttonHoverTap,
  };

  if (Component === "a" && href) {
    return (
      <motion.a
        ref={linkRef}
        href={href}
        target={target}
        rel={rel}
        {...motionProps}
      >
        {content}
      </motion.a>
    );
  }

  return (
    <motion.button ref={buttonRef} type="button" {...motionProps}>
      {content}
    </motion.button>
  );
};

export const Button: FC<ButtonProps> = (props) => {
  const {
    variant = "primary",
    as: Component = "button",
    href,
    target,
    rel,
    children,
    className = "",
    icon,
    revealDelay,
    revealDuration,
  } = props;

  if (
    variant === "primary" &&
    revealDelay !== undefined &&
    revealDuration !== undefined
  ) {
    return (
      <PrimaryChoreographedButton
        {...props}
        revealDelay={revealDelay}
        revealDuration={revealDuration}
      />
    );
  }

  if (
    variant === "secondary" &&
    revealDelay !== undefined &&
    revealDuration !== undefined
  ) {
    return (
      <SecondaryChoreographedButton
        {...props}
        revealDelay={revealDelay}
        revealDuration={revealDuration}
      />
    );
  }

  const classes = `${baseStyles} ${variantStyles[variant]} ${className}`.trim();

  const content = (
    <>
      {icon}
      {children}
    </>
  );

  const motionProps = {
    className: classes,
    ...buttonHoverTap,
  };

  if (Component === "a" && href) {
    return (
      <motion.a
        href={href}
        target={target}
        rel={rel}
        {...motionProps}
      >
        {content}
      </motion.a>
    );
  }

  return (
    <motion.button type="button" {...motionProps}>
      {content}
    </motion.button>
  );
};
