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

interface LineCoords {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

interface Snapshot {
  guides: Record<string, LineCoords>;
  bounds: {
    viewportWidth: number;
    viewportHeight: number;
    portrait: Rect | null;
    identity: Rect | null;
    social: Rect | null;
    cta: Rect | null;
  };
}

async function readGuidesAndBounds(page: Page): Promise<Snapshot> {
  return page.evaluate(() => {
    const readRect = (selector: string): Rect | null => {
      const el = document.querySelector<HTMLElement>(selector);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        left: r.left,
        top: r.top,
        right: r.right,
        bottom: r.bottom,
        width: r.width,
        height: r.height,
      };
    };

    const guides: Record<string, LineCoords> = {};
    document
      .querySelectorAll<SVGLineElement>(
        '[data-choreography-guides="true"] line[data-guide-anchor]',
      )
      .forEach((line) => {
        const anchor = line.getAttribute("data-guide-anchor");
        if (!anchor) return;
        guides[anchor] = {
          x1: Number(line.getAttribute("x1")),
          y1: Number(line.getAttribute("y1")),
          x2: Number(line.getAttribute("x2")),
          y2: Number(line.getAttribute("y2")),
        };
      });

    return {
      guides,
      bounds: {
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        portrait: readRect('[data-choreography-target="portrait"]'),
        identity: readRect('[data-choreography-target="identity-block"]'),
        social: readRect('[data-choreography-target="social-stack"]'),
        cta: readRect('[data-choreography-target="primary-cta"]'),
      },
    };
  });
}

function assertGuidesMatchBounds(snapshot: Snapshot, tolerance = 4) {
  const { guides, bounds } = snapshot;
  const { viewportWidth: vw, viewportHeight: vh, portrait, identity, social, cta } =
    bounds;
  expect(portrait).not.toBeNull();
  expect(identity).not.toBeNull();
  expect(social).not.toBeNull();
  expect(cta).not.toBeNull();

  const checkHorizontal = (name: string, expectedY: number) => {
    const line = guides[name];
    expect(line, `missing horizontal guide ${name}`).toBeDefined();
    expect(Math.abs(line.x1 - 0)).toBeLessThanOrEqual(tolerance);
    expect(Math.abs(line.x2 - vw)).toBeLessThanOrEqual(tolerance);
    expect(Math.abs(line.y1 - expectedY)).toBeLessThanOrEqual(tolerance);
    expect(Math.abs(line.y2 - expectedY)).toBeLessThanOrEqual(tolerance);
  };

  const checkVertical = (name: string, expectedX: number) => {
    const line = guides[name];
    expect(line, `missing vertical guide ${name}`).toBeDefined();
    expect(Math.abs(line.y1 - 0)).toBeLessThanOrEqual(tolerance);
    expect(Math.abs(line.y2 - vh)).toBeLessThanOrEqual(tolerance);
    expect(Math.abs(line.x1 - expectedX)).toBeLessThanOrEqual(tolerance);
    expect(Math.abs(line.x2 - expectedX)).toBeLessThanOrEqual(tolerance);
  };

  const checkDiag = (
    name: string,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
  ) => {
    const line = guides[name];
    expect(line, `missing diagonal guide ${name}`).toBeDefined();
    expect(Math.abs(line.x1 - x1)).toBeLessThanOrEqual(tolerance);
    expect(Math.abs(line.y1 - y1)).toBeLessThanOrEqual(tolerance);
    expect(Math.abs(line.x2 - x2)).toBeLessThanOrEqual(tolerance);
    expect(Math.abs(line.y2 - y2)).toBeLessThanOrEqual(tolerance);
  };

  checkHorizontal("portrait-top", portrait!.top);
  checkHorizontal("portrait-bottom", portrait!.bottom);
  checkHorizontal("identity-top", identity!.top);
  checkHorizontal("identity-bottom", identity!.bottom);
  checkHorizontal("social-top", social!.top);
  checkHorizontal("social-bottom", social!.bottom);
  checkHorizontal("cta-top", cta!.top);
  checkHorizontal("cta-bottom", cta!.bottom);

  checkVertical("portrait-left", portrait!.left);
  checkVertical("portrait-right", portrait!.right);
  checkVertical("identity-left", identity!.left);
  checkVertical("social-left", social!.left);
  checkVertical("social-right", social!.right);
  checkVertical("viewport-center-x", vw / 2);

  checkDiag("viewport-diag-1", 0, 0, vw, vh);
  checkDiag("viewport-diag-2", vw, 0, 0, vh);
  checkDiag(
    "portrait-diag-1",
    portrait!.left,
    portrait!.top,
    portrait!.right,
    portrait!.bottom,
  );
  checkDiag(
    "portrait-diag-2",
    portrait!.right,
    portrait!.top,
    portrait!.left,
    portrait!.bottom,
  );
}

