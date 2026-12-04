
/// <reference types="node" />

import { defineConfig } from '@playwright/test';

export default defineConfig({
    testDir: './e2e',
    reporter: 'html',
    use: {
        baseURL: process.env.E2E_BASE_URL
            || 'http://localhost:4200',
        browserName: 'chromium',
        screenshot: 'only-on-failure',
        trace: 'retain-on-failure',
    },
});
