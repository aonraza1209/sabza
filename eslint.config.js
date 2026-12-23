// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: [
      'dist/*',
      'supabase/functions/*',
      'playwright-report/*',
      'test-results/*',
      'strix_runs/*',
    ],
  },
  {
    rules: {
      // Never render user or AI content as raw HTML.
      'react/no-danger': 'error',
      'no-eval': 'error',
      'no-implied-eval': 'error',
    },
  },
]);
