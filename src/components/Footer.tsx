import { type FC } from "react";

export const Footer: FC = () => (
  <footer className="bg-[var(--color-surface-dark)] text-[var(--color-text-secondary)] pt-2 pb-5 text-[10px] sm:text-xs font-normal tracking-tight">
    <div className="mx-auto flex w-full max-w-2xl scale-90 items-center justify-between origin-center px-[var(--section-padding-x)]">
      <span>© {new Date().getFullYear()} Danilo Moura. Todos os direitos reservados.</span>
      <a href="/privacy.html" className="hover:text-[var(--color-text-primary)] transition-colors">Privacidade</a>
    </div>
  </footer>
);
