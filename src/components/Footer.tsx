import { type FC } from "react";
import { motion } from "framer-motion";
import { WireframeReveal } from "./WireframeReveal";
import { useChoreography } from "../hooks/useChoreography";
import { CHOREOGRAPHY_TIMING, STAGE_EASE } from "../lib/choreography";

const FOOTER_START = CHOREOGRAPHY_TIMING.FOOTER_REVEAL.start; // 3.75

const FooterSeparator: FC<{ delay: number; className?: string }> = ({
  delay,
  className,
}) => {
  const { reducedMotion, status } = useChoreography();
  const isSettled = reducedMotion || status === "complete";
  const isWaiting = status === "waiting-fonts" && !reducedMotion;

  if (isSettled) {
    return (
      <span aria-hidden="true" className={className}>
        ·
      </span>
    );
  }

  return (
    <motion.span
      aria-hidden="true"
      className={className}
      initial={{ opacity: 0 }}
      animate={{ opacity: isWaiting ? 0 : 1 }}
      transition={
        isWaiting
          ? { duration: 0 }
          : { delay, duration: 0.14, ease: STAGE_EASE }
      }
    >
      ·
    </motion.span>
  );
};

export const Footer: FC = () => {
  const copyrightText = `© ${new Date().getFullYear()} Danilo Moura. All rights reserved.`;

  return (
    <footer className="bg-[var(--color-surface-dark)] text-[var(--color-text-secondary)] pt-2 pb-5 text-[10px] sm:text-xs font-normal tracking-tight">
      <div className="mx-auto flex w-full max-w-2xl scale-90 flex-col items-center gap-2 origin-center px-[var(--section-padding-x)] md:flex-row md:justify-between">
        <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center whitespace-normal sm:whitespace-nowrap">
          <WireframeReveal
            mode="fine-stroke"
            as="span"
            delay={FOOTER_START}
            duration={0.24}
          >
            {copyrightText}
          </WireframeReveal>
          <FooterSeparator
            delay={FOOTER_START + 0.06}
            className="text-[var(--color-text-secondary)]/40"
          />
          <a
            href="/privacy.html"
            className="hover:text-[var(--color-text-primary)] transition-colors"
          >
            <WireframeReveal
              mode="fine-stroke"
              as="span"
              delay={FOOTER_START + 0.07}
              duration={0.22}
            >
              Privacy
            </WireframeReveal>
          </a>
        </div>
        <nav
          aria-label="Domains"
          className="flex w-full flex-wrap items-center justify-center gap-2 whitespace-normal md:w-auto md:flex-nowrap md:justify-around md:whitespace-nowrap"
        >
          <a
            href="https://danilomoura.me"
            className="transition-colors hover:text-white"
          >
            <WireframeReveal
              mode="fine-stroke"
              as="span"
              delay={FOOTER_START + 0.11}
              duration={0.22}
            >
              danilomoura.me
            </WireframeReveal>
          </a>
          <FooterSeparator delay={FOOTER_START + 0.12} />
          <a
            href="https://danilomoura.dev.br"
            className="transition-colors hover:text-white"
          >
            <WireframeReveal
              mode="fine-stroke"
              as="span"
              delay={FOOTER_START + 0.13}
              duration={0.22}
            >
              danilomoura.dev.br
            </WireframeReveal>
          </a>
        </nav>
      </div>
    </footer>
  );
};
