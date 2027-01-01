import { type FC, type ReactNode } from "react";
import { useChoreography } from "../hooks/useChoreography";
import { DraftingGuides } from "./DraftingGuides";
import { MonogramPrelude } from "./MonogramPrelude";

interface ChoreographyOverlayProps {
  children?: ReactNode;
}

export const ChoreographyOverlay: FC<ChoreographyOverlayProps> = ({
  children,
}) => {
  const { status, reducedMotion, metrics } = useChoreography();

  if (reducedMotion || status === "waiting-fonts") {
    return null;
  }

  const width = metrics.viewportWidth || 1;
  const height = metrics.viewportHeight || 1;

  return (
    <div
      data-choreography-overlay="true"
      aria-hidden="true"
      className="fixed inset-0 z-30 pointer-events-none select-none overflow-hidden"
    >
      <svg
        width="100%"
        height="100%"
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        className="block w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <DraftingGuides />
        {children}
      </svg>
      <MonogramPrelude />
    </div>
  );
};
