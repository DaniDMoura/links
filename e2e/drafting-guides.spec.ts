import { expect, test, type Page } from "@playwright/test";
import { fulfillGoogleFontsImmediately } from "./helpers";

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
    identityHeading: Rect | null;
    identitySubtitle: Rect | null;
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
        identityHeading: readRect('[data-choreography-target="identity-heading"]'),
        identitySubtitle: readRect('[data-choreography-target="identity-subtitle"]'),
        social: readRect('[data-choreography-target="social-stack"]'),
        cta: readRect('[data-choreography-target="primary-cta"]'),
      },
    };
  });
}

function guidesMatchBounds(snapshot: Snapshot, tolerance = 4): boolean {
  const { guides, bounds } = snapshot;
  const {
    viewportWidth: vw,
    viewportHeight: vh,
    portrait,
    identity,
    identityHeading,
    identitySubtitle,
    social,
    cta,
  } = bounds;
  if (!portrait || !identity || !identityHeading || !identitySubtitle || !social || !cta) {
    return false;
  }

  const okH = (name: string, expectedY: number) => {
    const l = guides[name];
    return Boolean(
      l &&
        Math.abs(l.x1) <= tolerance &&
        Math.abs(l.x2 - vw) <= tolerance &&
        Math.abs(l.y1 - expectedY) <= tolerance &&
        Math.abs(l.y2 - expectedY) <= tolerance,
    );
  };
  const okV = (name: string, expectedX: number) => {
    const l = guides[name];
    return Boolean(
      l &&
        Math.abs(l.y1) <= tolerance &&
        Math.abs(l.y2 - vh) <= tolerance &&
        Math.abs(l.x1 - expectedX) <= tolerance &&
        Math.abs(l.x2 - expectedX) <= tolerance,
    );
  };

  return (
    okH("portrait-top", portrait.top) &&
    okH("identity-heading-bottom", identityHeading.bottom) &&
    okH("identity-subtitle-bottom", identitySubtitle.bottom) &&
    okH("social-top", social.top) &&
    okH("cta-bottom", cta.bottom) &&
    okV("portrait-left", portrait.left) &&
    okV("viewport-center-x", vw / 2)
  );
}

function assertGuidesMatchBounds(snapshot: Snapshot, tolerance = 4) {
  const { guides, bounds } = snapshot;
  const {
    viewportWidth: vw,
    viewportHeight: vh,
    portrait,
    identity,
    identityHeading,
    identitySubtitle,
    social,
    cta,
  } = bounds;
  expect(portrait).not.toBeNull();
  expect(identity).not.toBeNull();
  expect(identityHeading).not.toBeNull();
  expect(identitySubtitle).not.toBeNull();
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
  checkHorizontal("identity-heading-bottom", identityHeading!.bottom);
  checkHorizontal("identity-subtitle-bottom", identitySubtitle!.bottom);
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

  // Wait until Stage Pullback settles (scaleX -> 0.9) while guides remain active
  await expect
    .poll(
      async () =>
        page.evaluate(() => {
          const stage = document.querySelector<HTMLElement>(
            '[data-choreography-stage="true"]',
          );
          if (!stage) return 1;
          const raw = getComputedStyle(stage).transform;
          return raw && raw !== "none" ? new DOMMatrixReadOnly(raw).a : 1;
        }),
      { timeout: 3_000, intervals: [50] },
    )
    .toBeCloseTo(0.9, 2);
  await expect(guides).toHaveAttribute("data-guides-active", "true");
  assertGuidesMatchBounds(await readGuidesAndBounds(page), 4);

  // Verify links are unobstructed by guides once Stage Pullback settles and Primary CTA enters (3.55s)
  await expect
    .poll(
      async () =>
        page.evaluate(() => {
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
        }),
      { timeout: 1_500, intervals: [50] },
    )
    .toEqual({ github: true, cta: true });

  // Observe progressive fade-out during 3.85–4.25s before guides deactivate to 0
  const sawProgressiveFade = await page.evaluate(async () => {
    const deadline = performance.now() + 1_500;
    const guidesEl = document.querySelector('[data-choreography-guides="true"]');
    if (!guidesEl) return false;
    while (performance.now() < deadline) {
      const opacity = Number(getComputedStyle(guidesEl).opacity);
      if (opacity > 0.05 && opacity < 0.95) {
        return true;
      }
      if (opacity === 0) {
        return false;
      }
      await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
    }
    return false;
  });
  expect(sawProgressiveFade).toBe(true);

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
    .poll(async () => guidesMatchBounds(await readGuidesAndBounds(page), 4), {
      timeout: 1_500,
    })
    .toBe(true);
  const mediumSnapshot = await readGuidesAndBounds(page);
  expect(mediumSnapshot.guides["portrait-left"].x1).not.toBeCloseTo(
    desktopSnapshot.guides["portrait-left"].x1,
    0,
  );
  assertGuidesMatchBounds(mediumSnapshot, 4);

  // Resize to stacked mobile
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(async () => guidesMatchBounds(await readGuidesAndBounds(page), 4), {
      timeout: 1_500,
    })
    .toBe(true);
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
