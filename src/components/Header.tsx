import { type FC } from "react";

export const Header: FC = () => (
  <header className="bg-[var(--color-surface-dark)] pt-5 text-[var(--color-text-secondary)]">
    <div className="mx-auto flex w-full max-w-2xl scale-90 items-center justify-between origin-center px-[var(--section-padding-x)] text-[10px] sm:text-xs tracking-tight">
      <nav aria-label="Domínios" className="flex items-center gap-2 whitespace-nowrap">
        <a href="https://danilomoura.me" className="transition-colors hover:text-white">
          danilomoura.me
        </a>
        <span aria-hidden="true">·</span>
        <a href="https://danilomoura.dev.br" className="transition-colors hover:text-white">
          danilomoura.dev.br
        </a>
      </nav>
      <span className="inline-flex items-center gap-1 whitespace-nowrap">
        Brasil <span aria-hidden="true">🇧🇷</span>
      </span>
    </div>
  </header>
);
