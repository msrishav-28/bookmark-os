import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir:'tests/e2e',testMatch:'*.spec.ts',workers:1,timeout:120000,
  // Development routes compile on first use, including in the isolated acceptance server.
  expect:{timeout:15000},
  use:{baseURL:'http://localhost:3100',viewport:{width:1440,height:1000},trace:'retain-on-failure',channel:process.env.PLAYWRIGHT_CHANNEL||'chromium'},
  webServer:{command:'node tests/e2e/server.mjs',url:'http://localhost:3100',timeout:120000,reuseExistingServer:false},
});
