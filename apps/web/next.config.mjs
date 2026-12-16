import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isStandalone = process.env.NEXT_STANDALONE === 'true';

/** @type {import('next').NextConfig} */
const nextConfig = {
  distDir: process.env.NEXT_DIST_DIR || '.next',
  compress: true,
  poweredByHeader: false,
  ...(isStandalone
    ? {
        output: 'standalone',
        outputFileTracingRoot: path.join(__dirname, '../../'),
      }
    : {}),
  transpilePackages: ['@motel/shared'],
  eslint: {
    // Root ESLint flat config runs deterministically via `npm run lint` in the harness
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;
