import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
    },
  },
  {
    // Stock shadcn files, kept byte-identical to the upstream registry so
    // upgrades stay mergeable. Upstream exports variants next to components
    // and sets state in use-mobile's effect; editing them to satisfy these
    // rules would fork them.
    files: [
      'src/components/badge.tsx',
      'src/components/button.tsx',
      'src/components/sidebar.tsx',
      'src/components/toggle.tsx',
      'src/hooks/use-mobile.ts',
    ],
    rules: {
      'react-refresh/only-export-components': 'off',
      'react-hooks/set-state-in-effect': 'off',
    },
  },
])
