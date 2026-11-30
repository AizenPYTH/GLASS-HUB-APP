// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'coverage/*', 'supabase/functions/*', '.expo/*'],
  },
  {
    rules: {
      // Interdit les journaux oubliés en production (utiliser src/lib/logger).
      'no-console': ['warn', { allow: ['warn', 'error'] }],
    },
  },
  {
    // Scripts de vérification locale : leur sortie console est le résultat attendu.
    files: ['e2e/**'],
    rules: { 'no-console': 'off' },
  },
]);
