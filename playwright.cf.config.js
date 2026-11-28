const { defineConfig } = require("@playwright/test");

module.exports = defineConfig({
  testDir: "./tests",
  testMatch: "cf-smoke.spec.js",
  timeout: 90_000,
  expect: { timeout: 20_000 },
  use: {
    baseURL: "http://127.0.0.1:8787",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "npx --yes wrangler@4 dev --port 8787 --ip 127.0.0.1 --local",
    url: "http://127.0.0.1:8787/",
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
