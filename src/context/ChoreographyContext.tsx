import {
  type FC,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  CHOREOGRAPHY_TIMING,
  FONT_GATE_TIMEOUT_MS,
  RESTING_STAGE_SCALE,
  toMeasuredRect,
  type ChoreographyLayoutMetrics,
  type ChoreographyStatus,
  type ChoreographyTargetKey,
  type MeasuredRect,
  type StageTransformState,
} from "../lib/choreography";
import { ChoreographyContext } from "../hooks/useChoreography";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function getInitialReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

function readViewport(): { width: number; height: number } {
  if (typeof window === "undefined") {
    return { width: 0, height: 0 };
  }
  return {
    width: window.innerWidth,
    height: window.innerHeight,
  };
}

function rectsRoughlyEqual(a?: MeasuredRect | null, b?: MeasuredRect | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    Math.abs(a.left - b.left) < 0.25 &&
    Math.abs(a.top - b.top) < 0.25 &&
    Math.abs(a.width - b.width) < 0.25 &&
    Math.abs(a.height - b.height) < 0.25
  );
}

interface ChoreographyProviderProps {
  children: ReactNode;
}

export const ChoreographyProvider: FC<ChoreographyProviderProps> = ({
  children,
}) => {
  const [reducedMotion, setReducedMotion] = useState<boolean>(
    getInitialReducedMotion,
  );
  const [status, setStatus] = useState<ChoreographyStatus>(() =>
    getInitialReducedMotion() ? "reduced" : "waiting-fonts",
  );
  const [isPullingBack, setIsPullingBack] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);

  const stageElRef = useRef<HTMLElement | null>(null);
  const targetElsRef = useRef<
    Partial<Record<ChoreographyTargetKey, HTMLElement | null>>
  >({});
  const targetCallbacksRef = useRef<
    Partial<Record<ChoreographyTargetKey, (el: HTMLElement | null) => void>>
  >({});
  const stageTransformRef = useRef<StageTransformState>({
    scale: RESTING_STAGE_SCALE,
    y: 0,
  });
  const resizeObserverRef = useRef<ResizeObserver | null>(null);

  const [metrics, setMetrics] = useState<ChoreographyLayoutMetrics>(() => {
    const vp = readViewport();
    return {
      viewportWidth: vp.width,
      viewportHeight: vp.height,
      stageRect: null,
      stageTransform: stageTransformRef.current,
      targets: {},
    };
  });

  const measureNow = useCallback(() => {
    const vp = readViewport();
    const stageEl = stageElRef.current;
    const stageRect = stageEl ? toMeasuredRect(stageEl.getBoundingClientRect()) : null;
    const stageTransform: StageTransformState = {
      scale: stageTransformRef.current.scale,
      y: stageTransformRef.current.y,
    };

    const nextTargets: Partial<Record<ChoreographyTargetKey, MeasuredRect>> = {};
    for (const [key, el] of Object.entries(targetElsRef.current) as [
      ChoreographyTargetKey,
      HTMLElement | null,
    ][]) {
      if (el) {
        nextTargets[key] = toMeasuredRect(el.getBoundingClientRect());
      }
    }

    setMetrics((prev) => {
      const sameViewport =
        prev.viewportWidth === vp.width && prev.viewportHeight === vp.height;
      const sameStageRect = rectsRoughlyEqual(prev.stageRect, stageRect);
      const sameTransform =
        Math.abs(prev.stageTransform.scale - stageTransform.scale) < 0.0005 &&
        Math.abs(prev.stageTransform.y - stageTransform.y) < 0.25;

      const prevKeys = Object.keys(prev.targets) as ChoreographyTargetKey[];
      const nextKeys = Object.keys(nextTargets) as ChoreographyTargetKey[];
      const sameTargets =
        prevKeys.length === nextKeys.length &&
        nextKeys.every((key) => rectsRoughlyEqual(prev.targets[key], nextTargets[key]));

      if (sameViewport && sameStageRect && sameTransform && sameTargets) {
        return prev;
      }

      return {
        viewportWidth: vp.width,
        viewportHeight: vp.height,
        stageRect,
        stageTransform,
        targets: nextTargets,
      };
    });
  }, []);

  const reportStageTransform = useCallback((transform: StageTransformState) => {
    stageTransformRef.current = transform;
  }, []);

  const observeElement = useCallback((el: HTMLElement | null) => {
    if (el && resizeObserverRef.current) {
      resizeObserverRef.current.observe(el);
    }
  }, []);

  const unobserveElement = useCallback((el: HTMLElement | null) => {
    if (el && resizeObserverRef.current) {
      resizeObserverRef.current.unobserve(el);
    }
  }, []);

  const registerStage = useCallback(
    (el: HTMLElement | null) => {
      const prev = stageElRef.current;
      if (prev === el) return;
      if (prev) unobserveElement(prev);
      stageElRef.current = el;
      if (el) observeElement(el);
      measureNow();
    },
    [measureNow, observeElement, unobserveElement],
  );

  const registerTarget = useCallback(
    (key: ChoreographyTargetKey) => {
      const existing = targetCallbacksRef.current[key];
      if (existing) return existing;

      const callback = (el: HTMLElement | null) => {
        const prev = targetElsRef.current[key] ?? null;
        if (prev === el) return;
        if (prev) unobserveElement(prev);
        targetElsRef.current[key] = el;
        if (el) observeElement(el);
        measureNow();
      };
      targetCallbacksRef.current[key] = callback;
      return callback;
    },
    [measureNow, observeElement, unobserveElement],
  );

  // Watch prefers-reduced-motion changes
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const mediaQuery = window.matchMedia(REDUCED_MOTION_QUERY);
    const handleChange = (event: MediaQueryListEvent) => {
      setReducedMotion(event.matches);
      if (event.matches) {
        setStatus("reduced");
        setIsPullingBack(false);
        setStartedAt(null);
      }
    };

    mediaQuery.addEventListener("change", handleChange);
    return () => {
      mediaQuery.removeEventListener("change", handleChange);
    };
  }, []);

  // Track live geometry via ResizeObserver and window resize
  useLayoutEffect(() => {
    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(() => {
        measureNow();
      });
      resizeObserverRef.current = observer;

      if (stageElRef.current) observer.observe(stageElRef.current);
      for (const el of Object.values(targetElsRef.current)) {
        if (el) observer.observe(el);
      }
    }

    const handleResize = () => {
      measureNow();
    };
    window.addEventListener("resize", handleResize);
    measureNow();

    return () => {
      window.removeEventListener("resize", handleResize);
      resizeObserverRef.current?.disconnect();
      resizeObserverRef.current = null;
    };
  }, [measureNow]);

  // Font-readiness gate (capped at 500ms) and canonical timeline progression
  useEffect(() => {
    if (reducedMotion) {
      setStatus("reduced");
      setIsPullingBack(false);
      return;
    }

    let cancelled = false;
    let gateTimerId: number | undefined;
    let pullbackTimerId: number | undefined;
    let completeTimerId: number | undefined;

    const startChoreography = () => {
      if (cancelled) return;
      if (gateTimerId !== undefined) {
        window.clearTimeout(gateTimerId);
        gateTimerId = undefined;
      }

      setStartedAt(performance.now());
      setStatus("running");
      setIsPullingBack(false);
      measureNow();

      pullbackTimerId = window.setTimeout(() => {
        if (!cancelled) {
          setIsPullingBack(true);
        }
      }, CHOREOGRAPHY_TIMING.STAGE_PULLBACK.start * 1000);

      completeTimerId = window.setTimeout(() => {
        if (!cancelled) {
          setIsPullingBack(false);
          setStatus("complete");
        }
      }, CHOREOGRAPHY_TIMING.TOTAL_DURATION * 1000);
    };

    const fontsReady =
      typeof document !== "undefined" && "fonts" in document
        ? document.fonts.ready
        : Promise.resolve();

    const timeoutPromise = new Promise<void>((resolve) => {
      gateTimerId = window.setTimeout(resolve, FONT_GATE_TIMEOUT_MS);
    });

    void Promise.race([fontsReady, timeoutPromise]).then(startChoreography);

    return () => {
      cancelled = true;
      if (gateTimerId !== undefined) window.clearTimeout(gateTimerId);
      if (pullbackTimerId !== undefined) window.clearTimeout(pullbackTimerId);
      if (completeTimerId !== undefined) window.clearTimeout(completeTimerId);
    };
  }, [reducedMotion, measureNow]);

  const value = useMemo(
    () => ({
      status,
      isReady: status !== "waiting-fonts",
      reducedMotion,
      isPullingBack,
      isComplete: status === "complete" || status === "reduced",
      startedAt,
      metrics,
      registerTarget,
      registerStage,
      reportStageTransform,
      measureNow,
    }),
    [
      status,
      reducedMotion,
      isPullingBack,
      startedAt,
      metrics,
      registerTarget,
      registerStage,
      reportStageTransform,
      measureNow,
    ],
  );

  return (
    <ChoreographyContext.Provider value={value}>
      {children}
    </ChoreographyContext.Provider>
  );
};
