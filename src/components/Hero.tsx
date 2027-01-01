import { type FC } from "react";
import { motion } from "framer-motion";
import { Section } from "./Section";
import { Button } from "./Button";
import { SocialLink } from "./SocialLink";
import { StrokeTracedIcon, type StrokeTracedIconName } from "./StrokeTracedIcon";
import { WireframeReveal } from "./WireframeReveal";
import { useChoreography } from "../hooks/useChoreography";
import { CHOREOGRAPHY_TIMING } from "../lib/choreography";

const SOCIAL_LINKS: ReadonlyArray<{
  href: string;
  label: string;
  iconName: StrokeTracedIconName;
  iconSize?: number;
}> = [
  {
    href: "https://www.linkedin.com/in/danilosantos-moura/",
    label: "LinkedIn",
    iconName: "linkedin",
  },
  {
    href: "https://x.com/danilosmoura_",
    label: "X (Twitter)",
    iconName: "x",
    iconSize: 15.25,
  },
  {
    href: "https://github.com/DaniDMoura",
    label: "GitHub",
    iconName: "github",
  },
  {
    href: "mailto:me@danilomoura.dev.br",
    label: "Email",
    iconName: "email",
  },
  {
    href: "https://lattes.cnpq.br/7340361294745560",
    label: "Lattes",
    iconName: "lattes",
  },
  {
    href: "https://www.instagram.com/danilosmoura_",
    label: "Instagram",
    iconName: "instagram",
  },
];

export const Hero: FC = () => {
  const { registerTarget, status, reducedMotion } = useChoreography();
  const isWaitingFonts = status === "waiting-fonts";
  const isSettled = reducedMotion || status === "complete";

  return (
    <Section variant="dark" className="relative flex-1 min-h-0 flex flex-col">
      <div
        className="absolute inset-0 z-0 pointer-events-none"
        style={{ background: "var(--gradient-aurora-overlay)" }}
        aria-hidden
      />
      <div className="relative z-10 flex flex-col justify-center flex-1 min-h-0 px-[var(--section-padding-x)] py-6 max-w-2xl mx-auto w-full">
        {/* Identity Block */}
        <div
          ref={registerTarget("identity-block")}
          data-choreography-target="identity-block"
          className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4"
        >
          <div
            ref={registerTarget("portrait")}
            data-choreography-target="portrait"
            className="shrink-0 relative top-1 w-28 h-28 sm:w-[8.25rem] sm:h-[8.25rem]"
          >
            <WireframeReveal
              mode="frame-curtain"
              frameDelay={CHOREOGRAPHY_TIMING.PORTRAIT_FRAME.start}
              frameDuration={
                CHOREOGRAPHY_TIMING.PORTRAIT_FRAME.end -
                CHOREOGRAPHY_TIMING.PORTRAIT_FRAME.start
              }
              wipeDelay={CHOREOGRAPHY_TIMING.PORTRAIT_WIPE.start}
              wipeDuration={
                CHOREOGRAPHY_TIMING.PORTRAIT_WIPE.end -
                CHOREOGRAPHY_TIMING.PORTRAIT_WIPE.start
              }
              className="w-full h-full"
            >
              <img
                src="/picture.jpg"
                alt="Danilo Moura"
                className="w-full h-full object-cover rounded-none ring-[1px] ring-white/15"
                style={{ objectPosition: "center 60%" }}
              />
            </WireframeReveal>
          </div>
          <div>
            <h1
              ref={registerTarget("identity-heading")}
              data-choreography-target="identity-heading"
              className="font-serif text-[2.125rem] sm:text-[2.375rem] md:text-[3rem] font-normal tracking-normal gradient-text hero-title"
            >
              <motion.span
                ref={registerTarget("monogram-d")}
                data-choreography-target="monogram-d"
                className="gradient-text"
                initial={{ opacity: reducedMotion ? 1 : 0 }}
                animate={{ opacity: isWaitingFonts ? 0 : 1 }}
                transition={
                  isSettled || isWaitingFonts
                    ? { duration: 0 }
                    : {
                        delay: CHOREOGRAPHY_TIMING.MONOGRAM_HANDOFF.crossfadeStart,
                        duration: 0.1,
                        ease: "easeOut",
                      }
                }
              >
                D
              </motion.span>
              <WireframeReveal
                mode="ink-wave"
                as="span"
                delay={CHOREOGRAPHY_TIMING.HEADING_REVEAL.start}
                duration={
                  CHOREOGRAPHY_TIMING.HEADING_REVEAL.end -
                  CHOREOGRAPHY_TIMING.HEADING_REVEAL.start
                }
                textClassName="gradient-text"
              >
                anilo Moura
              </WireframeReveal>
            </h1>
            <p
              ref={registerTarget("identity-subtitle")}
              data-choreography-target="identity-subtitle"
              className="mt-0.5 text-[var(--color-text-secondary)] text-xs sm:text-[0.8125rem] font-normal tracking-tight"
            >
              <WireframeReveal
                mode="ink-wave"
                as="span"
                delay={CHOREOGRAPHY_TIMING.SUBTITLE_REVEAL.start}
                duration={
                  CHOREOGRAPHY_TIMING.SUBTITLE_REVEAL.end -
                  CHOREOGRAPHY_TIMING.SUBTITLE_REVEAL.start
                }
              >
                Software Engineer & Student
              </WireframeReveal>
            </p>
          </div>
        </div>
        <div
          ref={registerTarget("social-stack")}
          data-choreography-target="social-stack"
          className="mt-5 flex flex-col gap-2"
        >
          {SOCIAL_LINKS.map(({ href, label, iconName, iconSize }, index) => {
            const delay =
              CHOREOGRAPHY_TIMING.SOCIAL_LINKS.start +
              index * CHOREOGRAPHY_TIMING.SOCIAL_LINKS.step;
            const duration = CHOREOGRAPHY_TIMING.SOCIAL_LINKS.itemDuration;

            return (
              <div key={label} className="w-full">
                <SocialLink
                  href={href}
                  label={label}
                  revealDelay={delay}
                  revealDuration={duration}
                  icon={
                    <StrokeTracedIcon
                      name={iconName}
                      size={iconSize}
                      delay={delay}
                      duration={duration}
                    />
                  }
                  className="w-full"
                />
              </div>
            );
          })}
        </div>
        <div
          ref={registerTarget("primary-cta")}
          data-choreography-target="primary-cta"
          className="mt-5"
        >
          <Button
            as="a"
            href="mailto:me@danilomoura.dev.br"
            variant="primary"
            className="h-10 px-5 text-xs"
            revealDelay={CHOREOGRAPHY_TIMING.PRIMARY_CTA.start}
            revealDuration={
              CHOREOGRAPHY_TIMING.PRIMARY_CTA.end -
              CHOREOGRAPHY_TIMING.PRIMARY_CTA.start
            }
          >
            Get in touch
          </Button>
        </div>
      </div>
    </Section>
  );
};
