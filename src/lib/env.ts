const clean = (url: string) => url.replace(/\/+$/, "");

/** Addresses given at build time. */
export const API_URL = clean(import.meta.env.VITE_API_URL || "http://localhost:5080");

export const WEBSITE_URL = clean(import.meta.env.VITE_WEBSITE_URL || "http://localhost:3000");
