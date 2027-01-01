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

async function samplePortraitReveal(page: Page) {
  return page.evaluate(async () => {
    const start = performance.now();
    const deadline = start + 3_200;

    let sawWireframeFrame = false;
    let frameStrokeWidth = "";
    let frameFill = "";
    let frameAriaHidden = "";
    let framePointerEvents = "";
    let sawPartialWipe = false;
    let wipeSettledBeforePullback = false;

    while (performance.now() < deadline) {
      const elapsed = (performance.now() - start) / 1000;
      const portrait = document.querySelector('[data-choreography-target="portrait"]');
      if (portrait) {
        const ghost = portrait.querySelector('[data-wireframe-ghost="true"]');
        if (ghost) {
          const rect = ghost.querySelector("rect");
          if (rect) {
            const gStyle = getComputedStyle(ghost);
            const rStyle = getComputedStyle(rect);
            const opacity = Number(gStyle.opacity);
            if (opacity > 0.05) {
              sawWireframeFrame = true;
              frameStrokeWidth = rStyle.strokeWidth;
              frameFill = rStyle.fill;
              frameAriaHidden = ghost.getAttribute("aria-hidden") ?? "";
              framePointerEvents = gStyle.pointerEvents;
            }
          }
        }

        const content = portrait.querySelector('[data-wireframe-content="true"]');
        if (content) {
          const clip = getComputedStyle(content).clipPath;
          const match = clip.match(/inset\([^)]*?([\d.]+)%[^)]*\)/);
          if (match) {
            const rightPct = parseFloat(match[1]);
            if (rightPct > 5 && rightPct < 95) {
              sawPartialWipe = true;
            }
          }
          if (elapsed >= 2.7 && elapsed <= 2.95) {
            if (clip === "none" || clip === "inset(0px)" || clip === "inset(0%)") {
              wipeSettledBeforePullback = true;
            }
          }
        } else if (elapsed >= 2.7 && elapsed <= 2.95) {
          const img = portrait.querySelector("img");
          const ghostAfter = portrait.querySelector('[data-wireframe-ghost="true"]');
          if (
            img &&
            !ghostAfter &&
            getComputedStyle(img.parentElement ?? img).clipPath === "none"
          ) {
            wipeSettledBeforePullback = true;
          }
        }
      }

      if (sawWireframeFrame && sawPartialWipe && wipeSettledBeforePullback) {
        break;
      }
      await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
    }

    return {
      sawWireframeFrame,
      frameStrokeWidth,
      frameFill,
      frameAriaHidden,
      framePointerEvents,
      sawPartialWipe,
      wipeSettledBeforePullback,
    };
  });
}

test("Portrait drafts a 1px hollow wireframe frame and curtain-wipes left-to-right before Stage Pullback on desktop", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await fulfillGoogleFontsImmediately(page);

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("[data-choreography-state]")).toHaveAttribute(
    "data-choreography-state",
    "running",
  );

  const sample = await samplePortraitReveal(page);
  expect(sample.sawWireframeFrame).toBe(true);
  expect(sample.frameStrokeWidth).toBe("1px");
  expect(sample.frameFill).toBe("none");
  expect(sample.frameAriaHidden).toBe("true");
  expect(sample.framePointerEvents).toBe("none");
  expect(sample.sawPartialWipe).toBe(true);
  expect(sample.wipeSettledBeforePullback).toBe(true);

  const portrait = page.locator('[data-choreography-target="portrait"]');
  await expect(portrait.locator('[data-wireframe-ghost="true"]')).toHaveCount(0);

  const img = portrait.getByRole("img", { name: "Danilo Moura" });
  await expect(img).toBeVisible();
});

test("Portrait drafts its hollow wireframe frame and curtain-wipes cleanly on stacked mobile viewport (390x844)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await fulfillGoogleFontsImmediately(page);

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("[data-choreography-state]")).toHaveAttribute(
    "data-choreography-state",
    "running",
  );

  const sample = await samplePortraitReveal(page);
  expect(sample.sawWireframeFrame).toBe(true);
  expect(sample.frameStrokeWidth).toBe("1px");
  expect(sample.frameFill).toBe("none");
  expect(sample.sawPartialWipe).toBe(true);
  expect(sample.wipeSettledBeforePullback).toBe(true);

  const portrait = page.locator('[data-choreography-target="portrait"]');
  await expect(portrait.locator('[data-wireframe-ghost="true"]')).toHaveCount(0);
});

