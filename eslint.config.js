import js from '@eslint/js'
import globals from 'globals'
import react from 'eslint-plugin-react'
import reactHooks from 'eslint-plugin-react-hooks'
import mapstats from './tools/lint/boundaries.js'

export default [
  { ignores: ['dist', 'public'] },
  {
    files: ['**/*.{js,jsx,mjs}'],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals: { ...globals.browser, ...globals.node }, parserOptions: { ecmaFeatures: { jsx: true } } },
    plugins: { react, 'react-hooks': reactHooks, mapstats },
    settings: { react: { version: 'detect' } },
    rules: {
      ...js.configs.recommended.rules,
      ...react.configs.recommended.rules,
      'react/prop-types': 'off',
      'react/no-unescaped-entities': 'off',
      'no-unused-vars': ['error', { ignoreRestSiblings: true }],
      'react/react-in-jsx-scope': 'off',
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      'mapstats/country-imports': 'error',
      'mapstats/browser-imports': 'error',
      'mapstats/manifest-imports': 'error',
      'mapstats/prefill-raw': 'error',
      'mapstats/no-browser-env': 'error',
    },
  },
  {
    // Reports, compare, charts and the legend show real values; score ranges and standard scores are for scores only.
    files: ['src/components/{report,compare,charts}/**', 'src/components/{ReportPanel,CompareView,Legend}.jsx'],
    rules: {
      'no-restricted-imports': ['error', { paths: [
        { name: '../data/metrics.js', importNames: ['scoreRange'], message: 'Show real values (model.ranges, meterScale); score ranges are for scores only.' },
        { name: '../../data/metrics.js', importNames: ['scoreRange'], message: 'Show real values (model.ranges, meterScale); score ranges are for scores only.' },
        { name: '../data/standards.js', importNames: ['standardScore'], message: 'Show real values; standard scores are for scores only.' },
        { name: '../../data/standards.js', importNames: ['standardScore'], message: 'Show real values; standard scores are for scores only.' },
      ] }],
    },
  },
]
