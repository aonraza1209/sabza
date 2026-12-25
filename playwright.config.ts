import { defineConfig, devices } from '@playwright/test';

// Local: builds are served from dist/ on :8081 (run `npm run build:web` first).
// CI against a preview deploy: set E2E_BASE_URL to the Cloudflare preview URL.
const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:8081';

export default defineConfig({
  testDir: './e2e',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  // The service worker would answer before the stand-ins do. e2e/install.spec.ts turns it on.
  use: { baseURL, trace: 'retain-on-failure', serviceWorkers: 'block' },
  projects: [
    { name: 'phone', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : { command: 'npm run serve:web', url: baseURL, reuseExistingServer: !process.env.CI },
});
