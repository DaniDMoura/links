import { expect, test, type Page } from "@playwright/test";

const GOOGLE_FONTS_CSS_GLOB = "https://fonts.googleapis.com/**";
const GOOGLE_FONTS_BINARY_GLOB = "https://fonts.gstatic.com/**";

const EXPECTED_SOCIAL_LINKS = [
  { name: "LinkedIn", href: "https://www.linkedin.com/in/danilosantos-moura/" },
  { name: "X (Twitter)", href: "https://x.com/danilosmoura_" },
  { name: "GitHub", href: "https://github.com/DaniDMoura" },
  { name: "Email", href: "mailto:me@danilomoura.dev.br" },
  { name: "Lattes", href: "https://lattes.cnpq.br/7340361294745560" },
  { name: "Instagram", href: "https://www.instagram.com/danilosmoura_" },
] as const;

async function fulfillGoogleFontsImmediately(page: Page) {
  await page.route(GOOGLE_FONTS_CSS_GLOB, (route) =>
    route.fulfill({ status: 200, contentType: "text/css", body: "" }),
  );
  await page.route(GOOGLE_FONTS_BINARY_GLOB, (route) =>
    route.fulfill({ status: 200, contentType: "font/woff2", body: "" }),
  );
}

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
      const revealedFlags = links.map((a) => {
        const borderTrace = a.querySelector("[data-border-trace]");
        if (!borderTrace) {
          return true;
        }
        return Number(getComputedStyle(borderTrace).opacity) > 0;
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

      if (sawStagger && sawBorderTrace && sawLabelGhost && earlyClickCheck) {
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
      earlyClickCheck,
    };
  });

  expect(observations.linkCount).toBe(6);
  expect(observations.sawBorderTrace).toBe(true);
  expect(observations.sawStagger).toBe(true);
  expect(observations.sawLabelGhost).toBe(true);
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
      const outline = cta.querySelector("[data-cta-outline]") as HTMLElement | null;
      const fill = cta.querySelector("[data-cta-fill]") as HTMLElement | null;
      const ghostLabel = cta.querySelector("[data-wireframe-ghost]") as HTMLElement | null;
      const darkLabel = cta.querySelector("[data-cta-label]") as HTMLElement | null;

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
  await expect(cta.locator("[data-cta-outline]")).toHaveCount(0);
  await expect(cta.locator("[data-cta-fill]")).toHaveCount(0);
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

  const sawFooterDraft = await page.evaluate(async () => {
    const start = performance.now();
    const deadline = start + 4_250;
    const footer = document.querySelector("footer");
    if (!footer) return false;

    while (performance.now() < deadline) {
      const ghosts = Array.from(footer.querySelectorAll("[data-wireframe-ghost]")) as HTMLElement[];
      if (
        ghosts.some(
          (g) => Number(getComputedStyle(g).opacity) > 0 && g.classList.contains("wireframe-outline-fine"),
        )
      ) {
        return true;
      }
      await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
    }
    return false;
  });

  expect(sawFooterDraft).toBe(true);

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
  await expect(page.locator("[data-cta-outline]")).toHaveCount(0);
  await expect(page.locator("[data-cta-fill]")).toHaveCount(0);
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
