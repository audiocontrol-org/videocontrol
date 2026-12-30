module.exports = {
  root: true,
  env: {
    browser: true,
    es2022: true,
    node: true,
  },
  extends: [
    'eslint:recommended',
    'plugin:@typescript-eslint/recommended',
    'prettier',
  ],
  parser: '@typescript-eslint/parser',
  parserOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
  },
  plugins: ['@typescript-eslint'],
  rules: {
    '@typescript-eslint/no-unused-vars': [
      'error',
      { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
    ],
    '@typescript-eslint/no-explicit-any': 'warn',
  },
  overrides: [
    {
      // A picture depends only on the animation, its files, its seed and the time
      files: ['modules/animation/src/**/*.{ts,tsx}', 'examples/**/*.{ts,tsx}'],
      rules: {
        'no-restricted-properties': [
          'error',
          {
            object: 'Math',
            property: 'random',
            message: 'Use seededRandom, so that a picture can be drawn again.',
          },
          {
            object: 'Date',
            property: 'now',
            message:
              'A picture depends on its time in the animation, not the clock.',
          },
          {
            object: 'performance',
            property: 'now',
            message:
              'A picture depends on its time in the animation, not the clock.',
          },
        ],
      },
    },
  ],
  ignorePatterns: [
    'dist',
    'node_modules',
    '*.config.js',
    '*.config.ts',
    'modules/text-overlay',
  ],
}
