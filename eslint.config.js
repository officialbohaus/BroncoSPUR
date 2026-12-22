import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

// The three layers (site/src/content/docs/Decisions/Layers.md): simulator, then Session, then UI. Each may
// import only from the ones before it. The patterns match both `#src/ui/…` and `../ui/…`.
const noUi = {
    // App.tsx and main.tsx are UI outside src/ui/; lucide-react draws icons and libavoid-js routes wires, both only for the screen.
    regex: '(^|/)ui/|(^|/)(App|main)\\.tsx$|^(react(-dom)?|lucide-react|libavoid-js)(/|$)|^@xyflow/',
    message: 'This layer has to work without a screen, so it can\'t import from the UI or React (Decisions/Layers.md).',
}
const noSession = {
    regex: '(^|/)session/',
    message: 'The simulator can\'t import from the Session, which is built on it (Decisions/Layers.md).',
}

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
    {
        // The built-in circuits are plain data for the simulator, so they keep to its rule.
        files: ['{src,test}/{sim,templates}/**/*.{ts,tsx}'],
        rules: { 'no-restricted-imports': ['error', { patterns: [noUi, noSession] }] },
    },
    {
        files: ['{src,test}/session/**/*.{ts,tsx}'],
        rules: { 'no-restricted-imports': ['error', { patterns: [noUi] }] },
    },
])
