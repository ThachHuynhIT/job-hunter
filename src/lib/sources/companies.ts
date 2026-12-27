import { htmlToText, sleep } from "../text.ts";
import type { RawJob, WorkMode } from "../types.ts";
import { getJson, RELEVANT_TITLE } from "./http.ts";

/**
 * Company career boards exposed through official public ATS APIs
 * (Greenhouse / Lever / Ashby / SmartRecruiters). Only postings located in Vietnam are kept.
 * Add a company: find its board slug (e.g. boards.greenhouse.io/<slug>) and append here.
 */
export const COMPANY_BOARDS: { name: string; ats: "greenhouse" | "lever" | "ashby" | "smartrecruiters"; slug: string }[] = [
  { name: "Axon", ats: "greenhouse", slug: "axon" },
  { name: "OPSWAT", ats: "greenhouse", slug: "opswat" },
  { name: "Agoda", ats: "greenhouse", slug: "agoda" },
  { name: "Binance", ats: "greenhouse", slug: "binance" },
  { name: "Airwallex", ats: "ashby", slug: "airwallex" },
  { name: "Sky Mavis", ats: "ashby", slug: "skymavis" },
  { name: "Beyondsoft", ats: "ashby", slug: "beyondsoft" },
  { name: "Thoughtworks", ats: "ashby", slug: "thoughtworks" },
  { name: "Gradion", ats: "lever", slug: "gradion" },
  { name: "Grab", ats: "smartrecruiters", slug: "Grab" },
  { name: "Bosch Vietnam", ats: "smartrecruiters", slug: "BoschGroup" },
  { name: "Endava", ats: "smartrecruiters", slug: "Endava" },
];

const VN = /viet\s*nam|ho chi minh|hồ chí minh|\bhcm|saigon|hanoi|ha noi|hà nội|da nang|đà nẵng/i;

function modeFrom(text: string): WorkMode {
  if (/remote/i.test(text)) return "remote";
  if (/hybrid/i.test(text)) return "hybrid";
  return "unknown";
}

interface GhJob {
  id: number;
  title: string;
  absolute_url: string;
  updated_at?: string;
  first_published?: string;
  location?: { name?: string };
  content?: string;
}

async function greenhouse(name: string, slug: string): Promise<RawJob[]> {
  const data = await getJson<{ jobs: GhJob[] }>(`https://boards-api.greenhouse.io/v1/boards/${slug}/jobs?content=true`, 40000);
  return data.jobs
    .filter((j) => VN.test(j.location?.name ?? "") && RELEVANT_TITLE.test(j.title))
    .map((j) => ({
      source: "company" as const,
      sourceId: `gh-${slug}-${j.id}`,
      title: j.title,
      company: name,
      url: j.absolute_url,
      location: j.location?.name ?? "Vietnam",
      workMode: modeFrom(`${j.location?.name} ${j.title}`),
      postedAt: j.first_published ?? j.updated_at,
      tags: ["Greenhouse"],
      description: htmlToText(htmlToText(j.content ?? "", 20000)), // content is HTML-escaped HTML
      vnEligible: true,
    }));
}

interface LeverJob {
  id: string;
  text: string;
  hostedUrl: string;
  createdAt?: number;
  categories?: { location?: string; allLocations?: string[]; team?: string; commitment?: string };
  workplaceType?: string;
  descriptionPlain?: string;
  lists?: { text: string; content: string }[];
  additionalPlain?: string;
}

async function lever(name: string, slug: string): Promise<RawJob[]> {
  const data = await getJson<LeverJob[]>(`https://api.lever.co/v0/postings/${slug}?mode=json`);
  return data
    .filter((j) => VN.test(`${j.categories?.location ?? ""} ${(j.categories?.allLocations ?? []).join(" ")}`) && RELEVANT_TITLE.test(j.text))
    .map((j) => ({
      source: "company" as const,
      sourceId: `lever-${slug}-${j.id}`,
      title: j.text,
      company: name,
      url: j.hostedUrl,
      location: j.categories?.location ?? "Vietnam",
      workMode: j.workplaceType === "remote" ? "remote" : j.workplaceType === "hybrid" ? "hybrid" : j.workplaceType === "onsite" ? "onsite" : "unknown",
      postedAt: j.createdAt ? new Date(j.createdAt).toISOString() : undefined,
      tags: [j.categories?.team, j.categories?.commitment, "Lever"].filter(Boolean) as string[],
      description: [j.descriptionPlain, ...(j.lists ?? []).map((l) => `${l.text}\n${htmlToText(l.content)}`), j.additionalPlain].filter(Boolean).join("\n\n").slice(0, 9000),
      vnEligible: true,
    }));
}

