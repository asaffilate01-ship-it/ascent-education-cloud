import { defineConfig, devices } from '@playwright/test';
import base from './playwright.config';

// Keep the default CI suite unchanged. Only this opt-in suite needs all three browser engines.
export default defineConfig({
  ...base,
  testMatch: '**/intake-review.spec.ts',
  workers: 2,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  use: { ...base.use, serviceWorkers: 'block' },
  projects: [
    ...['Pixel 7', 'Galaxy S9+', 'iPhone 15', 'iPad Pro 11', 'Desktop Safari'].map((name) => ({
      name,
      use: { ...devices[name] },
    })),
    ...[360, 768, 1440].map((width) => ({
      name: 'chromium-' + width,
      use: {
        browserName: 'chromium' as const,
        viewport: { width, height: 900 },
        hasTouch: width < 1000,
        isMobile: width < 1000,
      },
    })),
    { name: 'firefox', use: { ...devices['Desktop Firefox'], viewport: { width: 1280, height: 820 } } },
  ],
});
