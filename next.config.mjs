/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  distDir: process.env.NEXT_DIST_DIR || ".next",
  eslint: { ignoreDuringBuilds: true },
  // Photos are already resized when uploaded; Cloudflare serves them as-is
  images: { unoptimized: true },
  experimental: { serverActions: { bodySizeLimit: "5mb" } },
  // Browser chunk files are named after their route folders, so the store's files were
  // "/_next/static/chunks/app/(store)/...". Brackets in those URLs sent some phones into a
  // redirect loop at Cloudflare (the script never loaded). Name the files without ( ) [ ].
  webpack(config, { isServer }) {
    if (!isServer) {
      const safe = (template) =>
        typeof template !== "string" || !template.includes("[name]")
          ? template
          : (pathData) => {
              const name = pathData.chunk?.name;
              if (!name || !/[()[\]]/.test(name)) return template;
              return template.replace("[name]", name.replace(/[()[\]]/g, "_"));
            };
      config.output.filename = safe(config.output.filename);
      config.output.chunkFilename = safe(config.output.chunkFilename);
    }
    return config;
  },
  // hungrybar.lk/build: a short link to share (Instagram bio, WhatsApp) that opens the pizza builder
  async redirects() {
    return [
      { source: "/build", destination: "/menu?build=1", permanent: false },
      // charity is for the owner's accounts only now: old links and bookmarks go to the home page
      { source: "/charity", destination: "/", permanent: false },
    ];
  },
};
export default nextConfig;
