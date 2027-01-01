import { createContext, useContext } from "react";
import type {
  ChoreographyLayoutMetrics,
  ChoreographyStatus,
  ChoreographyTargetKey,
  StageTransformState,
} from "../lib/choreography";

export interface ChoreographyContextValue {
  status: ChoreographyStatus;
  isReady: boolean;
  reducedMotion: boolean;
  isPullingBack: boolean;
  isComplete: boolean;
  startedAt: number | null;
  metrics: ChoreographyLayoutMetrics;
  registerTarget: (key: ChoreographyTargetKey) => (el: HTMLElement | null) => void;
  registerStage: (el: HTMLElement | null) => void;
  reportStageTransform: (transform: StageTransformState) => void;
  measureNow: () => void;
}

export const ChoreographyContext = createContext<ChoreographyContextValue | null>(
  null,
);

export function useChoreography(): ChoreographyContextValue {
  const ctx = useContext(ChoreographyContext);
  if (!ctx) {
    throw new Error("useChoreography must be used within a ChoreographyProvider");
  }
  return ctx;
}
