export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:8000").replace(/\/$/, "");

export const site = {
  name: "BizRadar AI",
  short: "BizRadar",
  description:
    "Check a shop location before you sign the lease. See the competitors and demand mapped around it, and test whether your budget survives a bad month.",
};
