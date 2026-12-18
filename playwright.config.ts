import { defineConfig, devices } from '@playwright/test';

const PORT = 5174;
const PEER_PORT = 9123;

export default defineConfig({
  testDir: 'tests',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    ...devices['iPhone 13'],
    browserName: 'chromium',
    launchOptions: {
      executablePath: process.env.CHROME_PATH || undefined,
      // Let two browsers on one machine reach each other over WebRTC.
      args: ['--disable-features=WebRtcHideLocalIpsWithMdns', '--allow-loopback-in-peer-connection'],
    },
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: `node scripts/peer-server.mjs`,
      env: { PEER_PORT: String(PEER_PORT) },
      port: PEER_PORT,
      reuseExistingServer: true,
    },
    {
      command: `npx vite --port ${PORT} --strictPort`,
      env: { VITE_PEER_HOST: 'localhost', VITE_PEER_PORT: String(PEER_PORT), VITE_PEER_PATH: '/gamehub', VITE_PEER_SECURE: 'false' },
      port: PORT,
      reuseExistingServer: true,
    },
  ],
});
