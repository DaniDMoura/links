import { expect, test } from "@playwright/test";
import { EXPECTED_SOCIAL_LINKS, fulfillGoogleFontsImmediately } from "./helpers";

test("Social Links stagger top-to-bottom with border sweep, fine-stroke label, and immediate clickability", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await fulfillGoogleFontsImmediately(page);

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("[data-choreography-state]")).toHaveAttribute(
    "data-choreography-state",
    "running",
  );

  // Sample during 3.00–3.75s to verify top-to-bottom stagger and active border sweep + fine-stroke label ghost
  const observations = await page.evaluate(async () => {
    const start = performance.now();
    const deadline = start + 3_850;
    const links = Array.from(
      document.querySelectorAll('[data-choreography-target="social-stack"] a'),
    ) as HTMLAnchorElement[];

    let sawStagger = false;
    let sawBorderTrace = false;
    let sawLabelGhost = false;
    const firstRevealTimes: Array<number | null> = links.map(() => null);
    let earlyClickCheck: { hitInsideLink: boolean; hitIsOverlay: boolean; clicked: boolean } | null =
      null;

    // Intercept clicks so real clicks never navigate away during the test
    let clickCount = 0;
    const onClick = (e: Event) => {
      e.preventDefault();
      clickCount += 1;
    };
    links.forEach((a) => a.addEventListener("click", onClick));

    while (performance.now() < deadline) {
      const now = performance.now();
      const revealedFlags = links.map((a, idx) => {
        const borderTrace = a.querySelector("[data-border-trace]");
        const revealed = borderTrace
          ? Number(getComputedStyle(borderTrace).opacity) > 0
          : true;
        if (revealed && firstRevealTimes[idx] === null) {
          firstRevealTimes[idx] = now;
        }
        return revealed;
      });

      const revealedCount = revealedFlags.filter(Boolean).length;
      if (revealedCount > 0 && revealedCount < links.length) {
        // First link must be revealed before the last link (top-to-bottom stagger)
        if (revealedFlags[0] && !revealedFlags[links.length - 1]) {
          sawStagger = true;
        }
      }

      if (!sawBorderTrace) {
        sawBorderTrace = links.some((a) => {
          const borderTrace = a.querySelector("[data-border-trace]") as HTMLElement | null;
          if (!borderTrace) return false;
          const style = getComputedStyle(borderTrace);
          return Number(style.opacity) > 0 && style.clipPath.includes("inset");
        });
      }

      if (!sawLabelGhost) {
        sawLabelGhost = links.some((a) => {
          const ghost = a.querySelector("[data-wireframe-ghost]") as HTMLElement | null;
          if (!ghost) return false;
          const style = getComputedStyle(ghost);
          return Number(style.opacity) > 0 && ghost.classList.contains("wireframe-outline-fine");
        });
      }

      if (!earlyClickCheck && revealedFlags[0]) {
        const first = links[0];
        const rect = first.getBoundingClientRect();
        const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
        const hitIsOverlay = Boolean(hit?.closest("[data-choreography-overlay]"));
        const hitInsideLink = hit === first || first.contains(hit);
        if (hitInsideLink) {
          first.click();
        }
        earlyClickCheck = {
          hitInsideLink,
          hitIsOverlay,
          clicked: clickCount > 0,
        };
      }

      if (
        sawStagger &&
        sawBorderTrace &&
        sawLabelGhost &&
        earlyClickCheck &&
        firstRevealTimes.every((t) => t !== null)
      ) {
        break;
      }

      await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
    }

    links.forEach((a) => a.removeEventListener("click", onClick));

    return {
      linkCount: links.length,
      sawStagger,
      sawBorderTrace,
      sawLabelGhost,
      firstRevealTimes,
      earlyClickCheck,
    };
  });

  expect(observations.linkCount).toBe(6);
  expect(observations.sawBorderTrace).toBe(true);
  expect(observations.sawStagger).toBe(true);
  expect(observations.sawLabelGhost).toBe(true);
  expect(observations.firstRevealTimes.every((t) => t !== null)).toBe(true);
  const revealTimes = observations.firstRevealTimes as number[];
  for (let i = 0; i < revealTimes.length - 1; i += 1) {
    expect(revealTimes[i]).toBeLessThanOrEqual(revealTimes[i + 1]);
  }
  expect(revealTimes[0]).toBeLessThan(revealTimes[revealTimes.length - 1]);
  expect(observations.earlyClickCheck).toEqual({
    hitInsideLink: true,
    hitIsOverlay: false,
    clicked: true,
  });

  // After choreography completes, all temporary border/ghost layers unmount and resting border/text settle cleanly
  await expect(page.locator("[data-choreography-state]")).toHaveAttribute(
    "data-choreography-state",
    "complete",
    { timeout: 6_000 },
  );

  await expect(
    page.locator('[data-choreography-target="social-stack"] [data-border-trace]'),
  ).toHaveCount(0);
  await expect(
    page.locator('[data-choreography-target="social-stack"] [data-wireframe-ghost]'),
  ).toHaveCount(0);

  for (const { name, href } of EXPECTED_SOCIAL_LINKS) {
    const link = page.getByRole("link", { name, exact: true });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", href);
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", "noopener noreferrer");
    const text = await link.textContent();
    expect(text?.trim()).toBe(name);
    const borderColor = await link.evaluate((el) => getComputedStyle(el).borderTopColor);
    expect(borderColor).toMatch(/\/ 0\.25\)$|rgba\(255, 255, 255, 0\.25\)/);
  }
});

