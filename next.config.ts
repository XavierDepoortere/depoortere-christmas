import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Permet d'ouvrir le serveur de dev depuis un téléphone sur le réseau local.
  allowedDevOrigins: ["192.168.1.179"],
};

export default nextConfig;
