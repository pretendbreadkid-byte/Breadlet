/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Shown in the version pop-up (lib/version.ts): which commit Render built, and when.
  env: {
    NEXT_PUBLIC_BUILD_COMMIT: (process.env.RENDER_GIT_COMMIT || '').slice(0, 7),
    NEXT_PUBLIC_BUILD_TIME: new Date().toISOString(),
  },
  compiler: { removeConsole: process.env.NODE_ENV === 'production' ? { exclude: ['error'] } : false },
};

export default nextConfig;
