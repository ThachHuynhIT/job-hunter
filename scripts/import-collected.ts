// Import postings collected in a browser (LinkedIn, TopDev, VietnamWorks, TopCV, career sites…).
// Usage: npm run import:collected -- data/seed/hn            (a folder of *.json, or single files)
//
// Each file is a JSON array of { board, title, company, url?, location, workMode?, salary?,
// postedAt?, tags?, description? }. The same job often appears on several boards: entries are
// merged with each other and with the database by company + similar title before scoring.
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { REGIONS } from "../src/lib/profile.ts";
import { bestScore } from "../src/lib/scoring.ts";
import { mergeRaw, updateDb } from "../src/lib/store.ts";
import { htmlToText, sameCompany, titleSimilar } from "../src/lib/text.ts";
import type { RawJob, WorkMode } from "../src/lib/types.ts";

interface Collected {
  board: string;
  title: string;
  company: string;
  url?: string;
  location?: string;
  workMode?: string;
  salary?: string;
  postedAt?: string;
  tags?: string[];
  description?: string;
}

const MIN_SCORE = 35;
const args = process.argv.slice(2);
if (!args.length) throw new Error("Thiếu thư mục / file JSON");
const files = args.flatMap((a) => (statSync(a).isDirectory() ? readdirSync(a).filter((f) => f.endsWith(".json")).map((f) => path.join(a, f)) : [a]));

function workMode(m = "", loc = ""): WorkMode {
  const t = `${m} ${loc}`.toLowerCase();
  if (/remote|từ xa/.test(t) && !/hybrid|kết hợp/.test(t)) return "remote";
  if (/hybrid|kết hợp/.test(t)) return "hybrid";
  if (/on-?site|văn phòng|tại công ty|office/.test(t)) return "onsite";
  return "unknown";
}

const CITIES = Object.values(REGIONS).map((r) => r.home);
/** Add the cities of `extra` that `base` does not mention yet. */
function mergeLocations(base: string, extra: string): string {
  if (!base.trim()) return extra.trim();
  const missing = CITIES.some((re) => re.test(extra) && !re.test(base));
  return missing ? `${base.trim()}, ${extra.trim()}` : base;
}

const clean = (s = "") => (/<[a-z][\s\S]*>/i.test(s) ? htmlToText(s) : s).replace(/\n{3,}/g, "\n\n").trim().slice(0, 9000);

// 1. Read + merge duplicates across boards (keep the longest JD, collect board names).
const merged: (RawJob & { boards: Set<string> })[] = [];
let read = 0;
for (const f of files) {
  const items = JSON.parse(readFileSync(f, "utf8")) as Collected[];
  for (const c of items) {
    if (!c?.title || !c?.company) continue;
    read++;
    const desc = clean(c.description);
    const dup = merged.find((m) => sameCompany(m.company, c.company) && titleSimilar(m.title, c.title));
    if (dup) {
      dup.boards.add(c.board);
      if (desc.length > dup.description.length) dup.description = desc;
      dup.salary ??= c.salary;
      dup.url ??= c.url;
      // Keep every city the boards list (one board may say "Hà Nội", another "Hồ Chí Minh").
      if (c.location) dup.location = mergeLocations(dup.location, c.location);
      continue;
    }
    merged.push({
      source: "collected",
      sourceId: `${c.board}|${c.url ?? `${c.company}|${c.title}`}`,
      title: c.title.trim(),
      company: c.company.trim(),
      url: c.url,
      location: (c.location ?? "").trim(),
      workMode: workMode(c.workMode, c.location),
      salary: c.salary && !/thỏa thuận|thoả thuận|negotiable|cạnh tranh|competitive/i.test(c.salary) ? c.salary.slice(0, 80) : undefined,
      postedAt: c.postedAt && !Number.isNaN(Date.parse(c.postedAt)) ? new Date(c.postedAt).toISOString() : undefined,
      tags: c.tags ?? [],
      description: desc,
      vnEligible: true,
      boards: new Set([c.board]),
    });
  }
}

// 2. Score, keep relevant ones, then merge into the db.
const raws: RawJob[] = [];
let lowScore = 0;
for (const m of merged) {
  m.tags = Array.from(new Set([...m.tags, ...m.boards]));
  const { boards: _b, ...raw } = m;
  if (bestScore(raw) < MIN_SCORE) {
    lowScore++;
    continue;
  }
  raws.push(raw);
}

const report = await updateDb((db) => {
  // Same job already known from another source → reuse its company/title so mergeRaw matches it.
  for (const r of raws) {
    const existing = db.jobs.find((j) => sameCompany(j.company, r.company) && titleSimilar(j.title, r.title));
    if (existing) {
      r.company = existing.company;
      r.title = existing.title;
    }
  }
  const before = new Set(db.jobs.map((j) => j.id));
  const res = mergeRaw(db, raws);
  const added = db.jobs.filter((j) => !before.has(j.id));
  const best = (j: (typeof added)[number]) => Math.max(j.match.score, j.matchHn?.score ?? 0);
  return { ...res, top: added.sort((a, b) => best(b) - best(a)).slice(0, 15).map((j) => `HCM ${j.match.score} · HN ${j.matchHn?.score ?? "-"} | ${j.location} | ${j.company} — ${j.title} | ${j.tags.filter((t) => /linkedin|topdev|vietnamworks|topcv|careerviet|jobsgo|career|site/i.test(t)).join(", ")}`) };
});

console.log(`Đọc ${read} tin từ ${files.length} file → ${merged.length} việc sau khi gộp trùng, bỏ ${lowScore} việc điểm < ${MIN_SCORE}`);
console.log(`Thêm mới ${report.added}, gộp vào việc đã có ${report.updated}`);
for (const t of report.top) console.log("  ", t);
