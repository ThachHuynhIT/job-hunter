import { htmlToText, sleep } from "../text.ts";
import type { RawJob } from "../types.ts";
import { getJson, RELEVANT_TITLE } from "./http.ts";

// Himalayas public API. Terms: keep a visible link back + applicationLink,
// drop expired jobs. https://himalayas.app/api
interface HJob {
  title: string;
  excerpt?: string;
  description?: string;
  companyName: string;
  employmentType?: string;
  minSalary?: number | null;
  maxSalary?: number | null;
  currency?: string | null;
  salaryPeriod?: string | null;
  seniority?: string[];
  locationRestrictions?: string[];
  categories?: string[];
  pubDate?: number;
  expiryDate?: number;
  applicationLink?: string;
  guid: string;
}

const PERIOD: Record<string, string> = { annual: "năm", yearly: "năm", monthly: "tháng", month: "tháng", hourly: "giờ", hour: "giờ", weekly: "tuần", daily: "ngày" };

const QUERIES = [
  "react",
  "frontend",
  "front end engineer",
  "typescript",
  "next.js",
  "javascript",
  "fullstack javascript",
  "node.js react",
  "web developer",
  "ui engineer",
  "three.js",
];
const PAGES = 5;

export async function fetchHimalayas(): Promise<RawJob[]> {
  const out = new Map<string, RawJob>();
  const now = Date.now() / 1000;
  for (const q of QUERIES) {
    for (let page = 1; page <= PAGES; page++) {
      // country=VN returns only jobs open to candidates based in Vietnam.
      const url = `https://himalayas.app/jobs/api/search?q=${encodeURIComponent(q)}&country=VN&page=${page}`;
      const data = await getJson<{ jobs?: HJob[] }>(url);
      const jobs = data.jobs ?? [];
      for (const j of jobs) {
        if (j.expiryDate && j.expiryDate < now) continue;
        if (!RELEVANT_TITLE.test(j.title)) continue;
        const restr = j.locationRestrictions ?? [];
        const salary =
          j.minSalary || j.maxSalary
            ? `${j.minSalary ?? "?"}–${j.maxSalary ?? "?"} ${j.currency ?? "USD"}/${PERIOD[j.salaryPeriod ?? "annual"] ?? j.salaryPeriod}`
            : undefined;
        out.set(j.guid, {
          source: "himalayas",
          sourceId: j.guid,
          title: j.title,
          company: j.companyName,
          url: j.applicationLink || j.guid,
          location: restr.length === 0 ? "Remote (Worldwide)" : restr.length > 8 ? `Remote (${restr.length} quốc gia, có VN)` : `Remote (${restr.join(", ")})`,
          workMode: "remote",
          salary,
          postedAt: j.pubDate ? new Date(j.pubDate * 1000).toISOString() : undefined,
          tags: [...(j.categories ?? []).slice(0, 6), ...(j.seniority ?? [])],
          description: htmlToText(j.description || j.excerpt || ""),
          vnEligible: true,
        });
      }
      if (jobs.length < 20) break;
      await sleep(600);
    }
  }
  return [...out.values()];
}
