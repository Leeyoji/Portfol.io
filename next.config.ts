import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Pictures carry ?v=<modified time>, so replacing a file shows up straight away.
    localPatterns: [{ pathname: "/pictures/**" }, { pathname: "/music/**" }],
  },
};

export default nextConfig;
