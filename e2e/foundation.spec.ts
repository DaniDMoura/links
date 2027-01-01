import { expect, test, type Page } from "@playwright/test";

const GOOGLE_FONTS_CSS_GLOB = "https://fonts.googleapis.com/**";
const GOOGLE_FONTS_BINARY_GLOB = "https://fonts.gstatic.com/**";

async function fulfillGoogleFontsImmediately(page: Page) {
  await page.route(GOOGLE_FONTS_CSS_GLOB, (route) =>
    route.fulfill({ status: 200, contentType: "text/css", body: "" }),
  );
  await page.route(GOOGLE_FONTS_BINARY_GLOB, (route) =>
    route.fulfill({ status: 200, contentType: "font/woff2", body: "" }),
  );
}

async function readTransformMatrix(page: Page, selector: string) {
  return page.locator(selector).evaluate((el) => {
    const raw = getComputedStyle(el).transform;
    if (!raw || raw === "none") {
      return { scaleX: 1, scaleY: 1, translateX: 0, translateY: 0 };
    }
    const matrix = new DOMMatrixReadOnly(raw);
    return {
      scaleX: matrix.a,
      scaleY: matrix.d,
      translateX: matrix.e,
      translateY: matrix.f,
    };
  });
}

test("preloads /picture.jpg cleanly with zero 404 preload requests", async ({
  page,
}) => {
  await fulfillGoogleFontsImmediately(page);

  const notFoundUrls: string[] = [];
  let pictureStatus: number | undefined;

  page.on("response", (res) => {
    const url = new URL(res.url());
    if (res.status() === 404) {
      notFoundUrls.push(url.pathname);
    }
    if (url.pathname === "/picture.jpg") {
      pictureStatus = res.status();
    }
  });

  await page.goto("/", { waitUntil: "networkidle" });

  const preloadHrefs = await page
    .locator('link[rel="preload"][as="image"]')
    .evaluateAll((links) => links.map((link) => link.getAttribute("href")));

  expect(preloadHrefs).toContain("/picture.jpg");
  expect(preloadHrefs).not.toContain("/picture1.jpg");
  expect(pictureStatus).toBe(200);
  expect(notFoundUrls).toEqual([]);
});

test("holds clean #0c0c0c surface while fonts load and starts once ready", async ({
  page,
}) => {
  const delayedFontUrl = "https://fonts.gstatic.com/s/test/instrument-serif.woff2";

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

  const bgColor = await root.evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(bgColor).toBe("rgb(12, 12, 12)");

  const stageOpacityWhileWaiting = await page
    .locator('[data-choreography-stage="true"]')
    .evaluate((el) => Number(getComputedStyle(el).opacity));
  expect(stageOpacityWhileWaiting).toBe(0);

  await page.waitForTimeout(180);
  await expect(root).toHaveAttribute("data-choreography-state", "waiting-fonts");

  releaseFont();

  await expect(root).toHaveAttribute("data-choreography-state", "running", {
    timeout: 400,
  });
});

test("falls back promptly after 500ms timeout when fonts hang", async ({
  page,
}) => {
  const stalledFontUrl = "https://fonts.gstatic.com/s/test/stalled.woff2";

  await page.route(GOOGLE_FONTS_CSS_GLOB, (route) =>
    route.fulfill({
      status: 200,
      contentType: "text/css",
      body: `@font-face { font-family: "Instrument Serif"; font-style: normal; font-weight: 400; src: url("${stalledFontUrl}") format("woff2"); }`,
    }),
  );

  let fontResolved = false;
  await page.route(stalledFontUrl, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 2_500));
    fontResolved = true;
    await route.fulfill({ status: 404, contentType: "font/woff2", body: "" });
  });

  await page.goto("/", { waitUntil: "domcontentloaded" });

  const root = page.locator("[data-choreography-state]");
  await expect(root).toHaveAttribute("data-choreography-state", "waiting-fonts");
  const waitingStartedAt = Date.now();

  await expect(root).toHaveAttribute("data-choreography-state", "running", {
    timeout: 1_200,
  });
  const elapsedMs = Date.now() - waitingStartedAt;

  expect(fontResolved).toBe(false);
  expect(elapsedMs).toBeLessThan(1_100);
});

