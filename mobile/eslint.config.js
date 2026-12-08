// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const globals = require('globals');

module.exports = defineConfig([
  expoConfig,
  { ignores: ['dist/*', 'src/pictureAssets.ts'] },
  // Build helpers run in Node, not in the app.
  { files: ['scripts/**/*.cjs'], languageOptions: { globals: globals.node, sourceType: 'commonjs' } },
]);
