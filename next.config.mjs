/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
  images: { unoptimized: true },
  trailingSlash: true,
  webpack: (config, { isServer }) => {
    if (!isServer) {
      // qpdf WASM and libheif reference Node builtins they never call in
      // the browser. Stub them so the lazy heavy chunks compile.
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
        crypto: false,
      };
    }
    return config;
  },
};
export default nextConfig;
