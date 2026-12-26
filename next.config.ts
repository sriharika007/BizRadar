import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

/** Answered by the Python server. The browser asks our own address, so the login cookie stays with the site. */
const PASSED_ON = ["/area-analysis", "/town", "/api/:path*"];

const passOn = (server: string): NextConfig => ({
  skipTrailingSlashRedirect: true,
  rewrites: async () => PASSED_ON.map((source) => ({ source, destination: `${server}${source}` })),
});

/** The address of the backend project on Vercel. */
function backend() {
  const address = process.env.BACKEND_URL?.trim().replace(/\/+$/, "");
  if (!address) {
    throw new Error("BACKEND_URL is missing. In this Vercel project open Settings, Environment Variables, add BACKEND_URL with the address of the backend project (such as https://bizradar-api.vercel.app), then deploy again.");
  }
  return /^https?:\/\//.test(address) ? address : `https://${address}`;
}

/**
 * On Vercel the site and its API are two projects, and the site passes API calls on.
 * Anywhere else the site is built into plain files in out/, which the Python server
 * hands out next to its API. While developing, Next serves the pages itself.
 */
export default function config(phase: string): NextConfig {
  const shared: NextConfig = { trailingSlash: true, images: { unoptimized: true } };
  if (process.env.VERCEL) return { ...shared, ...passOn(backend()) };

  const here: NextConfig = { ...shared, turbopack: { root: import.meta.dirname } };
  if (phase !== PHASE_DEVELOPMENT_SERVER) return { ...here, output: "export" };
  return { ...here, ...passOn(process.env.API_URL ?? "http://localhost:8000") };
}
