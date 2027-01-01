import { type FC, type ReactNode, useEffect, useMemo } from "react";
import { motion } from "framer-motion";
import {
  CHOREOGRAPHY_TIMING,
  RESTING_STAGE_SCALE,
  STAGE_EASE,
  computeStagePullbackTarget,
} from "../lib/choreography";
import { useChoreography } from "../hooks/useChoreography";

interface StagePullbackProps {
  children: ReactNode;
}

export const StagePullback: FC<StagePullbackProps> = ({ children }) => {
  const {
    status,
    reducedMotion,
    isPullingBack,
    metrics,
    registerStage,
    reportStageTransform,
    measureNow,
  } = useChoreography();

  const zoomedTarget = useMemo(
    () => computeStagePullbackTarget(metrics),
    [metrics],
  );

  const isWaitingFonts = status === "waiting-fonts";
  const isSettled = reducedMotion || status === "complete";
  const isZoomedParked = status === "running" && !isPullingBack;

  const targetScale = isSettled ? RESTING_STAGE_SCALE : isPullingBack ? RESTING_STAGE_SCALE : zoomedTarget.scale;
  const targetY = isSettled ? 0 : isPullingBack ? 0 : zoomedTarget.y;
  const targetOpacity = isWaitingFonts ? 0 : 1;

  // Keep the context's transform ref synchronized for instant/non-animated state changes.
  useEffect(() => {
    if (!isPullingBack) {
      reportStageTransform({ scale: targetScale, y: targetY });
      const rafId = window.requestAnimationFrame(() => {
        measureNow();
      });
      return () => {
        window.cancelAnimationFrame(rafId);
      };
    }
  }, [isPullingBack, targetScale, targetY, reportStageTransform, measureNow]);

  const transition = isPullingBack
    ? {
        scale: {
          duration:
            CHOREOGRAPHY_TIMING.STAGE_PULLBACK.end -
            CHOREOGRAPHY_TIMING.STAGE_PULLBACK.start,
          ease: STAGE_EASE,
        },
        y: {
          duration:
            CHOREOGRAPHY_TIMING.STAGE_PULLBACK.end -
            CHOREOGRAPHY_TIMING.STAGE_PULLBACK.start,
          ease: STAGE_EASE,
        },
        opacity: { duration: 0 },
      }
    : { duration: 0 };

  return (
    <motion.div
      ref={registerStage}
      data-choreography-stage="true"
      className="relative flex flex-1 min-h-0 flex-col origin-center"
      initial={
        reducedMotion
          ? { scale: RESTING_STAGE_SCALE, y: 0, opacity: 1 }
          : { scale: zoomedTarget.scale, y: zoomedTarget.y, opacity: 0 }
      }
      animate={{
        scale: targetScale,
        y: targetY,
        opacity: targetOpacity,
      }}
      transition={transition}
      onUpdate={(latest) => {
        const scale =
          typeof latest.scale === "number" ? latest.scale : RESTING_STAGE_SCALE;
        const y = typeof latest.y === "number" ? latest.y : 0;
        reportStageTransform({ scale, y });
        if (isPullingBack || isZoomedParked) {
          measureNow();
        }
      }}
    >
      {children}
    </motion.div>
  );
};
