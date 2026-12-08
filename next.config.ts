import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Native / WASM packages used for local voice-over must not be bundled.
  serverExternalPackages: ["kokoro-js", "@huggingface/transformers", "onnxruntime-node", "sharp"],
};

export default nextConfig;
