import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Photo uploads go through a server action. The browser shrinks them first, so this is headroom.
    serverActions: { bodySizeLimit: "4mb" },
  },
  // The bottle cut-out (src/lib/ai/bottle-cutout.ts) runs an open-source model with onnxruntime-node,
  // a native library: load it from node_modules as it is, and ship only its Linux x64 CPU files (the
  // GPU and other-platform files would push the server functions past Vercel's size limit).
  serverExternalPackages: ["onnxruntime-node"],
  outputFileTracingExcludes: {
    "*": [
      "node_modules/onnxruntime-node/bin/napi-v6/darwin/**",
      "node_modules/onnxruntime-node/bin/napi-v6/win32/**",
      "node_modules/onnxruntime-node/bin/napi-v6/linux/arm64/**",
      "node_modules/onnxruntime-node/bin/napi-v6/linux/x64/libonnxruntime_providers_cuda.so",
      "node_modules/onnxruntime-node/bin/napi-v6/linux/x64/libonnxruntime_providers_tensorrt.so",
    ],
  },
};

export default nextConfig;
