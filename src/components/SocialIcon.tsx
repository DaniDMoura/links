import { type FC } from "react";
import {
  StrokeTracedIcon,
  type StrokeTracedIconName,
} from "./StrokeTracedIcon";

interface SocialIconProps {
  name: StrokeTracedIconName;
  size?: number;
  delay?: number;
  duration?: number;
  className?: string;
}

export const SocialIcon: FC<SocialIconProps> = ({
  name,
  size = 18,
  delay,
  duration,
  className,
}) => (
  <StrokeTracedIcon
    name={name}
    size={size}
    delay={delay}
    duration={duration}
    className={className}
  />
);
