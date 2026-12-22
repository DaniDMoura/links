import { type FC } from "react";

export const Footer: FC = () => (
  <footer className="bg-[var(--color-surface-dark)] text-[var(--color-text-secondary)] pt-2 pb-5 text-[10px] sm:text-xs font-normal tracking-tight">
    <div className="mx-auto flex w-full max-w-2xl scale-90 flex-col items-center gap-2 origin-center px-[var(--section-padding-x)] md:flex-row md:justify-between">
      <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center whitespace-normal sm:whitespace-nowrap">
        <span>© {new Date().getFullYear()} Danilo Moura. All rights reserved.</span>
        <span aria-hidden="true" className="text-[var(--color-text-secondary)]/40">·</span>
        <a href="/privacy.html" className="hover:text-[var(--color-text-primary)] transition-colors">Privacy</a>
      </div>
      <nav aria-label="Domains" className="flex w-full flex-wrap items-center justify-center gap-2 whitespace-normal md:w-auto md:flex-nowrap md:justify-around md:whitespace-nowrap">
        <a href="https://danilomoura.me" className="transition-colors hover:text-white">
          danilomoura.me
        </a>
        <span aria-hidden="true">·</span>
        <a href="https://danilomoura.dev.br" className="transition-colors hover:text-white">
          danilomoura.dev.br
        </a>
      </nav>
    </div>
  </footer>
);