interface AshbyJob {
  id: string;
  title: string;
  jobUrl: string;
  location?: string;
  secondaryLocations?: { location: string }[];
  isRemote?: boolean;
  workplaceType?: string;
  publishedAt?: string;
  department?: string;
  employmentType?: string;
  descriptionPlain?: string;
}

async function ashby(name: string, slug: string): Promise<RawJob[]> {
  const data = await getJson<{ jobs: AshbyJob[] }>(`https://api.ashbyhq.com/posting-api/job-board/${slug}`);
  return data.jobs
    .filter((j) => VN.test(`${j.location ?? ""} ${(j.secondaryLocations ?? []).map((l) => l.location).join(" ")}`) && RELEVANT_TITLE.test(j.title))
    .map((j) => ({
      source: "company" as const,
      sourceId: `ashby-${slug}-${j.id}`,
      title: j.title,
      company: name,
      url: j.jobUrl,
      location: [j.location, ...(j.secondaryLocations ?? []).map((l) => l.location)].filter(Boolean).join(" · "),
      workMode: j.isRemote || /remote/i.test(j.workplaceType ?? "") ? "remote" : /hybrid/i.test(j.workplaceType ?? "") ? "hybrid" : "unknown",
      postedAt: j.publishedAt,
      tags: [j.department, j.employmentType, "Ashby"].filter(Boolean) as string[],
      description: (j.descriptionPlain ?? "").slice(0, 9000),
      vnEligible: true,
    }));
}

interface SrPosting {
  id: string;
  name: string;
  releasedDate?: string;
  location?: { city?: string; country?: string; remote?: boolean; hybrid?: boolean };
  department?: { label?: string };
  typeOfEmployment?: { label?: string };
}

async function smartrecruiters(name: string, slug: string): Promise<RawJob[]> {
  const list: SrPosting[] = [];
  for (let offset = 0; offset < 400; offset += 100) {
    const page = await getJson<{ content: SrPosting[]; totalFound: number }>(
      `https://api.smartrecruiters.com/v1/companies/${slug}/postings?country=vn&limit=100&offset=${offset}`,
    );
    list.push(...page.content);
    if (offset + 100 >= page.totalFound) break;
  }
  const out: RawJob[] = [];
  for (const p of list.filter((x) => RELEVANT_TITLE.test(x.name))) {
    let description = "";
    try {
      const d = await getJson<{ jobAd?: { sections?: Record<string, { title?: string; text?: string }> } }>(
        `https://api.smartrecruiters.com/v1/companies/${slug}/postings/${p.id}`,
      );
      description = Object.values(d.jobAd?.sections ?? {})
        .map((sct) => `${sct.title ?? ""}\n${htmlToText(sct.text ?? "")}`)
        .join("\n\n")
        .slice(0, 9000);
      await sleep(300);
    } catch {
      /* listing only */
    }
    out.push({
      source: "company",
      sourceId: `sr-${slug}-${p.id}`,
      title: p.name,
      company: name,
      url: `https://jobs.smartrecruiters.com/${slug}/${p.id}`,
      location: [p.location?.city, "Vietnam"].filter(Boolean).join(", "),
      workMode: p.location?.remote ? "remote" : p.location?.hybrid ? "hybrid" : "unknown",
      postedAt: p.releasedDate,
      tags: [p.department?.label, p.typeOfEmployment?.label, "SmartRecruiters"].filter(Boolean) as string[],
      description,
      vnEligible: true,
    });
  }
  return out;
}

export async function fetchCompanies(): Promise<RawJob[]> {
  const out: RawJob[] = [];
  for (const c of COMPANY_BOARDS) {
    try {
      const fn = { greenhouse, lever, ashby, smartrecruiters }[c.ats];
      out.push(...(await fn(c.name, c.slug)));
    } catch {
      /* one broken board shouldn't stop the others */
    }
    await sleep(400);
  }
  return out;
}
