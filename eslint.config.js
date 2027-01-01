import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'

const HARDCODED_TOKEN_HEX_PATTERN =
  '/(^|[^0-9a-fA-F])#(0c0c0c|141414|171717|f8f6f3|a3a3a3|737373|e5e5e5)(?![0-9a-fA-F])/i'

export default tseslint.config(
  { ignores: ['dist', 'playwright-report', 'test-results'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': [
        'warn',
        { allowConstantExport: true },
      ],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: `Literal[value=${HARDCODED_TOKEN_HEX_PATTERN}]`,
          message:
            'Use var(--color-*) design tokens from src/index.css instead of hardcoded token hex colors.',
        },
        {
          selector: `TemplateElement[value.raw=${HARDCODED_TOKEN_HEX_PATTERN}]`,
          message:
            'Use var(--color-*) design tokens from src/index.css instead of hardcoded token hex colors.',
        },
      ],
    },
  },
  {
    files: ['playwright.config.ts', 'e2e/**/*.ts'],
    languageOptions: {
      ecmaVersion: 2020,
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
  },
  {
    files: ['e2e/**/*.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'CallExpression[callee.property.name="waitForTimeout"]',
          message:
            'Avoid waitForTimeout in E2E tests; use expect.poll(...) or page.clock instead.',
        },
      ],
    },
  },
  {
    files: ['scripts/**/*.{js,mjs,ts}'],
    extends: [js.configs.recommended],
    languageOptions: {
      ecmaVersion: 2022,
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
  },
)
