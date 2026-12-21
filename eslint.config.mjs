import tseslint from 'typescript-eslint';
import playwright from 'eslint-plugin-playwright';

export default [
  ...tseslint.configs.recommendedTypeChecked,
  {
    // Type-aware rules read types from tsconfig.json
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    // This file is JavaScript and sits outside tsconfig.json
    files: ['**/*.mjs'],
    ...tseslint.configs.disableTypeChecked,
  },
  {
    ...playwright.configs['flat/recommended'],
    files: ['tests/**'],
    settings: {
      playwright: {
        // Role test objects from fixtures/index.ts, so the plugin treats them as `test`
        globalAliases: {
          test: ['testGuest', 'testCustomer', 'testAdmin'],
        },
      },
    },
  },
];
