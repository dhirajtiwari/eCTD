import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactCompiler: true,
  serverExternalPackages: [
    "@langchain/core",
    "@langchain/openai",
    "@langchain/langgraph",
    "langchain",
    "docx",
    "pdf-lib",
    "jszip",
  ],
};

export default nextConfig;
