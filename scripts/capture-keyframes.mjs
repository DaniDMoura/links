import { spawn } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { createServer } from "node:net";
import { chromium } from "@playwright/test";

const TIMESTAMPS_SEC = [0.6, 1.7, 2.35, 3.3, 3.78, 4.45];
const VIEWPORTS = [
  { name: "desktop", width: 1280, height: 800 },
  { name: "mobile", width: 390, height: 844 },
];
const OUT_DIR = "playwright-report/keyframes";
const PW_HOME = "/tmp/pw-home";

function findFreePort() {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      if (!addr || typeof addr === "string") {
        server.close();
        reject(new Error("Could not allocate ephemeral port"));
        return;
      }
      const { port } = addr;
      server.close(() => resolve(port));
    });
    server.on("error", reject);
  });
}

function resolveChromiumExecutablePath() {
  const configured = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  if (configured) return configured;
  const playwrightDefault = chromium.executablePath();
  if (playwrightDefault && existsSync(playwrightDefault)) return playwrightDefault;
  if (existsSync("/usr/bin/chromium")) return "/usr/bin/chromium";
  return undefined;
}

async function waitForServer(url, timeoutMs = 15_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry until ready
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Preview server did not become ready at ${url}`);
}

async function run() {
  if (!existsSync("dist/index.html")) {
    throw new Error("dist/index.html not found — run `pnpm build` first.");
  }

  mkdirSync(OUT_DIR, { recursive: true });
  mkdirSync(`${PW_HOME}/.config`, { recursive: true });
  mkdirSync(`${PW_HOME}/.cache`, { recursive: true });

  const port = await findFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const server = spawn(
    "./node_modules/.bin/vite",
    ["preview", "--host", "127.0.0.1", "--port", String(port), "--strictPort"],
    { stdio: "ignore" },
  );

  let browser;
  try {
    await waitForServer(baseUrl);
    const executablePath = resolveChromiumExecutablePath();
    browser = await chromium.launch({
      ...(executablePath ? { executablePath } : {}),
      headless: true,
      args: ["--no-sandbox", "--disable-crash-reporter"],
      env: {
        ...process.env,
        HOME: PW_HOME,
        XDG_CONFIG_HOME: `${PW_HOME}/.config`,
        XDG_CACHE_HOME: `${PW_HOME}/.cache`,
      },
    });

    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
      });
      const page = await context.newPage();

      if (process.env.CAPTURE_ONLINE !== "1") {
        await page.route("https://fonts.googleapis.com/**", (route) =>
          route.fulfill({ status: 200, contentType: "text/css", body: "" }),
        );
        await page.route("https://fonts.gstatic.com/**", (route) =>
          route.fulfill({ status: 200, contentType: "font/woff2", body: "" }),
        );
      }

      await page.goto(baseUrl, { waitUntil: "domcontentloaded" });
      await page
        .locator('[data-choreography-state="running"]')
        .waitFor({ state: "attached", timeout: 5_000 });
      const startedAt = Date.now();

      for (const sec of TIMESTAMPS_SEC) {
        const waitMs = Math.max(0, startedAt + sec * 1000 - Date.now());
        if (waitMs > 0) {
          await new Promise((r) => setTimeout(r, waitMs));
        }
        const file = `${OUT_DIR}/${vp.name}-${sec.toFixed(2)}s.png`;
        await page.screenshot({ path: file });
        console.log(`captured ${file}`);
      }

      await context.close();
    }
  } finally {
    if (browser) await browser.close();
    server.kill("SIGTERM");
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
