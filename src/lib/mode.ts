/**
 * Static build for GitHub Pages (`PAGES_EXPORT=1 next build`): no server and no API routes.
 * It starts from a public snapshot of postings (scripts/export-public.ts, no personal data) and
 * keeps the user's edits in the browser's localStorage (lib/local-store.ts).
 * Set at build time by next.config.ts.
 */
export const STATIC_SITE = process.env.NEXT_PUBLIC_STATIC_SITE === "1";
