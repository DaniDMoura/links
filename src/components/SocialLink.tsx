import { type FC } from "react";
import { Button } from "./Button";
import { WireframeReveal } from "./WireframeReveal";

interface SocialLinkProps {
  href: string;
  label: string;
  icon: React.ReactNode;
  className?: string;
  revealDelay?: number;
  revealDuration?: number;
}

export const SocialLink: FC<SocialLinkProps> = ({
  href,
  label,
  icon,
  className = "",
  revealDelay,
  revealDuration,
}) => (
  <Button
    as="a"
    href={href}
    target="_blank"
    rel="noopener noreferrer"
    variant="secondary"
    className={`w-56 min-h-10 py-2.5 text-xs ${className}`.trim()}
    icon={icon}
    revealDelay={revealDelay}
    revealDuration={revealDuration}
  >
    {revealDelay !== undefined && revealDuration !== undefined ? (
      <WireframeReveal
        mode="fine-stroke"
        as="span"
        delay={revealDelay}
        duration={revealDuration}
      >
        {label}
      </WireframeReveal>
    ) : (
      label
    )}
  </Button>
);