test("Identity Block heading and subtitle perform hollow-outline to organic ink-wave reveal with uniform gradient and single selectable text", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await fulfillGoogleFontsImmediately(page);

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("[data-choreography-state]")).toHaveAttribute(
    "data-choreography-state",
    "running",
  );

  // Immediately accessible single heading without duplicated text even while mid-reveal
  const heading = page.getByRole("heading", { name: "Danilo Moura", exact: true });
  await expect(heading).toHaveCount(1);
  expect(await heading.textContent()).toBe("Danilo Moura");

  const sample = await page.evaluate(async () => {
    const start = performance.now();
    const deadline = start + 3_200;

    let sawHeadingGhost = false;
    let headingGhostMeta: {
      ariaHidden: string | null;
      userSelect: string;
      pointerEvents: string;
      color: string;
      strokeWidth: string;
      text: string | null;
    } | null = null;
    let sawHeadingWaveClip = false;
    let sawSubtitleGhost = false;
    let subtitleGhostMeta: {
      ariaHidden: string | null;
      userSelect: string;
      pointerEvents: string;
      color: string;
      strokeWidth: string;
    } | null = null;
    let sawSubtitleWaveClip = false;
    let selectionDuringReveal = "";

    while (performance.now() < deadline) {
      const h1 = document.querySelector("h1");
      const subtitle = h1?.nextElementSibling ?? null;

      if (h1) {
        const ghost = h1.querySelector('[data-wireframe-ghost="true"]');
        if (ghost) {
          const gs = getComputedStyle(ghost);
          sawHeadingGhost = true;
          headingGhostMeta = {
            ariaHidden: ghost.getAttribute("aria-hidden"),
            userSelect: gs.userSelect,
            pointerEvents: gs.pointerEvents,
            color: gs.color,
            strokeWidth: gs.webkitTextStrokeWidth,
            text: ghost.getAttribute("data-wireframe-text"),
          };

          if (!selectionDuringReveal) {
            const range = document.createRange();
            range.selectNodeContents(h1);
            const sel = window.getSelection();
            sel?.removeAllRanges();
            sel?.addRange(range);
            selectionDuringReveal = sel?.toString() ?? "";
            sel?.removeAllRanges();
          }
        }
        const ink = h1.querySelector('[data-wireframe-ink="true"]');
        if (ink && getComputedStyle(ink).clipPath.includes("url(")) {
          sawHeadingWaveClip = true;
        }
      }

      if (subtitle) {
        const ghost = subtitle.querySelector('[data-wireframe-ghost="true"]');
        if (ghost) {
          const gs = getComputedStyle(ghost);
          sawSubtitleGhost = true;
          subtitleGhostMeta = {
            ariaHidden: ghost.getAttribute("aria-hidden"),
            userSelect: gs.userSelect,
            pointerEvents: gs.pointerEvents,
            color: gs.color,
            strokeWidth: gs.webkitTextStrokeWidth,
          };
        }
        const ink = subtitle.querySelector('[data-wireframe-ink="true"]');
        if (ink && getComputedStyle(ink).clipPath.includes("url(")) {
          sawSubtitleWaveClip = true;
        }
      }

      if (
        sawHeadingGhost &&
        sawHeadingWaveClip &&
        sawSubtitleGhost &&
        sawSubtitleWaveClip
      ) {
        break;
      }
      await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
    }

    return {
      sawHeadingGhost,
      headingGhostMeta,
      sawHeadingWaveClip,
      sawSubtitleGhost,
      subtitleGhostMeta,
      sawSubtitleWaveClip,
      selectionDuringReveal,
    };
  });

  expect(sample.sawHeadingGhost).toBe(true);
  expect(sample.headingGhostMeta).toMatchObject({
    ariaHidden: "true",
    userSelect: "none",
    pointerEvents: "none",
    color: "rgba(0, 0, 0, 0)",
    strokeWidth: "0.75px",
    text: "anilo Moura",
  });
  expect(sample.sawHeadingWaveClip).toBe(true);

  expect(sample.sawSubtitleGhost).toBe(true);
  expect(sample.subtitleGhostMeta).toMatchObject({
    ariaHidden: "true",
    userSelect: "none",
    pointerEvents: "none",
    color: "rgba(0, 0, 0, 0)",
    strokeWidth: "0.75px",
  });
  expect(sample.sawSubtitleWaveClip).toBe(true);
  expect(sample.selectionDuringReveal).toBe("Danilo Moura");

  // Once settled (before/during Stage Pullback), all ghost layers unmount and clip-paths clear
  const identityBlock = page.locator('[data-choreography-target="identity-block"]');
  await expect(identityBlock.locator('[data-wireframe-ghost="true"]')).toHaveCount(0, {
    timeout: 3_000,
  });

  const settledCheck = await heading.evaluate((h1) => {
    const dSpan = h1.querySelector('[data-choreography-target="monogram-d"]');
    const restSpan = Array.from(h1.querySelectorAll("span")).find(
      (el) => el.textContent === "anilo Moura",
    );
    const subtitle = h1.nextElementSibling;
    const range = document.createRange();
    range.selectNodeContents(h1);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
    const selectedText = sel?.toString() ?? "";
    sel?.removeAllRanges();

    if (!dSpan || !restSpan || !subtitle) return null;
    const h1Style = getComputedStyle(h1);
    const dStyle = getComputedStyle(dSpan);
    const restStyle = getComputedStyle(restSpan);
    return {
      text: h1.textContent,
      selectedText,
      subtitleText: subtitle.textContent,
      dHasGradient: dSpan.classList.contains("gradient-text"),
      restHasGradient: restSpan.classList.contains("gradient-text"),
      dBgImage: dStyle.backgroundImage,
      restBgImage: restStyle.backgroundImage,
      h1BgImage: h1Style.backgroundImage,
      dBgClip: dStyle.backgroundClip,
      restBgClip: restStyle.backgroundClip,
      restClipPath: restStyle.clipPath,
      subtitleClipPath: getComputedStyle(subtitle).clipPath,
    };
  });

  expect(settledCheck).not.toBeNull();
  expect(settledCheck!.text).toBe("Danilo Moura");
  expect(settledCheck!.selectedText).toBe("Danilo Moura");
  expect(settledCheck!.subtitleText).toBe("Software Engineer & Student");
  expect(settledCheck!.dHasGradient).toBe(true);
  expect(settledCheck!.restHasGradient).toBe(true);
  expect(settledCheck!.dBgImage).toBe(settledCheck!.h1BgImage);
  expect(settledCheck!.restBgImage).toBe(settledCheck!.h1BgImage);
  expect(settledCheck!.dBgClip).toBe("text");
  expect(settledCheck!.restBgClip).toBe("text");
  expect(settledCheck!.restClipPath).toBe("none");
  expect(settledCheck!.subtitleClipPath).toBe("none");
});

