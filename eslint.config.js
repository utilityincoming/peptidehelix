import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import astro from 'eslint-plugin-astro';
import globals from 'globals';

export default [
  { ignores: ['dist/', '.astro/', 'node_modules/', '.vercel/'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...astro.configs.recommended,
  {
    rules: {
      // Never write untrusted strings as HTML. Use textContent / DOM APIs instead.
      'no-restricted-properties': ['error',
        { property: 'innerHTML', message: 'Use textContent or DOM APIs; innerHTML is banned site-wide.' },
        { property: 'outerHTML', message: 'Use DOM APIs; outerHTML is banned site-wide.' },
      ],
      'no-restricted-syntax': ['error',
        { selector: "CallExpression[callee.property.name='insertAdjacentHTML']", message: 'insertAdjacentHTML is banned site-wide.' },
        { selector: "CallExpression[callee.object.name='document'][callee.property.name='write']", message: 'document.write is banned.' },
      ],
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
    },
  },
  { files: ['scripts/**', '*.config.*'], languageOptions: { globals: globals.node } },
  { files: ['tests/**'], rules: { '@typescript-eslint/no-explicit-any': 'off' } },
];
