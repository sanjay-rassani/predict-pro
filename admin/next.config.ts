import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Free hosting serves the dashboard as plain files, so it never goes to sleep.
  ...(process.env.STATIC_EXPORT === 'true' && { output: 'export', trailingSlash: true }),
};

export default nextConfig;
