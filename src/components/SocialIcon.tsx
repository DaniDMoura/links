import { type FC, type ReactNode } from "react";

type SocialIconName = "linkedin" | "instagram" | "x" | "lattes" | "github" | "email";

interface SocialIconProps {
  name: SocialIconName;
  size?: number;
}

const iconPaths: Record<SocialIconName, ReactNode> = {
  linkedin: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <circle cx="7.5" cy="8" r="1" fill="currentColor" stroke="none" />
      <path d="M7.5 11v5.5M11 16.5V11m0 2.3c0-3.1 5-3.3 5 0v3.2" />
    </>
  ),
  instagram: (
    <>
      <rect x="3.5" y="3.5" width="17" height="17" rx="4.5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="0.8" fill="currentColor" stroke="none" />
    </>
  ),
  x: (
    <path
      d="M18.901 1.153h3.68l-8.04 9.19 9.46 12.504h-7.406l-5.8-7.584-6.634 7.584h-3.68l8.6-9.83L.0 1.153h7.594l5.242 6.932zm-1.29 19.49h2.039L6.486 3.243h-2.19z"
      fill="currentColor"
      stroke="none"
    />
  ),
  lattes: (
    <>
      <path d="M12 6.5c-2.1-1.8-5.6-2.1-8.5-1.2v12c3-1 6.4-.7 8.5 1.2 2.1-1.9 5.5-2.2 8.5-1.2v-12c-2.9-.9-6.4-.6-8.5 1.2Z" />
      <path d="M12 6.5v12M6.5 9.5c1.6-.4 3.1-.2 4.2.4m6.8-.4c-1.6-.4-3.1-.2-4.2.4" />
    </>
  ),
  github: (
    <>
      <path d="m7 5-3 1-1 5a9 9 0 1 0 18 0l-1-5-3-1-2 2a9 9 0 0 0-6 0L7 5Z" />
      <path d="M9 14v.1m6-.1v.1M9.5 17c1.5 1 3.5 1 5 0" />
    </>
  ),
  email: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="1" />
      <path d="m4 7 8 6 8-6" />
    </>
  ),
};

export const SocialIcon: FC<SocialIconProps> = ({ name, size = 18 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    className="text-current icon-appearance"
    aria-hidden="true"
    focusable="false"
  >
    {iconPaths[name]}
  </svg>
);
