import { expect, test, type Page } from "@playwright/test";
import { fulfillGoogleFontsImmediately } from "./helpers";

test("Monogram Prelude renders centered hollow D, radiating construction lines, dual fill strokes, and fading crosshairs", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await fulfillGoogleFontsImmediately(page);

  await page.goto("/", { waitUntil: "domcontentloaded" });

  const root = page.locator("[data-choreography-state]");
  await expect(root).toHaveAttribute("data-choreography-state", "running");

  const overlay = page.locator('[data-choreography-overlay="true"]');
  await expect(overlay).toHaveAttribute("aria-hidden", "true");
  expect(
    await overlay.evaluate((el) => getComputedStyle(el).pointerEvents),
  ).toBe("none");

  const monogram = page.locator('[data-choreography-monogram="true"]');
  await expect(monogram).toHaveCount(1);

  // Leading DOM D stays hidden while prelude D owns the frame
  const liveD = page.locator('[data-choreography-target="monogram-d"]');
  expect(await liveD.evaluate((el) => Number(getComputedStyle(el).opacity))).toBe(0);

  // Centered in the viewport during Phase 1a/1b
  const monogramBox = await monogram.boundingBox();
  expect(monogramBox).not.toBeNull();
  const centerX = monogramBox!.x + monogramBox!.width / 2;
  const centerY = monogramBox!.y + monogramBox!.height / 2;
  expect(Math.abs(centerX - 640)).toBeLessThanOrEqual(4);
  expect(Math.abs(centerY - 400)).toBeLessThanOrEqual(4);

  // Uses uniform aspect ratio matching Instrument Serif D metric box (530 x 1300)
  const svg = monogram.locator("svg");
  await expect(svg).toHaveAttribute("viewBox", "0 0 530 1300");
  await expect(svg).toHaveAttribute("preserveAspectRatio", "xMidYMid meet");
  const grad = svg.locator("linearGradient");
  await expect(grad).toHaveAttribute("gradientUnits", "userSpaceOnUse");
  await expect(grad).toHaveAttribute("y1", "0");
  await expect(grad).toHaveAttribute("y2", "1300");
  const ratio = monogramBox!.width / monogramBox!.height;
  expect(ratio).toBeCloseTo(530 / 1300, 2);

  // Radiating monochrome white hairline construction lines exist
  const linesGroup = page.locator('[data-choreography-prelude-lines="true"]');
  await expect(linesGroup).toHaveCount(1);
  const lineCount = await linesGroup.locator("line").count();
  expect(lineCount).toBeGreaterThanOrEqual(8);

  // Hollow D outline path exists
  const outlinePath = monogram.locator('[data-choreography-monogram-outline="true"]');
  await expect(outlinePath).toHaveCount(1);
  await expect(outlinePath).toHaveAttribute("fill", "none");

  // Phase 1b dual stroke fill (0.30-0.95s): both fill strokes & crosshairs become active
  const stemStroke = monogram.locator('[data-choreography-fill-stroke="stem"]');
  const bowlStroke = monogram.locator('[data-choreography-fill-stroke="bowl"]');
  const stemCrosshair = monogram.locator('[data-choreography-crosshair="stem"]');
  const bowlCrosshair = monogram.locator('[data-choreography-crosshair="bowl"]');

  await expect(stemStroke).toHaveCount(1);
  await expect(bowlStroke).toHaveCount(1);
  await expect(stemCrosshair).toHaveCount(1);
  await expect(bowlCrosshair).toHaveCount(1);

  await expect
    .poll(
      async () => ({
        stem: await stemStroke.evaluate((el) =>
          Number(getComputedStyle(el).opacity),
        ),
        crosshair: await bowlCrosshair.evaluate((el) =>
          Number(getComputedStyle(el).opacity),
        ),
      }),
      { timeout: 1_500 },
    )
    .toMatchObject({ stem: 1, crosshair: 1 });

  // During Phase 1c settled hold (0.95-1.45s), crosshairs fade completely to 0
  await expect
    .poll(
      async () =>
        bowlCrosshair.evaluate((el) => Number(getComputedStyle(el).opacity)),
      { timeout: 2_000 },
    )
    .toBeLessThan(0.05);
});