test("Identity Block and Portrait hold unrevealed with zero ghost flashes while waiting for fonts", async ({
  page,
}) => {
  const delayedFontUrl = "https://fonts.gstatic.com/s/test/identity-reveal.woff2";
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

  const identityBlock = page.locator('[data-choreography-target="identity-block"]');
  await expect(identityBlock.locator('[data-wireframe-ghost="true"]')).toHaveCount(0);

  const inkClips = await identityBlock
    .locator('[data-wireframe-ink="true"]')
    .evaluateAll((els) => els.map((el) => getComputedStyle(el).clipPath));
  expect(inkClips.length).toBe(2);
  expect(inkClips.every((clip) => clip.includes("100%"))).toBe(true);

  const portraitClip = await identityBlock
    .locator('[data-wireframe-content="true"]')
    .evaluate((el) => getComputedStyle(el).clipPath);
  expect(portraitClip).toContain("100%");

  releaseFont();
});

test("prefers-reduced-motion: reduce renders Identity Block and Portrait immediately settled with zero ghosts or clip-paths", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await fulfillGoogleFontsImmediately(page);

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("[data-choreography-state]")).toHaveAttribute(
    "data-choreography-state",
    "reduced",
  );

  const identityBlock = page.locator('[data-choreography-target="identity-block"]');
  await expect(identityBlock.locator('[data-wireframe-ghost="true"]')).toHaveCount(0);
  await expect(identityBlock.locator('[data-wireframe-ink="true"]')).toHaveCount(0);
  await expect(identityBlock.locator('[data-wireframe-content="true"]')).toHaveCount(0);

  await expect(
    page.getByRole("heading", { name: "Danilo Moura", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Software Engineer & Student")).toBeVisible();
  await expect(page.getByRole("img", { name: "Danilo Moura" })).toBeVisible();

  const settledStyles = await identityBlock.evaluate((block) => {
    const h1 = block.querySelector("h1")!;
    const subtitle = h1.nextElementSibling!;
    const img = block.querySelector("img")!;
    const allWithClip = Array.from(block.querySelectorAll("*")).filter(
      (el) => getComputedStyle(el).clipPath !== "none",
    );
    return {
      headingText: h1.textContent,
      subtitleText: subtitle.textContent,
      imgClip: getComputedStyle(img).clipPath,
      activeClipCount: allWithClip.length,
    };
  });

  expect(settledStyles.headingText).toBe("Danilo Moura");
  expect(settledStyles.subtitleText).toBe("Software Engineer & Student");
  expect(settledStyles.imgClip).toBe("none");
  expect(settledStyles.activeClipCount).toBe(0);
});