test("Primary CTA enters hollow, curtain-fills white left-to-right with dark label, and is immediately clickable", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await fulfillGoogleFontsImmediately(page);

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("[data-choreography-state]")).toHaveAttribute(
    "data-choreography-state",
    "running",
  );

  const observations = await page.evaluate(async () => {
    const start = performance.now();
    const deadline = start + 4_100;
    const cta = document.querySelector(
      '[data-choreography-target="primary-cta"] a',
    ) as HTMLAnchorElement | null;
    if (!cta) {
      return { found: false as const };
    }

    let clickCount = 0;
    const onClick = (e: Event) => {
      e.preventDefault();
      clickCount += 1;
    };
    cta.addEventListener("click", onClick);

    let sawHollowPhase = false;
    let sawCurtainSweep = false;
    let earlyClickCheck: { hitLinkDirectly: boolean; hitIsOverlay: boolean; clicked: boolean } | null =
      null;

    while (performance.now() < deadline) {
      const outline = cta.querySelector("[data-primary-cta-outline]") as HTMLElement | null;
      const fill = cta.querySelector("[data-primary-cta-fill]") as HTMLElement | null;
      const ghostLabel = cta.querySelector("[data-wireframe-ghost]") as HTMLElement | null;
      const darkLabel = cta.querySelector("[data-primary-cta-label]") as HTMLElement | null;

      if (outline && fill && ghostLabel) {
        const outlineOpacity = Number(getComputedStyle(outline).opacity);
        const ghostOpacity = Number(getComputedStyle(ghostLabel).opacity);
        const fillClip = getComputedStyle(fill).clipPath;
        const fillHidden = fillClip.includes("100%");

        if (outlineOpacity > 0 && ghostOpacity > 0 && fillHidden) {
          sawHollowPhase = true;
        }

        if (
          !fillHidden &&
          fillClip.includes("inset") &&
          !fillClip.includes("inset(0px 0px 0px 0px)") &&
          darkLabel &&
          getComputedStyle(darkLabel).clipPath.includes("inset")
        ) {
          sawCurtainSweep = true;
        }

        if (!earlyClickCheck && outlineOpacity > 0) {
          const rect = cta.getBoundingClientRect();
          const hit = document.elementFromPoint(
            rect.left + rect.width / 2,
            rect.top + rect.height / 2,
          );
          const hitIsOverlay = Boolean(hit?.closest("[data-choreography-overlay]"));
          const hitLinkDirectly = hit === cta || cta.contains(hit);
          if (hitLinkDirectly) {
            cta.click();
          }
          earlyClickCheck = {
            hitLinkDirectly,
            hitIsOverlay,
            clicked: clickCount > 0,
          };
        }
      }

      if (sawHollowPhase && sawCurtainSweep && earlyClickCheck) {
        break;
      }

      await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
    }

    cta.removeEventListener("click", onClick);

    return {
      found: true as const,
      sawHollowPhase,
      sawCurtainSweep,
      earlyClickCheck,
    };
  });

  expect(observations.found).toBe(true);
  if (observations.found) {
    expect(observations.sawHollowPhase).toBe(true);
    expect(observations.sawCurtainSweep).toBe(true);
    expect(observations.earlyClickCheck).toEqual({
      hitLinkDirectly: true,
      hitIsOverlay: false,
      clicked: true,
    });
  }

  // Wait for complete settlement
  await expect(page.locator("[data-choreography-state]")).toHaveAttribute(
    "data-choreography-state",
    "complete",
    { timeout: 6_000 },
  );

  const cta = page.getByRole("link", { name: "Get in touch", exact: true });
  await expect(cta).toBeVisible();
  await expect(cta).toHaveAttribute("href", "mailto:me@danilomoura.dev.br");
  expect((await cta.textContent())?.trim()).toBe("Get in touch");

  // All temporary CTA wireframe/curtain overlays must be unmounted
  await expect(cta.locator("[data-primary-cta-outline]")).toHaveCount(0);
  await expect(cta.locator("[data-primary-cta-fill]")).toHaveCount(0);
  await expect(cta.locator("[data-wireframe-ghost]")).toHaveCount(0);

  // Settled exact resting styles: dark #171717 text on solid white background
  const settledStyles = await cta.evaluate((el) => {
    const style = getComputedStyle(el);
    return {
      backgroundColor: style.backgroundColor,
      color: style.color,
    };
  });
  expect(settledStyles.backgroundColor).toBe("rgb(255, 255, 255)");
  expect(settledStyles.color).toBe("rgb(23, 23, 23)");
});

