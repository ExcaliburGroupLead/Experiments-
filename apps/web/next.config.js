/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@palm/shared"],
  experimental: {
    typedRoutes: true,
  },
};
module.exports = nextConfig;