test("Drafting Guides expand around 1.5s, align to desktop DOM bounds, allow pointer pass-through, and fade to 0 after 4.25s", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await fulfillGoogleFontsImmediately(page);

  await page.goto("/", { waitUntil: "domcontentloaded" });
  const root = page.locator("[data-choreography-state]");
  await expect(root).toHaveAttribute("data-choreography-state", "running");

  const guides = page.locator('[data-choreography-guides="true"]');
  await expect(guides).toHaveCount(1);
  await expect(guides).toHaveAttribute("aria-hidden", "true");
  expect(
    await guides.evaluate((el) => getComputedStyle(el).pointerEvents),
  ).toBe("none");

  // Inactive before Phase 2 (1.45s)
  await expect(guides).toHaveAttribute("data-guides-active", "false");
  expect(
    await guides.evaluate((el) => Number(getComputedStyle(el).opacity)),
  ).toBe(0);

  // Activates and expands around 1.5s
  await expect(guides).toHaveAttribute("data-guides-active", "true", {
    timeout: 2_200,
  });

  await expect
    .poll(
      async () =>
        guides.evaluate((el) => Number(getComputedStyle(el).opacity)),
      { timeout: 1_000 },
    )
    .toBeGreaterThan(0.5);

  // Clip rect reaches full viewport dimensions by end of expansion (2.0s)
  await expect
    .poll(
      async () =>
        page.evaluate(() => {
          const rect = document.querySelector<SVGRectElement>(
            '[data-choreography-overlay="true"] clipPath rect',
          );
          if (!rect) return null;
          return {
            width: Number(rect.getAttribute("width")),
            height: Number(rect.getAttribute("height")),
          };
        }),
      { timeout: 1_200 },
    )
    .toEqual({ width: 1280, height: 800 });

  // Monochrome white 1px hairline stroke (~0.15-0.20 opacity)
  const strokeMeta = await guides
    .locator('line[data-guide-anchor="portrait-top"]')
    .evaluate((el) => {
      const style = getComputedStyle(el);
      return {
        stroke: style.stroke,
        strokeWidth: style.strokeWidth,
        vectorEffect: el.getAttribute("vector-effect"),
      };
    });
  const rgbaMatch = strokeMeta.stroke.match(
    /^rgba\(\s*255,\s*255,\s*255,\s*([\d.]+)\s*\)$/,
  );
  expect(rgbaMatch, `unexpected stroke color: ${strokeMeta.stroke}`).not.toBeNull();
  const alpha = Number(rgbaMatch![1]);
  expect(alpha).toBeGreaterThanOrEqual(0.15);
  expect(alpha).toBeLessThanOrEqual(0.2);
  expect(parseFloat(strokeMeta.strokeWidth)).toBeCloseTo(1, 1);
  expect(strokeMeta.vectorEffect).toBe("non-scaling-stroke");

  // Coordinates align within <= 4px of live DOM bounds
  assertGuidesMatchBounds(await readGuidesAndBounds(page), 4);

  // Verify guides stay aligned and unobstructed after Stage Pullback settles (~3.5s) while guides remain active
  await page.waitForTimeout(1_450);
  await expect(guides).toHaveAttribute("data-guides-active", "true");
  assertGuidesMatchBounds(await readGuidesAndBounds(page), 4);

  const linkHitCheck = await page.evaluate(() => {
    const check = (text: string) => {
      const link = Array.from(document.querySelectorAll("a")).find(
        (a) => a.textContent?.trim() === text,
      );
      if (!link) return false;
      const r = link.getBoundingClientRect();
      const topEl = document.elementFromPoint(
        r.left + r.width / 2,
        r.top + r.height / 2,
      );
      return Boolean(topEl && (topEl === link || link.contains(topEl)));
    };
    return {
      github: check("GitHub"),
      cta: check("Get in touch"),
    };
  });
  expect(linkHitCheck).toEqual({ github: true, cta: true });

  // After 4.25s, guides fade smoothly to computed opacity 0 and deactivate
  await expect(root).toHaveAttribute("data-choreography-state", "complete", {
    timeout: 3_000,
  });
  await expect(guides).toHaveAttribute("data-guides-active", "false");
  expect(
    await guides.evaluate((el) => Number(getComputedStyle(el).opacity)),
  ).toBe(0);
});