test("Primary CTA white fill curtain edge stays synced with dark and ghost label clips at mid-sweep", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await fulfillGoogleFontsImmediately(page);

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("[data-choreography-state]")).toHaveAttribute(
    "data-choreography-state",
    "running",
  );

  const samples = await page.evaluate(async () => {
    const parseInset = (raw: string, sizePx: number) => {
      const match = raw.match(/inset\(([^)]+)\)/);
      if (!match) return null;
      const tokens = match[1].trim().split(/\s+/);
      const toPx = (tok: string) => {
        const val = parseFloat(tok);
        if (Number.isNaN(val)) return 0;
        return tok.endsWith("%") ? (val / 100) * sizePx : val;
      };
      if (tokens.length === 1) {
        const all = toPx(tokens[0]);
        return { right: all, left: all };
      }
      if (tokens.length === 2) {
        const lr = toPx(tokens[1]);
        return { right: lr, left: lr };
      }
      if (tokens.length === 3) {
        const lr = toPx(tokens[1]);
        return { right: lr, left: lr };
      }
      return { right: toPx(tokens[1]), left: toPx(tokens[3]) };
    };

    const cta = document.querySelector<HTMLAnchorElement>(
      '[data-choreography-target="primary-cta"] a',
    );
    if (!cta) return [];

    const deadline = performance.now() + 4_100;
    const collected: Array<{
      fillT: number;
      fillEdgeX: number;
      darkEdgeX: number;
      ghostEdgeX: number;
      darkDeltaPx: number;
      ghostDeltaPx: number;
    }> = [];

    let capturedEarly = false;
    let capturedLate = false;

    while (performance.now() < deadline && (!capturedEarly || !capturedLate)) {
      const fill = cta.querySelector<HTMLElement>("[data-primary-cta-fill]");
      const darkLabel = cta.querySelector<HTMLElement>("[data-primary-cta-label]");
      const ghostLabel = cta.querySelector<HTMLElement>("[data-wireframe-ghost]");

      if (fill && darkLabel && ghostLabel) {
        const fillRect = fill.getBoundingClientRect();
        const labelRect = darkLabel.getBoundingClientRect();
        const ghostRect = ghostLabel.getBoundingClientRect();
        const fillLocalW = fill.offsetWidth || fillRect.width;
        const labelLocalW = darkLabel.offsetWidth || labelRect.width;
        const ghostLocalW = ghostLabel.offsetWidth || ghostRect.width;
        const fillScaleX = fillLocalW > 0 ? fillRect.width / fillLocalW : 1;
        const labelScaleX = labelLocalW > 0 ? labelRect.width / labelLocalW : 1;
        const ghostScaleX = ghostLocalW > 0 ? ghostRect.width / ghostLocalW : 1;

        const fillInset = parseInset(fill.style.clipPath, fillLocalW);
        const darkInset = parseInset(darkLabel.style.clipPath, labelLocalW);
        const ghostInset = parseInset(ghostLabel.style.clipPath, ghostLocalW);

        if (fillInset && darkInset && ghostInset && fillLocalW > 0) {
          const fillT = 1 - fillInset.right / fillLocalW;
          const isEarly = !capturedEarly && fillT >= 0.2 && fillT <= 0.35;
          const isLate = !capturedLate && fillT >= 0.65 && fillT <= 0.8;

          if (isEarly || isLate) {
            const fillEdgeX = fillRect.left + (fillLocalW - fillInset.right) * fillScaleX;
            const darkEdgeX = labelRect.left + (labelLocalW - darkInset.right) * labelScaleX;
            const ghostEdgeX = ghostRect.left + ghostInset.left * ghostScaleX;
            collected.push({
              fillT,
              fillEdgeX,
              darkEdgeX,
              ghostEdgeX,
              darkDeltaPx: Math.abs(darkEdgeX - fillEdgeX),
              ghostDeltaPx: Math.abs(ghostEdgeX - fillEdgeX),
            });
            if (isEarly) capturedEarly = true;
            if (isLate) capturedLate = true;
          }
        }
      }

      await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
    }

    return collected;
  });

  expect(samples.length).toBeGreaterThanOrEqual(1);
  for (const s of samples) {
    expect(s.darkDeltaPx, `dark label edge drifted at fillT=${s.fillT.toFixed(2)}`).toBeLessThanOrEqual(2);
    expect(s.ghostDeltaPx, `ghost label edge drifted at fillT=${s.fillT.toFixed(2)}`).toBeLessThanOrEqual(2);
  }
});

