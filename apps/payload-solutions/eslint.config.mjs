import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTs from 'eslint-config-next/typescript'

const eslintConfig = [
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'warn',
        { args: 'after-used', argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^(_|ignore)' },
      ],
    },
  },
  {
    // Vendored shadcn/ui and Better Auth UI components (the Payload Stack account area): kept as
    // the registries ship them, so their upstream lint exceptions come along.
    files: ['src/components/ui/**', 'src/components/auth/**', 'src/hooks/**'],
    rules: {
      'react-hooks/exhaustive-deps': 'off',
      'react-hooks/set-state-in-effect': 'off',
      'react-hooks/refs': 'off',
      'react-hooks/immutability': 'off',
      'react-hooks/preserve-manual-memoization': 'off',
      '@typescript-eslint/no-unused-vars': 'off',
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-empty-object-type': 'warn',
      '@next/next/no-img-element': 'off',
    },
  },
  {
    // Payload Stack modules, kept in step with templates/payload-stack, which lints these as warnings.
    files: ['src/emails/**', 'src/scheduler/**', 'src/lib/auth/**', 'src/tenancy/**', 'src/consent/**'],
    rules: {
      '@typescript-eslint/ban-ts-comment': 'warn',
      '@typescript-eslint/no-empty-object-type': 'warn',
      '@typescript-eslint/no-explicit-any': 'warn',
    },
  },
  {
    // Generated code and Payload's own admin route files.
    ignores: ['.next/', '.source/', 'src/migrations/', 'src/payload-types.ts', 'src/app/(payload)/admin/importMap.js'],
  },
]

export default eslintConfig
