import type { NextConfig } from 'next';

const config: NextConfig = {
  // Strict mode runs effects twice in development, which would send every top-up request, and its Jev call, twice.
  reactStrictMode: false,
  devIndicators: false,
  // Without these, `next dev` writes AGENTS.md into the project.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default config;
