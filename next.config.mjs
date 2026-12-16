/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    // The saved records are read from disk at run time, so make sure the
    // hosting build ships them with the server code.
    outputFileTracingIncludes: {
      '/api/**': ['./data/*.json'],
    },
  },
};

export default nextConfig;
