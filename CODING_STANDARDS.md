# Coding Standards

Review-time judgement calls not already enforced by ESLint or TypeScript.

- **Motion architecture (ADR 0001):** Prefer Framer Motion primitives over ad-hoc `requestAnimationFrame` loops unless imperative per-frame SVG or DOM geometry (`getPointAtLength`, live `getBoundingClientRect`) is required. Keep shared easing and prelude geometry helpers in `src/lib/choreography.ts`, and keep coupled beat timestamps in `CHOREOGRAPHY_TIMING`.
- **Design tokens:** Reference CSS custom properties from `src/index.css` (`var(--color-*)`, `var(--gradient-*)`) instead of duplicating palette or gradient values inside components.
- **Domain vocabulary:** Use the canonical terms defined in `GLOSSARY.md` across identifiers, `data-*` attributes, comments, and tests.
- **E2E assertions:** Assert rendered geometry (`getBoundingClientRect`, `DOMMatrixReadOnly`) and poll observable DOM state (`expect.poll`) rather than matching brittle serialized CSS strings or relying on wall-clock sleeps.