test("Real Playwright clicks succeed immediately on Social Link and Primary CTA while revealing", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await fulfillGoogleFontsImmediately(page);

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("[data-choreography-state]")).toHaveAttribute(
    "data-choreography-state",
    "running",
  );

  // Prevent navigation while recording clicks on anchors.
  await page.evaluate(() => {
    const win = window as unknown as { __clickedHrefs?: string[] };
    win.__clickedHrefs = [];
    document.addEventListener(
      "click",
      (e) => {
        const anchor = (e.target as HTMLElement | null)?.closest("a");
        if (anchor) {
          e.preventDefault();
          win.__clickedHrefs?.push(anchor.getAttribute("href") || "");
        }
      },
      true,
    );
  });

  // Wait until the first Social Link starts revealing (before choreography completes)
  await page.waitForFunction(() => {
    const first = document.querySelector('[data-choreography-target="social-stack"] a');
    return first ? getComputedStyle(first).pointerEvents === "auto" : false;
  });

  const linkedIn = page.getByRole("link", { name: "LinkedIn", exact: true });
  await linkedIn.click({ timeout: 2_000 });

  // Wait until Primary CTA starts revealing
  await page.waitForFunction(() => {
    const cta = document.querySelector('[data-choreography-target="primary-cta"] a');
    return cta ? getComputedStyle(cta).pointerEvents === "auto" : false;
  });

  const cta = page.getByRole("link", { name: "Get in touch", exact: true });
  await cta.click({ timeout: 2_000 });

  const clickedHrefs = await page.evaluate(
    () => (window as unknown as { __clickedHrefs?: string[] }).__clickedHrefs ?? [],
  );
  expect(clickedHrefs).toContain("https://www.linkedin.com/in/danilosantos-moura/");
  expect(clickedHrefs).toContain("mailto:me@danilomoura.dev.br");
});