test("prefers-reduced-motion: reduce lands immediately in settled interactive state", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await fulfillGoogleFontsImmediately(page);

  await page.goto("/", { waitUntil: "domcontentloaded" });

  const root = page.locator("[data-choreography-state]");
  await expect(root).toHaveAttribute("data-choreography-state", "reduced");
  await expect(page.locator('[data-choreography-overlay="true"]')).toHaveCount(0);

  const transform = await readTransformMatrix(
    page,
    '[data-choreography-stage="true"]',
  );
  expect(transform.scaleX).toBeCloseTo(0.9, 2);
  expect(Math.abs(transform.translateY)).toBeLessThanOrEqual(1);

  const stageOpacity = await page
    .locator('[data-choreography-stage="true"]')
    .evaluate((el) => Number(getComputedStyle(el).opacity));
  expect(stageOpacity).toBe(1);

  await expect(page.getByRole("heading", { name: "Danilo Moura" })).toBeVisible();
  await expect(page.getByRole("link", { name: "LinkedIn" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Get in touch" })).toBeVisible();
  await page.getByRole("link", { name: "LinkedIn" }).click({ trial: true });
  await page.getByRole("link", { name: "Get in touch" }).click({ trial: true });
});

test("Stage Pullback starts zoomed on Identity Block and settles to 0.9 on desktop with unobstructed overlay", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await fulfillGoogleFontsImmediately(page);

  await page.goto("/", { waitUntil: "domcontentloaded" });

  const root = page.locator("[data-choreography-state]");
  await expect(root).toHaveAttribute("data-choreography-state", "running");

  const overlay = page.locator('[data-choreography-overlay="true"]');
  await expect(overlay).toHaveCount(1);
  await expect(overlay).toHaveAttribute("aria-hidden", "true");
  const pointerEvents = await overlay.evaluate(
    (el) => getComputedStyle(el).pointerEvents,
  );
  expect(pointerEvents).toBe("none");

  const leadingDText = await page
    .locator('[data-choreography-target="monogram-d"]')
    .innerText();
  expect(leadingDText).toBe("D");

  const headingText = await page
    .getByRole("heading", { name: "Danilo Moura" })
    .innerText();
  expect(headingText).toBe("Danilo Moura");

  const zoomed = await readTransformMatrix(
    page,
    '[data-choreography-stage="true"]',
  );
  expect(zoomed.scaleX).toBeGreaterThan(1.05);

  const identityBox = await page
    .locator('[data-choreography-target="identity-block"]')
    .boundingBox();
  expect(identityBox).not.toBeNull();
  expect(identityBox!.x).toBeGreaterThanOrEqual(0);
  expect(identityBox!.x + identityBox!.width).toBeLessThanOrEqual(1280);

  // Links remain unobstructed by the fixed overlay host
  await page.getByRole("link", { name: "GitHub" }).click({ trial: true });
  await page.getByRole("link", { name: "Get in touch" }).click({ trial: true });

  // After Stage Pullback (2.85–3.45s), stage settles to resting 0.9
  await expect
    .poll(
      async () => {
        const m = await readTransformMatrix(
          page,
          '[data-choreography-stage="true"]',
        );
        return Math.abs(m.scaleX - 0.9) < 0.01 && Math.abs(m.translateY) < 1;
      },
      { timeout: 5_000 },
    )
    .toBe(true);

  const footerBox = await page.locator("footer").boundingBox();
  expect(footerBox).not.toBeNull();
  expect(footerBox!.y + footerBox!.height).toBeLessThanOrEqual(800);
});

test("mobile viewport (<640px) uses h-dvh, gentler zoom without horizontal clipping, and keeps footer visible", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await fulfillGoogleFontsImmediately(page);

  await page.goto("/", { waitUntil: "domcontentloaded" });

  const root = page.locator("[data-choreography-state]");
  await expect(root).toHaveAttribute("data-choreography-state", "running");

  const rootBox = await root.boundingBox();
  expect(rootBox).not.toBeNull();
  expect(rootBox!.height).toBeCloseTo(844, 0);

  const zoomed = await readTransformMatrix(
    page,
    '[data-choreography-stage="true"]',
  );
  expect(zoomed.scaleX).toBeLessThanOrEqual(0.985);
  expect(zoomed.scaleX).toBeGreaterThanOrEqual(0.9);

  const identityBox = await page
    .locator('[data-choreography-target="identity-block"]')
    .boundingBox();
  expect(identityBox).not.toBeNull();
  expect(identityBox!.x).toBeGreaterThanOrEqual(0);
  expect(identityBox!.x + identityBox!.width).toBeLessThanOrEqual(390);

  const hasHorizontalOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(hasHorizontalOverflow).toBe(false);

  const footerBox = await page.locator("footer").boundingBox();
  expect(footerBox).not.toBeNull();
  expect(footerBox!.y + footerBox!.height).toBeLessThanOrEqual(844);

  await page.setViewportSize({ width: 1280, height: 800 });
  await expect
    .poll(async () => {
      const m = await readTransformMatrix(
        page,
        '[data-choreography-stage="true"]',
      );
      return m.scaleX;
    })
    .toBeGreaterThan(1.05);
});

test("replays Entrance Choreography on every page reload", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await fulfillGoogleFontsImmediately(page);

  await page.goto("/", { waitUntil: "domcontentloaded" });
  const root = page.locator("[data-choreography-state]");
  await expect(root).toHaveAttribute("data-choreography-state", "complete", {
    timeout: 6_000,
  });

  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(root).toHaveAttribute("data-choreography-state", "running", {
    timeout: 1_000,
  });

  const zoomedAfterReload = await readTransformMatrix(
    page,
    '[data-choreography-stage="true"]',
  );
  expect(zoomedAfterReload.scaleX).toBeGreaterThan(1.05);
});
