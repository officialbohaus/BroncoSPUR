import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
    // Local-only: .claude holds agent worktrees (project copies that would be linted twice); coverage holds generated report JS.
    // site/.astro holds the docs site's generated types.
    globalIgnores(['dist', 'coverage', '.claude', 'site/.astro', 'site/tools/*/.astro']),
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
        rules: {
            "@typescript-eslint/no-explicit-any": "off",
            // Core max-len is deprecated but kept until ESLint 11; switch to @stylistic/max-len then.
            "max-len": ["warn", { code: 160, ignoreStrings: true, ignoreTemplateLiterals: true, ignoreUrls: true, ignoreRegExpLiterals: true }]
        }
    },
])