test("Monogram Prelude is completely omitted under prefers-reduced-motion: reduce", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await fulfillGoogleFontsImmediately(page);

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("[data-choreography-state]")).toHaveAttribute(
    "data-choreography-state",
    "reduced",
  );
  await expect(page.locator('[data-choreography-monogram="true"]')).toHaveCount(0);
  await expect(page.locator('[data-choreography-prelude-lines="true"]')).toHaveCount(0);

  const liveD = page.locator('[data-choreography-target="monogram-d"]');
  expect(await liveD.evaluate((el) => Number(getComputedStyle(el).opacity))).toBe(1);
});

async function sampleHandoffAlignment(page: Page) {
  return page.evaluate(
    () =>
      new Promise<{
        deltaCenterX: number;
        deltaCenterY: number;
        deltaTop: number;
        deltaBottom: number;
        deltaHeight: number;
        targetWidth: number;
        monogramWidth: number;
        sawGradientCrossfade: boolean;
        targetBox: { x: number; y: number; width: number; height: number };
        monogramBox: { x: number; y: number; width: number; height: number };
      } | null>((resolve) => {
        const deadline = performance.now() + 3_500;
        let sawGradientCrossfade = false;
        const step = () => {
          const monogramEl = document.querySelector('[data-choreography-monogram="true"]');
          const targetEl = document.querySelector('[data-choreography-target="monogram-d"]');
          if (monogramEl && targetEl) {
            const gradOverlay = monogramEl.querySelector<SVGRectElement>(
              '[data-choreography-gradient-overlay="true"]',
            );
            if (gradOverlay) {
              const gOpacity = Number(getComputedStyle(gradOverlay).opacity);
              if (gOpacity > 0.05 && gOpacity < 0.95) {
                sawGradientCrossfade = true;
              }
            }

            const m = monogramEl.getBoundingClientRect();
            const t = targetEl.getBoundingClientRect();
            const mCx = m.left + m.width / 2;
            const mCy = m.top + m.height / 2;
            const tCx = t.left + t.width / 2;
            const tCy = t.top + t.height / 2;
            const mOpacity = Number(getComputedStyle(monogramEl).opacity);
            if (mOpacity < 0.95) {
              resolve({
                deltaCenterX: Math.abs(mCx - tCx),
                deltaCenterY: Math.abs(mCy - tCy),
                deltaTop: Math.abs(m.top - t.top),
                deltaBottom: Math.abs(m.bottom - t.bottom),
                deltaHeight: Math.abs(m.height - t.height),
                targetWidth: t.width,
                monogramWidth: m.width,
                sawGradientCrossfade,
                targetBox: { x: t.left, y: t.top, width: t.width, height: t.height },
                monogramBox: { x: m.left, y: m.top, width: m.width, height: m.height },
              });
              return;
            }
          }
          if (performance.now() >= deadline) {
            resolve(null);
            return;
          }
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }),
  );
}

test("Monogram Handoff aligns onto live D on desktop, preserves .gradient-text, and cleans up after 2.00s", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await fulfillGoogleFontsImmediately(page);

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("[data-choreography-state]")).toHaveAttribute(
    "data-choreography-state",
    "running",
  );

  // Sample continuously until handoff crossfade (~1.90-1.99s)
  const alignment = await sampleHandoffAlignment(page);
  expect(alignment).not.toBeNull();
  expect(alignment!.sawGradientCrossfade).toBe(true);
  expect(alignment!.deltaCenterX).toBeLessThanOrEqual(6);
  expect(alignment!.deltaCenterY).toBeLessThanOrEqual(6);
  expect(alignment!.deltaTop).toBeLessThanOrEqual(6);
  expect(alignment!.deltaBottom).toBeLessThanOrEqual(6);
  expect(alignment!.deltaHeight).toBeLessThanOrEqual(6);

  // After 2.00s, prelude monogram & construction lines unmount cleanly and live D is visible
  await expect(page.locator('[data-choreography-monogram="true"]')).toHaveCount(0, {
    timeout: 1_500,
  });
  await expect(page.locator('[data-choreography-prelude-lines="true"]')).toHaveCount(0);

  const liveD = page.locator('[data-choreography-target="monogram-d"]');
  await expect
    .poll(async () => liveD.evaluate((el) => Number(getComputedStyle(el).opacity)), {
      timeout: 1_000,
    })
    .toBe(1);

  // Verify uniform .gradient-text parity and zero whitespace between D and anilo
  const headingCheck = await page.getByRole("heading", { level: 1 }).evaluate((h1) => {
    const dSpan = h1.querySelector('[data-choreography-target="monogram-d"]');
    if (!dSpan) return null;
    const h1Style = getComputedStyle(h1);
    const dStyle = getComputedStyle(dSpan);
    return {
      text: h1.textContent,
      dHasGradientClass: dSpan.classList.contains("gradient-text"),
      h1HasGradientClass: h1.classList.contains("gradient-text"),
      h1BgImage: h1Style.backgroundImage,
      dBgImage: dStyle.backgroundImage,
      dBgClip: dStyle.backgroundClip,
    };
  });
  expect(headingCheck).not.toBeNull();
  expect(headingCheck!.text).toBe("Danilo Moura");
  expect(headingCheck!.h1HasGradientClass).toBe(true);
  expect(headingCheck!.dHasGradientClass).toBe(true);
  expect(headingCheck!.dBgImage).toBe(headingCheck!.h1BgImage);
  expect(headingCheck!.dBgClip).toBe("text");
});

