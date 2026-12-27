import { htmlToText, sleep } from "../text.ts";
import type { RawJob } from "../types.ts";
import { getJson, RELEVANT_TITLE, vnEligibleFromText } from "./http.ts";

// Remotive — https://github.com/remotive-com/remote-jobs-api (link back + credit Remotive)
interface RemotiveJob {
  id: number;
  url: string;
  title: string;
  company_name: string;
  tags?: string[];
  job_type?: string;
  publication_date?: string;
  candidate_required_location?: string;
  salary?: string;
  description?: string;
}

export async function fetchRemotive(): Promise<RawJob[]> {
  const out = new Map<string, RawJob>();
  for (const q of ["react", "frontend", "typescript", "javascript"]) {
    const data = await getJson<{ jobs: RemotiveJob[] }>(`https://remotive.com/api/remote-jobs?search=${encodeURIComponent(q)}&limit=100`);
    for (const j of data.jobs) {
      if (!RELEVANT_TITLE.test(j.title)) continue;
      const loc = j.candidate_required_location ?? "";
      out.set(String(j.id), {
        source: "remotive",
        sourceId: String(j.id),
        title: j.title,
        company: j.company_name,
        url: j.url,
        location: `Remote (${loc || "?"})`,
        workMode: "remote",
        salary: j.salary || undefined,
        postedAt: j.publication_date ? new Date(j.publication_date).toISOString() : undefined,
        tags: j.tags ?? [],
        description: htmlToText(j.description ?? ""),
        vnEligible: vnEligibleFromText(loc),
      });
    }
    await sleep(800);
  }
  return [...out.values()];
}

// Remote OK — https://remoteok.com/api (first element is a legal notice; link back + credit required)
interface RemoteOkJob {
  id?: string;
  legal?: string;
  date?: string;
  company?: string;
  position?: string;
  tags?: string[];
  location?: string;
  salary_min?: number;
  salary_max?: number;
  url?: string;
  description?: string;
}

export async function fetchRemoteOk(): Promise<RawJob[]> {
  const out = new Map<string, RawJob>();
  for (const tag of ["react", "javascript", "typescript", "front-end"]) {
    const data = await getJson<RemoteOkJob[]>(`https://remoteok.com/api?tag=${tag}`);
    for (const j of data) {
      if (j.legal || !j.id || !j.position || !j.company) continue;
      if (!RELEVANT_TITLE.test(j.position)) continue;
      const loc = j.location ?? "";
      out.set(j.id, {
        source: "remoteok",
        sourceId: j.id,
        title: j.position,
        company: j.company,
        url: j.url,
        location: `Remote (${loc || "Worldwide?"})`,
        workMode: "remote",
        salary: j.salary_min ? `${j.salary_min}–${j.salary_max ?? "?"} USD/năm` : undefined,
        postedAt: j.date,
        tags: j.tags ?? [],
        description: htmlToText(j.description ?? ""),
        vnEligible: loc ? vnEligibleFromText(loc) : undefined,
      });
    }
    await sleep(1500);
  }
  return [...out.values()];
}

// Jobicy — https://jobicy.com/jobs-rss-feed (credit Jobicy; at most ~hourly)
interface JobicyJob {
  id: number;
  url: string;
  jobTitle: string;
  companyName: string;
  jobIndustry?: string[];
  jobGeo?: string;
  jobLevel?: string;
  pubDate?: string;
  salaryMin?: number;
  salaryMax?: number;
  salaryCurrency?: string;
  jobDescription?: string;
  jobExcerpt?: string;
}

export async function fetchJobicy(): Promise<RawJob[]> {
  const out = new Map<string, RawJob>();
  for (const tag of ["react", "frontend", "typescript"]) {
    const data = await getJson<{ jobs?: JobicyJob[] }>(`https://jobicy.com/api/v2/remote-jobs?count=50&tag=${tag}`);
    for (const j of data.jobs ?? []) {
      if (!RELEVANT_TITLE.test(j.jobTitle)) continue;
      const geo = j.jobGeo ?? "";
      out.set(String(j.id), {
        source: "jobicy",
        sourceId: String(j.id),
        title: htmlToText(j.jobTitle, 200),
        company: htmlToText(j.companyName, 120),
        url: j.url,
        location: `Remote (${geo || "?"})`,
        workMode: "remote",
        salary: j.salaryMin ? `${j.salaryMin}–${j.salaryMax ?? "?"} ${j.salaryCurrency ?? "USD"}/năm` : undefined,
        postedAt: j.pubDate ? new Date(j.pubDate).toISOString() : undefined,
        tags: [...(j.jobIndustry ?? []), j.jobLevel ?? ""].filter(Boolean),
        description: htmlToText(j.jobDescription || j.jobExcerpt || ""),
        vnEligible: vnEligibleFromText(geo),
      });
    }
    await sleep(1000);
  }
  return [...out.values()];
}
