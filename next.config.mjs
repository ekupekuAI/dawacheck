/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    // The saved records are read from disk at run time, so make sure the
    // hosting build ships them with every server route.
    outputFileTracingIncludes: {
      '/': ['./data/*.json'],
      '/api/**': ['./data/*.json'],
    },
  },
};

export default nextConfig;
