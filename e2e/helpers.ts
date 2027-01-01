import { type Page } from "@playwright/test";

export const GOOGLE_FONTS_CSS_GLOB = "https://fonts.googleapis.com/**";
export const GOOGLE_FONTS_BINARY_GLOB = "https://fonts.gstatic.com/**";

export const EXPECTED_SOCIAL_LINKS = [
  { name: "LinkedIn", href: "https://www.linkedin.com/in/danilosantos-moura/" },
  { name: "X (Twitter)", href: "https://x.com/danilosmoura_" },
  { name: "GitHub", href: "https://github.com/DaniDMoura" },
  { name: "Email", href: "mailto:me@danilomoura.dev.br" },
  { name: "Lattes", href: "https://lattes.cnpq.br/7340361294745560" },
  { name: "Instagram", href: "https://www.instagram.com/danilosmoura_" },
] as const;

export async function fulfillGoogleFontsImmediately(page: Page) {
  await page.route(GOOGLE_FONTS_CSS_GLOB, (route) =>
    route.fulfill({ status: 200, contentType: "text/css", body: "" }),
  );
  await page.route(GOOGLE_FONTS_BINARY_GLOB, (route) =>
    route.fulfill({ status: 200, contentType: "font/woff2", body: "" }),
  );
}

export async function setupDeferredFontGate(
  page: Page,
  fontUrl = "https://fonts.gstatic.com/s/test/instrument-serif.woff2",
) {
  await page.route(GOOGLE_FONTS_CSS_GLOB, (route) =>
    route.fulfill({
      status: 200,
      contentType: "text/css",
      body: `@font-face { font-family: "Instrument Serif"; font-style: normal; font-weight: 400; src: url("${fontUrl}") format("woff2"); }`,
    }),
  );

  let releaseFont!: () => void;
  const fontGate = new Promise<void>((resolve) => {
    releaseFont = resolve;
  });

  await page.route(fontUrl, async (route) => {
    await fontGate;
    await route.fulfill({ status: 404, contentType: "font/woff2", body: "" });
  });

  return { releaseFont };
}
