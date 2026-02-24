import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Prevent Next.js SSR from trying to bundle Node.js-specific TF.js backends
  serverExternalPackages: ["@tensorflow/tfjs-node", "@tensorflow/tfjs-node-gpu"],

  // Turbopack-compatible resolve aliases
  // (face-api is dynamically imported in useEffect so Node built-ins are browser-side only)
  turbopack: {
    resolveAlias: {
      // Map Node built-ins to empty stubs in browser bundles
      fs: { browser: "false" },
      path: { browser: "false" },
      crypto: { browser: "false" },
    },
  },
};

export default nextConfig;
