import { defineConfig } from '@playwright/test'

const port = 24197
const baseURL = 'http://127.0.0.1:'+port
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  timeout: 90_000,
  expect: {timeout: 10_000},
  workers: 2,
  use: {
    baseURL,
    locale: 'zh-CN',
    channel: process.env.LOCALDOC_BROWSER || (process.platform==='win32'?'chrome':undefined),
    viewport: {width:1440,height:900},
    screenshot:'only-on-failure',
  },
  webServer: [{
    command: 'node scripts/serve.mjs',
    env: {PORT: String(port)},
    stdout: 'pipe',
    url:baseURL,
    reuseExistingServer:false,
  }, {
    command: 'node node_modules/vite/bin/vite.js --host 127.0.0.1 --strictPort --port 24198',
    url:'http://127.0.0.1:24198',
    reuseExistingServer:false,
  }],
})