test("Drafting Guides align accurately on stacked mobile viewport (390x844)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await fulfillGoogleFontsImmediately(page);

  await page.goto("/", { waitUntil: "domcontentloaded" });
  const guides = page.locator('[data-choreography-guides="true"]');
  await expect(guides).toHaveAttribute("data-guides-active", "true", {
    timeout: 2_200,
  });

  await expect
    .poll(
      async () =>
        guides.evaluate((el) => Number(getComputedStyle(el).opacity)),
      { timeout: 1_000 },
    )
    .toBeGreaterThan(0.9);

  assertGuidesMatchBounds(await readGuidesAndBounds(page), 4);
});

test("Drafting Guides dynamically realign on mid-sequence viewport resizes", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await fulfillGoogleFontsImmediately(page);

  await page.goto("/", { waitUntil: "domcontentloaded" });
  const guides = page.locator('[data-choreography-guides="true"]');
  await expect(guides).toHaveAttribute("data-guides-active", "true", {
    timeout: 2_200,
  });

  const desktopSnapshot = await readGuidesAndBounds(page);
  assertGuidesMatchBounds(desktopSnapshot, 4);

  // Resize to mid-width desktop
  await page.setViewportSize({ width: 900, height: 700 });
  await expect
    .poll(async () => {
      const snap = await readGuidesAndBounds(page);
      return snap.guides["viewport-center-x"]?.x1 ?? 0;
    })
    .toBeCloseTo(450, 0);
  await page.waitForTimeout(80);
  const mediumSnapshot = await readGuidesAndBounds(page);
  expect(mediumSnapshot.guides["portrait-left"].x1).not.toBeCloseTo(
    desktopSnapshot.guides["portrait-left"].x1,
    0,
  );
  assertGuidesMatchBounds(mediumSnapshot, 4);

  // Resize to stacked mobile
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(async () => {
      const snap = await readGuidesAndBounds(page);
      return snap.guides["viewport-center-x"]?.x1 ?? 0;
    })
    .toBeCloseTo(195, 0);
  await page.waitForTimeout(80);
  const mobileSnapshot = await readGuidesAndBounds(page);
  assertGuidesMatchBounds(mobileSnapshot, 4);
});

test("Drafting Guides are completely omitted under prefers-reduced-motion: reduce", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await fulfillGoogleFontsImmediately(page);

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("[data-choreography-state]")).toHaveAttribute(
    "data-choreography-state",
    "reduced",
  );
  await expect(page.locator('[data-choreography-guides="true"]')).toHaveCount(0);
});
