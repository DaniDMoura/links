import { existsSync, mkdirSync } from "node:fs";
import { chromium, defineConfig } from "@playwright/test";

function resolveChromiumExecutablePath(): string | undefined {
  const configured = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  if (configured) {
    return configured;
  }

  const playwrightDefault = chromium.executablePath();
  if (playwrightDefault && existsSync(playwrightDefault)) {
    return playwrightDefault;
  }

  if (existsSync("/usr/bin/chromium")) {
    return "/usr/bin/chromium";
  }

  return undefined;
}

const PORT = Number(process.env.PLAYWRIGHT_PORT ?? 4173);
const usePreview = Boolean(process.env.CI) || process.env.PLAYWRIGHT_USE_PREVIEW === "1";
const executablePath = resolveChromiumExecutablePath();
const pwHome = "/tmp/pw-home";

mkdirSync(`${pwHome}/.config`, { recursive: true });
mkdirSync(`${pwHome}/.cache`, { recursive: true });

export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  fullyParallel: true,
  workers: process.env.CI ? 1 : 2,
  retries: 0,
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    headless: true,
    launchOptions: {
      ...(executablePath ? { executablePath } : {}),
      args: ["--no-sandbox", "--disable-crash-reporter"],
      env: {
        ...process.env,
        HOME: pwHome,
        XDG_CONFIG_HOME: `${pwHome}/.config`,
        XDG_CACHE_HOME: `${pwHome}/.cache`,
      },
    },
  },
  webServer: {
    command: usePreview
      ? `./node_modules/.bin/vite preview --host 127.0.0.1 --port ${PORT} --strictPort`
      : `./node_modules/.bin/vite --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: false,
  },
});
