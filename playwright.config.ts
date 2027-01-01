import { existsSync } from "node:fs";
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

const executablePath = resolveChromiumExecutablePath();

export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  fullyParallel: true,
  workers: process.env.CI ? 1 : 2,
  retries: 0,
  use: {
    baseURL: "http://127.0.0.1:4173",
    headless: true,
    launchOptions: {
      ...(executablePath ? { executablePath } : {}),
      args: ["--no-sandbox", "--disable-crash-reporter"],
    },
  },
  webServer: {
    command: "./node_modules/.bin/vite --host 127.0.0.1 --port 4173 --strictPort",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: !process.env.CI,
  },
});
