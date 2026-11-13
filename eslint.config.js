import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist'] },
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
    // Los adaptadores de Supabase reciben filas JSON sin tipos generados. Se
    // mantienen estas dos reglas fuera de esa capa hasta generar database.types.
    files: ['src/Backend/**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      'no-useless-catch': 'off',
    },
  },
  {
    // Estos modulos exponen Provider + hook como una API unica. La separacion
    // solo beneficiaria al hot reload del entorno de desarrollo.
    files: [
      'src/Frontend/auth/AuthContext.tsx',
      'src/Frontend/layouts/state/*Context.tsx',
    ],
    rules: {
      'react-refresh/only-export-components': 'off',
    },
  }
);
