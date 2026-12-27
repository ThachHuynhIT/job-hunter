import { decodeEntities, htmlToText, sleep } from "../text.ts";
import type { RawJob, WorkMode } from "../types.ts";
import { getText } from "./http.ts";

// ITviec public listing pages (robots.txt allows crawling except /subscriptions/new).
// We fetch a handful of pages slowly and only for personal use.
const BASE = "https://itviec.com";
const LISTINGS = [
  "/it-jobs/reactjs/ho-chi-minh-hcm",
  "/it-jobs/typescript/ho-chi-minh-hcm",
  "/it-jobs/javascript/ho-chi-minh-hcm",
  "/it-jobs/frontend-developer/ho-chi-minh-hcm",
  "/it-jobs/fullstack-developer/ho-chi-minh-hcm",
  "/it-jobs/nextjs/ho-chi-minh-hcm",
  "/it-jobs/nodejs/ho-chi-minh-hcm",
  "/it-jobs/reactjs?work_type=remote",
  "/it-jobs/typescript?work_type=remote",
  "/it-jobs/javascript?work_type=remote",
  "/it-jobs/html5/ho-chi-minh-hcm",
  "/it-jobs/css/ho-chi-minh-hcm",
  "/it-jobs/fullstack-developer?work_type=remote",
  "/it-jobs/frontend-developer?work_type=remote",
  // Hanoi (scored separately on /hn)
  "/it-jobs/reactjs/ha-noi",
  "/it-jobs/typescript/ha-noi",
  "/it-jobs/javascript/ha-noi",
  "/it-jobs/frontend-developer/ha-noi",
  "/it-jobs/fullstack-developer/ha-noi",
  "/it-jobs/nextjs/ha-noi",
];

function pick(block: string, re: RegExp): string {
  const m = block.match(re);
  const g = m?.slice(1).find((x) => x !== undefined);
  return g ? decodeEntities(g).replace(/\s+/g, " ").trim() : "";
}

function postedToIso(text: string, now = new Date()): string | undefined {
  const m = text.match(/(\d+)\s*(minute|hour|day|week|month)s?\s*ago/i);
  if (!m) return /just|today|vừa/i.test(text) ? now.toISOString() : undefined;
  const n = Number(m[1]);
  const unitMs: Record<string, number> = { minute: 6e4, hour: 36e5, day: 864e5, week: 6048e5, month: 2592e6 };
  return new Date(now.getTime() - n * unitMs[m[2].toLowerCase()]).toISOString();
}

export function parseListing(html: string): RawJob[] {
  const jobs: RawJob[] = [];
  const parts = html.split("<div class='job-card").slice(1);
  for (const part of parts) {
    const block = part.slice(0, 12000);
    const slug = pick(block, /data-search--job-selection-job-slug-value='([^']+)'/);
    const title = pick(block, /data-search--job-selection-target='jobTitle'[\s\S]*?<a[^>]*>([^<]+)<\/a>/);
    if (!slug || !title) continue;
    const company = pick(block, /href="\/companies\/[^"]*"[^>]*class="text-rich-grey"[^>]*>([^<]+)<\/a>|class="text-rich-grey" href="\/companies\/[^"]*">([^<]+)<\/a>/) ||
      pick(block, /<span class='ims-2 small-text text-hover-underline'>\s*<a[^>]*>([^<]+)<\/a>/);
    const posted = pick(block, /<span class='small-text text-dark-grey'>([^<]+)<\/span>/);
    const location = pick(block, /text-truncate text-nowrap[^']*' title='([^']+)'/);
    const modeText = pick(block, /<div class='text-rich-grey flex-shrink-0'>([^<]+)<\/div>/).toLowerCase();
    const workMode: WorkMode = modeText.includes("remote") ? "remote" : modeText.includes("hybrid") ? "hybrid" : modeText.includes("office") ? "onsite" : "unknown";
    const tags = [...block.matchAll(/data-responsive-tag-list-target="tag"[^>]*>([^<]+)<\/a>/g)].map((m) => decodeEntities(m[1]).trim());
    const salaryText = pick(block, /<div class='d-flex align-items-center salary[^']*'>\s*(?:<[^>]+>\s*)*([^<]{3,80})</);
    jobs.push({
      source: "itviec",
      sourceId: slug,
      title,
      company: company || "(không rõ)",
      url: `${BASE}/it-jobs/${slug}`,
      location: location || "Ho Chi Minh",
      workMode,
      salary: salaryText && !/sign in/i.test(salaryText) ? salaryText : undefined,
      postedAt: postedToIso(posted),
      tags,
      description: "",
      vnEligible: true,
    });
  }
  return jobs;
}

/** Job description text for one ITviec posting (used for scoring and the detail panel). */
export async function fetchItviecDescription(slug: string): Promise<string> {
  const html = await getText(`${BASE}/it-jobs/${slug}/content?locale=en`);
  return htmlToText(html, 9000);
}

export async function fetchItviec(opts: { knownSlugsWithJd?: Set<string>; maxJdFetch?: number } = {}): Promise<RawJob[]> {
  const out = new Map<string, RawJob>();
  for (const path of LISTINGS) {
    const html = await getText(BASE + path);
    for (const j of parseListing(html)) if (!out.has(j.sourceId)) out.set(j.sourceId, j);
    await sleep(1200);
  }
  // Enrich new postings with the full JD so the score uses real requirements.
  let budget = opts.maxJdFetch ?? 60;
  for (const j of out.values()) {
    if (budget <= 0) break;
    if (opts.knownSlugsWithJd?.has(j.sourceId)) continue;
    try {
      j.description = await fetchItviecDescription(j.sourceId);
      budget--;
      await sleep(900);
    } catch {
      /* keep listing-only data */
    }
  }
  return [...out.values()];
}
