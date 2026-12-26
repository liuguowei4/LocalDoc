import { defineConfig } from '@playwright/test'

const { TB_KEY: key, TB_SECRET: secret, TB_TUNNEL: tunnelIdentifier, TB_TARGET: target } = process.env
if (!key || !secret || !tunnelIdentifier) {
  throw new Error('TestingBot requires TB_KEY, TB_SECRET and TB_TUNNEL.')
}

// TestingBot calls the macOS WebKit capability "safari". Playwright drives WebKit.
const browsers = [
  { name: 'macos-webkit', platform: 'TAHOE', browser: 'safari', engine: 'webkit' },
  { name: 'macos-chrome', platform: 'TAHOE', browser: 'chrome', engine: 'chromium' },
  { name: 'macos-firefox', platform: 'TAHOE', browser: 'firefox', engine: 'firefox' },
  { name: 'windows-chrome', platform: 'WIN11', browser: 'chrome', engine: 'chromium' },
  { name: 'windows-firefox', platform: 'WIN11', browser: 'firefox', engine: 'firefox' },
] as const

const selected = browsers.filter(({ name }) => name === target || name.split('-')[0] === target)
if (!selected.length) throw new Error('Unknown or missing TB_TARGET.')

export default defineConfig({
  testDir: './tests',
  testMatch: '**/locale.spec.ts',
  grep: /@testingbot\b/,
  forbidOnly: true,
  workers: 2,
  timeout: 180_000,
  expect: { timeout: 30_000 },
  reporter: 'list',
  use: {
    baseURL: 'http://local.testingbot.com:24197',
    viewport: { width: 1440, height: 900 },
  },
  projects: selected.map(({ name, platform, browser, engine }) => {
    const capabilities = {
      platform,
      browserName: browser,
      browserVersion: 'latest',
      'tb:options': { key, secret, tunnelIdentifier, build: tunnelIdentifier, name: 'LocalDoc PDF · ' + name },
    }
    const query = encodeURIComponent(JSON.stringify(capabilities))
    return {
      name,
      metadata: { testingbot: true },
      use: {
        browserName: engine,
        connectOptions: {
          wsEndpoint: 'wss://cloud.testingbot.com/playwright?capabilities=' + query,
          timeout: 120_000,
        },
      },
    }
  }),
})
