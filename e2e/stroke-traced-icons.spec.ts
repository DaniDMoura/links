import { expect, test, type Page } from "@playwright/test";

const GOOGLE_FONTS_CSS_GLOB = "https://fonts.googleapis.com/**";
const GOOGLE_FONTS_BINARY_GLOB = "https://fonts.gstatic.com/**";

const EXPECTED_SOCIAL_LINKS = [
  {
    name: "LinkedIn",
    href: "https://www.linkedin.com/in/danilosantos-moura/",
  },
  {
    name: "X (Twitter)",
    href: "https://x.com/danilosmoura_",
  },
  {
    name: "GitHub",
    href: "https://github.com/DaniDMoura",
  },
  {
    name: "Email",
    href: "mailto:me@danilomoura.dev.br",
  },
  {
    name: "Lattes",
    href: "https://lattes.cnpq.br/7340361294745560",
  },
  {
    name: "Instagram",
    href: "https://www.instagram.com/danilosmoura_",
  },
] as const;

const VECTOR_PRIMITIVE_SELECTOR = "path, rect, circle, polygon, polyline, line, ellipse";

async function fulfillGoogleFontsImmediately(page: Page) {
  await page.route(GOOGLE_FONTS_CSS_GLOB, (route) =>
    route.fulfill({ status: 200, contentType: "text/css", body: "" }),
  );
  await page.route(GOOGLE_FONTS_BINARY_GLOB, (route) =>
    route.fulfill({ status: 200, contentType: "font/woff2", body: "" }),
  );
}

test("all six Social Links render unified 1px stroked decorative icons with exact semantics", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await fulfillGoogleFontsImmediately(page);

  await page.goto("/", { waitUntil: "domcontentloaded" });

  for (const { name, href } of EXPECTED_SOCIAL_LINKS) {
    const link = page.getByRole("link", { name, exact: true });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", href);

    const svg = link.locator("svg");
    await expect(svg).toHaveCount(1);
    await expect(svg).toHaveAttribute("aria-hidden", "true");
    await expect(svg).toHaveAttribute("focusable", "false");

    const primitives = await svg
      .locator(VECTOR_PRIMITIVE_SELECTOR)
      .evaluateAll((els) =>
        els.map((el) => {
          const style = getComputedStyle(el);
          return {
            tag: el.tagName.toLowerCase(),
            fillAttr: el.getAttribute("fill"),
            strokeAttr: el.getAttribute("stroke"),
            fill: style.fill,
            stroke: style.stroke,
            strokeWidth: style.strokeWidth,
            vectorEffect: style.vectorEffect,
            strokeLinecap: style.strokeLinecap,
            strokeLinejoin: style.strokeLinejoin,
            opacity: Number(style.opacity),
            strokeDashoffset: style.strokeDashoffset,
            strokeDasharray: style.strokeDasharray,
          };
        }),
      );

    expect(primitives.length, `${name} should contain vector primitives`).toBeGreaterThan(0);

    for (const p of primitives) {
      expect(p.fill, `${name} <${p.tag}> must be hollow (fill="none")`).toBe("none");
      expect(p.fillAttr, `${name} <${p.tag}> fill attribute must be "none"`).toBe("none");
      expect(p.stroke, `${name} <${p.tag}> must have a visible stroke`).not.toBe("none");
      expect(p.strokeWidth, `${name} <${p.tag}> stroke-width`).toBe("1px");
      expect(p.vectorEffect, `${name} <${p.tag}> vector-effect`).toBe("non-scaling-stroke");
      expect(p.strokeLinecap, `${name} <${p.tag}> stroke-linecap`).toBe("butt");
      expect(p.strokeLinejoin, `${name} <${p.tag}> stroke-linejoin`).toBe("miter");
      expect(p.opacity, `${name} <${p.tag}> reduced-motion opacity`).toBe(1);
      expect(
        parseFloat(p.strokeDashoffset || "0"),
        `${name} <${p.tag}> reduced-motion should be fully drawn`,
      ).toBe(0);
    }
  }

  // X icon must be a hollow stroked double-ribbon outline (not a single filled polygon)
  const xSvg = page.getByRole("link", { name: "X (Twitter)", exact: true }).locator("svg");
  await expect(xSvg.locator("polygon")).toHaveCount(0);
  await expect(xSvg.locator("path")).toHaveCount(2);

  // Lattes icon must preserve the exact official 3-shape CNPq Lattes emblem viewBox & transform
  const lattesSvg = page.getByRole("link", { name: "Lattes", exact: true }).locator("svg");
  await expect(lattesSvg).toHaveAttribute("viewBox", "0 0 433 523");
  await expect(lattesSvg.locator("g")).toHaveAttribute(
    "transform",
    "translate(-80.59 -32.26)",
  );
  const lattesPaths = lattesSvg.locator("path");
  await expect(lattesPaths).toHaveCount(3);
  const firstLattesD = await lattesPaths.nth(0).getAttribute("d");
  expect(firstLattesD?.startsWith("M513.12,305")).toBe(true);
});