test("Footer drafts in via fine-stroke reveal during 3.75–4.10s as Drafting Guides fade to zero", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await fulfillGoogleFontsImmediately(page);

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("[data-choreography-state]")).toHaveAttribute(
    "data-choreography-state",
    "running",
  );

  const draftedFooterTexts = await page.evaluate(async () => {
    const start = performance.now();
    const deadline = start + 4_250;
    const footer = document.querySelector("footer");
    if (!footer) return [];

    const seen = new Set<string>();
    while (performance.now() < deadline) {
      const ghosts = Array.from(footer.querySelectorAll<HTMLElement>("[data-wireframe-ghost]"));
      for (const g of ghosts) {
        if (
          Number(getComputedStyle(g).opacity) > 0 &&
          g.classList.contains("wireframe-outline-fine")
        ) {
          const text = g.getAttribute("data-wireframe-text");
          if (text) seen.add(text);
        }
      }
      if (seen.size >= 4) {
        break;
      }
      await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
    }
    return Array.from(seen);
  });

  const expectedYear = new Date().getFullYear();
  expect(draftedFooterTexts).toContain(`© ${expectedYear} Danilo Moura. All rights reserved.`);
  expect(draftedFooterTexts).toContain("Privacy");
  expect(draftedFooterTexts).toContain("danilomoura.me");
  expect(draftedFooterTexts).toContain("danilomoura.dev.br");

  await expect(page.locator("[data-choreography-state]")).toHaveAttribute(
    "data-choreography-state",
    "complete",
    { timeout: 6_000 },
  );

  // Guides must fade completely to opacity 0
  const guidesOpacity = await page.evaluate(() => {
    const guides = document.querySelector("[data-choreography-guides]");
    return guides ? Number(getComputedStyle(guides).opacity) : 0;
  });
  expect(guidesOpacity).toBe(0);

  // Temporary ghost layers unmounted and exact footer semantics preserved
  await expect(page.locator("footer [data-wireframe-ghost]")).toHaveCount(0);

  const year = new Date().getFullYear();
  await expect(page.locator("footer")).toContainText(
    `© ${year} Danilo Moura. All rights reserved.`,
  );

  const expectedFooterLinks = [
    { name: "Privacy", href: "/privacy.html" },
    { name: "danilomoura.me", href: "https://danilomoura.me" },
    { name: "danilomoura.dev.br", href: "https://danilomoura.dev.br" },
  ] as const;

  for (const { name, href } of expectedFooterLinks) {
    const link = page.getByRole("link", { name, exact: true });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", href);
    expect((await link.textContent())?.trim()).toBe(name);
  }
});