test("Monogram Handoff aligns accurately on stacked mobile viewport (390x844)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await fulfillGoogleFontsImmediately(page);

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("[data-choreography-state]")).toHaveAttribute(
    "data-choreography-state",
    "running",
  );

  const alignment = await sampleHandoffAlignment(page);
  expect(alignment).not.toBeNull();
  expect(alignment!.deltaCenterX).toBeLessThanOrEqual(6);
  expect(alignment!.deltaCenterY).toBeLessThanOrEqual(6);
  expect(alignment!.deltaTop).toBeLessThanOrEqual(6);
  expect(alignment!.deltaBottom).toBeLessThanOrEqual(6);

  await expect(page.locator('[data-choreography-monogram="true"]')).toHaveCount(0, {
    timeout: 1_500,
  });
  const liveD = page.locator('[data-choreography-target="monogram-d"]');
  await expect
    .poll(async () => liveD.evaluate((el) => Number(getComputedStyle(el).opacity)), {
      timeout: 1_000,
    })
    .toBe(1);
});

test("mid-sequence viewport resize (1280x800 -> 390x844) recalculates Monogram Handoff landing coordinates", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await fulfillGoogleFontsImmediately(page);

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("[data-choreography-state]")).toHaveAttribute(
    "data-choreography-state",
    "running",
  );

  // Record desktop target before resize
  const desktopD = await page
    .locator('[data-choreography-target="monogram-d"]')
    .boundingBox();
  expect(desktopD).not.toBeNull();

  // Wait until Phase 1b dual stroke is active, then resize mid-sequence before handoff
  await expect
    .poll(
      async () =>
        page
          .locator('[data-choreography-fill-stroke="bowl"]')
          .evaluate((el) => Number(getComputedStyle(el).opacity)),
      { timeout: 1_500 },
    )
    .toBe(1);
  await page.setViewportSize({ width: 390, height: 844 });

  // Wait for layout & ResizeObserver to settle on stacked mobile bounds
  await expect
    .poll(async () => {
      const mobileD = await page
        .locator('[data-choreography-target="monogram-d"]')
        .boundingBox();
      if (!mobileD) return 0;
      return Math.abs(mobileD.x - desktopD!.x) + Math.abs(mobileD.y - desktopD!.y);
    })
    .toBeGreaterThan(20);

  const alignment = await sampleHandoffAlignment(page);
  expect(alignment).not.toBeNull();
  expect(alignment!.deltaCenterX).toBeLessThanOrEqual(6);
  expect(alignment!.deltaCenterY).toBeLessThanOrEqual(6);
  expect(alignment!.deltaTop).toBeLessThanOrEqual(6);
  expect(alignment!.deltaBottom).toBeLessThanOrEqual(6);

  await expect(page.locator('[data-choreography-monogram="true"]')).toHaveCount(0, {
    timeout: 1_500,
  });
});
