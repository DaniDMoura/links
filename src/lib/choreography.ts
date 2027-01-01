export const FONT_GATE_TIMEOUT_MS = 500;
export const RESTING_STAGE_SCALE = 0.9;
export const MOBILE_BREAKPOINT_PX = 640;
export const STAGE_EASE = [0.22, 1, 0.36, 1] as const;

export const DESKTOP_ZOOMED_SCALE = 1.12;
export const MOBILE_ZOOMED_SCALE_CAP = 0.98;
export const VIEWPORT_HORIZONTAL_PADDING_PX = 8;
export const VIEWPORT_VERTICAL_PADDING_PX = 12;

export const CHOREOGRAPHY_TIMING = {
  FONT_GATE_TIMEOUT_MS,
  PRELUDE_OUTLINE: { start: 0, end: 0.5 },
  PRELUDE_FILL: { start: 0.3, end: 0.95 },
  PRELUDE_HOLD: { start: 0.95, end: 1.45 },
  MONOGRAM_HANDOFF: { start: 1.45, end: 2.0 },
  IDENTITY_REVEAL: { start: 1.8, end: 2.85 },
  PORTRAIT_FRAME: { start: 1.8, end: 2.1 },
  PORTRAIT_WIPE: { start: 2.05, end: 2.75 },
  HEADING_REVEAL: { start: 1.92, end: 2.7 },
  SUBTITLE_REVEAL: { start: 2.05, end: 2.8 },
  STAGE_PULLBACK: { start: 2.85, end: 3.45 },
  SOCIAL_LINKS: { start: 3.0, end: 3.75, step: 0.09, itemDuration: 0.3 },
  PRIMARY_CTA: { start: 3.55, end: 3.95 },
  FOOTER_REVEAL: { start: 3.75, end: 4.1 },
  GUIDES_FADEOUT: { start: 3.85, end: 4.25 },
  TOTAL_DURATION: 4.25,
} as const;

export type ChoreographyStatus =
  | "waiting-fonts"
  | "running"
  | "complete"
  | "reduced";

export type ChoreographyTargetKey =
  | "monogram-d"
  | "portrait"
  | "identity-block"
  | "social-stack"
  | "primary-cta";

export interface MeasuredRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
  centerX: number;
  centerY: number;
}

export interface StageTransformState {
  scale: number;
  y: number;
}

export interface ChoreographyLayoutMetrics {
  viewportWidth: number;
  viewportHeight: number;
  stageRect: MeasuredRect | null;
  stageTransform: StageTransformState;
  targets: Partial<Record<ChoreographyTargetKey, MeasuredRect>>;
}

export interface StagePullbackTarget {
  scale: number;
  y: number;
}

export function toMeasuredRect(rect: DOMRectReadOnly): MeasuredRect {
  return {
    left: rect.left,
    top: rect.top,
    right: rect.right,
    bottom: rect.bottom,
    width: rect.width,
    height: rect.height,
    centerX: rect.left + rect.width / 2,
    centerY: rect.top + rect.height / 2,
  };
}

export function computeStagePullbackTarget(
  metrics: ChoreographyLayoutMetrics,
): StagePullbackTarget {
  const { viewportWidth, viewportHeight, stageRect, stageTransform, targets } =
    metrics;
  const isMobile = viewportWidth < MOBILE_BREAKPOINT_PX;
  const preferredScale = isMobile
    ? MOBILE_ZOOMED_SCALE_CAP
    : DESKTOP_ZOOMED_SCALE;

  const identityBlock = targets["identity-block"];
  if (!identityBlock || !stageRect || identityBlock.width <= 0 || viewportWidth <= 0) {
    return { scale: preferredScale, y: 0 };
  }

  const appliedScale = stageTransform.scale > 0 ? stageTransform.scale : RESTING_STAGE_SCALE;
  const appliedY = stageTransform.y;

  // Recover the Identity Block's unscaled local geometry relative to the stage's origin-center.
  const localCenterX = (identityBlock.centerX - stageRect.centerX) / appliedScale;
  const localCenterY = (identityBlock.centerY - stageRect.centerY) / appliedScale;
  const localWidth = identityBlock.width / appliedScale;
  const localHeight = identityBlock.height / appliedScale;

  const maxHalfSpanX = Math.max(0, viewportWidth / 2 - VIEWPORT_HORIZONTAL_PADDING_PX);
  const unscaledHalfExtentX = Math.abs(localCenterX) + localWidth / 2;
  const fitScaleX =
    unscaledHalfExtentX > 0 ? maxHalfSpanX / unscaledHalfExtentX : preferredScale;

  const rawScale = Math.min(preferredScale, fitScaleX);
  const clampedScale = Math.max(
    RESTING_STAGE_SCALE,
    isMobile ? Math.min(rawScale, MOBILE_ZOOMED_SCALE_CAP) : rawScale,
  );

  // Center the Identity Block vertically in the viewport while avoiding top/bottom clipping.
  const untransformedStageCenterY = stageRect.centerY - appliedY;
  const desiredCenterY = viewportHeight * 0.48;
  const rawY = desiredCenterY - (untransformedStageCenterY + localCenterY * clampedScale);

  const halfHeight = (localHeight * clampedScale) / 2;
  const minY =
    VIEWPORT_VERTICAL_PADDING_PX + halfHeight - (untransformedStageCenterY + localCenterY * clampedScale);
  const maxY =
    viewportHeight - VIEWPORT_VERTICAL_PADDING_PX - halfHeight - (untransformedStageCenterY + localCenterY * clampedScale);

  const clampedY =
    minY <= maxY ? Math.min(Math.max(rawY, minY), maxY) : 0;

  return {
    scale: clampedScale,
    y: clampedY,
  };
}
