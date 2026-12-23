import { defineConfig } from '@playwright/test';
import base from './playwright.config';

// Real logins against a local Supabase. Build the app with that Supabase's address first.
export default defineConfig({ ...base, testDir: './e2e-real', retries: 0, workers: 1 });
