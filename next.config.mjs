/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  distDir: process.env.NEXT_DIST_DIR || ".next",
  eslint: { ignoreDuringBuilds: true },
  // Photos are already resized when uploaded; Cloudflare serves them as-is
  images: { unoptimized: true },
  experimental: { serverActions: { bodySizeLimit: "5mb" } },
  // hungrybar.lk/build: a short link to share (Instagram bio, WhatsApp) that opens the pizza builder
  async redirects() {
    return [{ source: "/build", destination: "/menu?build=1", permanent: false }];
  },
};
export default nextConfig;
