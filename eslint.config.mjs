import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

const config = [
  { ignores: ['.next/**', 'node_modules/**', '.recovery/**', 'next-env.d.ts', 'playwright-report/**', 'test-results/**', 'graphify-out/**'] },
  ...nextVitals,
  ...nextTs,
];
export default config;
