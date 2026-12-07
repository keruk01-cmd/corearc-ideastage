import {defineConfig} from '@playwright/test';
import base from './playwright.config';
export default defineConfig({...base, testDir: 'e2e-local', outputDir:'test-results-local', reporter:[['list'],['json',{outputFile:'test-results-local/results.json'}]], webServer: {command: 'npm run demo:chatgpt', url: 'http://127.0.0.1:8789', reuseExistingServer: true}, use: {...base.use, baseURL: 'http://127.0.0.1:8789'}});
