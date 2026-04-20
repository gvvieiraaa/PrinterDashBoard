module.exports = {
  settings: {
    next: {
      rootDir: ['apps/web/'],
    },
    'import/resolver': {
      typescript: {
        project: ['./apps/web/tsconfig.json'],
      },
    },
  },
  overrides: [
    {
      files: ['next-env.d.ts'],
      rules: {
        '@typescript-eslint/triple-slash-reference': 'off',
      },
    },
    {
      files: ['**/*.ts', '**/*.tsx'],
      rules: {
        '@next/next/no-html-link-for-pages': 'off',
      },
    },
  ],
  extends: ['../../packages/config/eslint/base.cjs', 'plugin:@next/next/recommended'],
};