test("Settled links preserve hover/tap scale feedback, focus-visible ring, and replay on reload", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await fulfillGoogleFontsImmediately(page);

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("[data-choreography-state]")).toHaveAttribute(
    "data-choreography-state",
    "complete",
    { timeout: 7_000 },
  );

  const linkedIn = page.getByRole("link", { name: "LinkedIn", exact: true });
  await linkedIn.hover();
  await expect
    .poll(
      async () => {
        const transform = await linkedIn.evaluate((el) => getComputedStyle(el).transform);
        return transform;
      },
      { timeout: 1_500 },
    )
    .toMatch(/matrix\(1\.0/);

  // Check tap scale feedback (whileTap scale 0.985)
  const linkedInBox = await linkedIn.boundingBox();
  expect(linkedInBox).not.toBeNull();
  if (linkedInBox) {
    await page.mouse.move(
      linkedInBox.x + linkedInBox.width / 2,
      linkedInBox.y + linkedInBox.height / 2,
    );
    await page.mouse.down();
    await expect
      .poll(
        async () => {
          const transform = await linkedIn.evaluate((el) => getComputedStyle(el).transform);
          return transform;
        },
        { timeout: 1_500 },
      )
      .toMatch(/matrix\(0\.9/);
    await page.mouse.up();
  }

  const cta = page.getByRole("link", { name: "Get in touch", exact: true });
  await cta.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(cta).toBeFocused();
  const focusStyle = await cta.evaluate((el) => {
    const s = getComputedStyle(el);
    return { boxShadow: s.boxShadow, outlineStyle: s.outlineStyle };
  });
  expect(focusStyle.boxShadow).not.toBe("none");

  // Full reload replays the entrance choreography from Phase 1
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.locator("[data-choreography-state]")).toHaveAttribute(
    "data-choreography-state",
    "running",
  );
  await expect(page.locator("[data-choreography-monogram]")).toBeVisible();
});

test("Mobile viewport completes Phase 4 cleanly without horizontal overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await fulfillGoogleFontsImmediately(page);

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("[data-choreography-state]")).toHaveAttribute(
    "data-choreography-state",
    "running",
  );

  await expect(page.locator("[data-choreography-state]")).toHaveAttribute(
    "data-choreography-state",
    "complete",
    { timeout: 7_000 },
  );

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);

  for (const { name } of EXPECTED_SOCIAL_LINKS) {
    await expect(page.getByRole("link", { name, exact: true })).toBeVisible();
  }
  await expect(page.getByRole("link", { name: "Get in touch", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Privacy", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "danilomoura.me", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "danilomoura.dev.br", exact: true })).toBeVisible();

  const guidesOpacity = await page.evaluate(() => {
    const guides = document.querySelector("[data-choreography-guides]");
    return guides ? Number(getComputedStyle(guides).opacity) : 0;
  });
  expect(guidesOpacity).toBe(0);
});

test("prefers-reduced-motion renders Social Links, Primary CTA, and Footer immediately settled", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await fulfillGoogleFontsImmediately(page);

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("[data-choreography-state]")).toHaveAttribute(
    "data-choreography-state",
    "reduced",
  );

  await expect(page.locator("[data-border-trace]")).toHaveCount(0);
  await expect(page.locator("[data-primary-cta-outline]")).toHaveCount(0);
  await expect(page.locator("[data-primary-cta-fill]")).toHaveCount(0);
  await expect(page.locator("[data-wireframe-ghost]")).toHaveCount(0);
  await expect(page.locator("[data-choreography-overlay]")).toHaveCount(0);

  for (const { name, href } of EXPECTED_SOCIAL_LINKS) {
    const link = page.getByRole("link", { name, exact: true });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", href);
    expect((await link.textContent())?.trim()).toBe(name);
  }

  const cta = page.getByRole("link", { name: "Get in touch", exact: true });
  await expect(cta).toBeVisible();
  await expect(cta).toHaveAttribute("href", "mailto:me@danilomoura.dev.br");
  expect((await cta.textContent())?.trim()).toBe("Get in touch");
  const ctaStyles = await cta.evaluate((el) => ({
    backgroundColor: getComputedStyle(el).backgroundColor,
    color: getComputedStyle(el).color,
  }));
  expect(ctaStyles.backgroundColor).toBe("rgb(255, 255, 255)");
  expect(ctaStyles.color).toBe("rgb(23, 23, 23)");

  await expect(page.getByRole("link", { name: "Privacy", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "danilomoura.me", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "danilomoura.dev.br", exact: true })).toBeVisible();
});
