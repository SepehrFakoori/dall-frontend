import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  use: { baseURL: 'http://127.0.0.1:5174', trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], channel: 'chrome' } }],
  webServer: [
    { mode: 'demo', port: 5174 },
    { mode: 'dev', port: 5175 },
  ].map(({ mode, port }) => ({
    command: `node ./node_modules/vite/bin/vite.js --mode ${mode} --host 127.0.0.1 --port ${port} --strictPort`,
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: !process.env.CI,
    env: { VITE_API_URL: '/api', VITE_API_MODE: 'jwt' },
  })),
});