test("Stroke-Traced Icons hold undrawn while waiting for fonts", async ({ page }) => {
  const delayedFontUrl = "https://fonts.gstatic.com/s/test/stroke-icons.woff2";
  await page.route(GOOGLE_FONTS_CSS_GLOB, (route) =>
    route.fulfill({
      status: 200,
      contentType: "text/css",
      body: `@font-face { font-family: "Instrument Serif"; font-style: normal; font-weight: 400; src: url("${delayedFontUrl}") format("woff2"); }`,
    }),
  );

  let releaseFont!: () => void;
  const fontGate = new Promise<void>((resolve) => {
    releaseFont = resolve;
  });
  await page.route(delayedFontUrl, async (route) => {
    await fontGate;
    await route.fulfill({ status: 404, contentType: "font/woff2", body: "" });
  });

  await page.goto("/", { waitUntil: "domcontentloaded" });
  const root = page.locator("[data-choreography-state]");
  await expect(root).toHaveAttribute("data-choreography-state", "waiting-fonts");

  const waitingOpacities = await page
    .locator('[data-choreography-target="social-stack"] svg')
    .locator(VECTOR_PRIMITIVE_SELECTOR)
    .evaluateAll((els) => els.map((el) => Number(getComputedStyle(el).opacity)));

  expect(waitingOpacities.length).toBeGreaterThan(0);
  expect(waitingOpacities.every((o) => o === 0)).toBe(true);

  releaseFont();
});

test("Stroke-Traced Icons trace via pathLength during 3.00–3.75s and settle fully drawn after 3.9s", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await fulfillGoogleFontsImmediately(page);

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("[data-choreography-state]")).toHaveAttribute(
    "data-choreography-state",
    "running",
  );

  // Sample during Phase 4 Social Links stagger window (3.00–3.75s)
  const sawInProgressStroke = await page.evaluate(async () => {
    const start = performance.now();
    const deadline = start + 3_900;

    while (performance.now() < deadline) {
      const els = Array.from(
        document.querySelectorAll(
          '[data-choreography-target="social-stack"] svg path, [data-choreography-target="social-stack"] svg rect, [data-choreography-target="social-stack"] svg circle',
        ),
      );
      const anyMidTrace = els.some((el) => {
        const s = getComputedStyle(el);
        const opacity = Number(s.opacity);
        const dashOffset = parseFloat(s.strokeDashoffset || "0");
        const firstDash = parseFloat((s.strokeDasharray || "").split(/[\s,]+/)[0] || "NaN");
        const dashArrayMidTrace =
          !Number.isNaN(firstDash) && firstDash > 0.01 && firstDash < 0.99;
        const dashOffsetMidTrace = dashOffset > 0.01 && dashOffset < 0.99;
        return (dashArrayMidTrace || dashOffsetMidTrace) && opacity > 0;
      });
      if (anyMidTrace) {
        return true;
      }
      await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
    }
    return false;
  });

  expect(sawInProgressStroke).toBe(true);

  // After 3.9s (Wait until at least 4.0s from running start), every primitive settles fully drawn
  await expect
    .poll(
      async () => {
        const states = await page
          .locator('[data-choreography-target="social-stack"] svg')
          .locator(VECTOR_PRIMITIVE_SELECTOR)
          .evaluateAll((els) =>
            els.map((el) => {
              const s = getComputedStyle(el);
              const firstDash = parseFloat((s.strokeDasharray || "").split(/[\s,]+/)[0] || "1");
              return {
                opacity: Number(s.opacity),
                dashOffset: parseFloat(s.strokeDashoffset || "0"),
                firstDash,
              };
            }),
          );
        return (
          states.length > 0 &&
          states.every(
            (st) =>
              st.opacity === 1 &&
              Math.abs(st.dashOffset) < 0.001 &&
              st.firstDash >= 0.999,
          )
        );
      },
      { timeout: 3_000 },
    )
    .toBe(true);
});
