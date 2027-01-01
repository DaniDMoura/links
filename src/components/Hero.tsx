import { type FC } from "react";
import { motion } from "framer-motion";
import { Section } from "./Section";
import { Button } from "./Button";
import { SocialLink } from "./SocialLink";
import {
  EnvelopeClosedIcon,
  GitHubLogoIcon,
  InstagramLogoIcon,
  LinkedInLogoIcon,
} from "@radix-ui/react-icons";
import { LattesIcon } from "./LattesIcon";
import { SocialIcon } from "./SocialIcon";
import { useChoreography } from "../hooks/useChoreography";

const SOCIAL_LINKS = [
  {
    href: "https://www.linkedin.com/in/danilosantos-moura/",
    label: "LinkedIn",
    icon: <LinkedInLogoIcon width={18} height={18} className="text-current icon-appearance" />,
  },
  {
    href: "https://x.com/danilosmoura_",
    label: "X (Twitter)",
    icon: <SocialIcon name="x" size={15.25} />,
  },
  {
    href: "https://github.com/DaniDMoura",
    label: "GitHub",
    icon: <GitHubLogoIcon width={18} height={18} className="text-current icon-appearance" />,
  },
  {
    href: "mailto:me@danilomoura.dev.br",
    label: "Email",
    icon: <EnvelopeClosedIcon width={18} height={18} className="text-current icon-appearance" />,
  },
  {
    href: "https://lattes.cnpq.br/7340361294745560",
    label: "Lattes",
    icon: <LattesIcon width={18} height={18} className="text-current icon-appearance" />,
  },
  {
    href: "https://www.instagram.com/danilosmoura_",
    label: "Instagram",
    icon: <InstagramLogoIcon width={18} height={18} className="text-current icon-appearance" />,
  },
] as const;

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
            <img
              src="/picture.jpg"
              alt="Danilo Moura"
              className="w-full h-full object-cover rounded-none ring-[1px] ring-white/15"
              style={{ objectPosition: "center 60%" }}
            />
          </div>
          <div>
            <h1 className="font-serif text-[2.125rem] sm:text-[2.375rem] md:text-[3rem] font-normal tracking-normal gradient-text hero-title">
              <motion.span
                ref={registerTarget("monogram-d")}
                data-choreography-target="monogram-d"
                className="gradient-text"
                initial={{ opacity: reducedMotion ? 1 : 0 }}
                animate={{ opacity: isWaitingFonts ? 0 : 1 }}
                transition={
                  isSettled || isWaitingFonts
                    ? { duration: 0 }
                    : { delay: 1.9, duration: 0.1, ease: "easeOut" }
                }
              >
                D
              </motion.span>
              anilo Moura
            </h1>
            <p className="mt-0.5 text-[var(--color-text-secondary)] text-xs sm:text-[0.8125rem] font-normal tracking-tight">
              Software Engineer & Student
            </p>
          </div>
        </div>
        <div
          ref={registerTarget("social-stack")}
          data-choreography-target="social-stack"
          className="mt-5 flex flex-col gap-2"
        >
          {SOCIAL_LINKS.map(({ href, label, icon }) => (
            <div key={label} className="w-full">
              <SocialLink href={href} label={label} icon={icon} className="w-full" />
            </div>
          ))}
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
          >
            Get in touch
          </Button>
        </div>
      </div>
    </Section>
  );
};
