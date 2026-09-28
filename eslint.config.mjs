import nextConfig from 'eslint-config-next';

const config = [
  ...nextConfig,
  {
    ignores: ['.next/**', 'out/**', 'dist/**', 'coverage/**'],
  },
];

export default config;
