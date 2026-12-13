/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  eslint: { ignoreDuringBuilds: true },
  async redirects() {
    return [{ source: "/certificate", destination: "/record", permanent: true }];
  },
};
export default nextConfig;
