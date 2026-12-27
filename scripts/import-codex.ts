// Import the job list from the Codex HTML report (embedded `const data=[...]`).
// Usage: npm run import:codex -- "<path>/viec-lam-phu-hop-YYYY-MM-DD.html"
//
// - New postings are added with source "external"; postings we already have are
//   merged (same id / company+title / fuzzy match against Gmail applications).
// - The report's analysis (priority, fit, gaps, availability check) is appended to notes.
// - Application status only moves forward; expired, untouched postings become "skipped".
import { readFileSync } from "node:fs";
import { jobId, mergeRaw, setStatus, updateDb } from "../src/lib/store.ts";
import { dedupeKey, sameCompany, titleSimilar } from "../src/lib/text.ts";
import type { Job, JobStatus, RawJob, WorkMode } from "../src/lib/types.ts";

interface CodexJob {
  id: number;
  company: string;
  role: string;
  group?: string;
  priority?: string;
  priority_reason?: string;
  location?: string;
  mode?: string;
  salary?: string;
  experience?: string;
  fit?: string;
  gap?: string;
  url?: string;
  application_url?: string;
  application_category?: string;
  application_status?: string;
  availability_category?: string;
  availability_note?: string;
  deadline?: string | null;
  posted_date?: string | null;
  gmail_date?: string;
  rank_score?: number;
  rank_verdict?: string;
  language_gate?: string | null;
  language_note?: string;
  employment_type?: string | null;
  source?: string;
}

const file = process.argv[2];
if (!file) {
  console.error("Thiếu đường dẫn file HTML");
  process.exit(1);
}
const html = readFileSync(file, "utf8");
const start = html.indexOf("const data=");
if (start < 0) throw new Error("Không thấy `const data=` trong file");
// Parse only the JSON literal; never evaluate the page's scripts.
const data = parseJsonArray(html, start + "const data=".length) as CodexJob[];

function parseJsonArray(s: string, from: number): unknown {
  let depth = 0;
  let inStr = false;
  for (let i = from; i < s.length; i++) {
    const c = s[i];
    if (inStr) {
      if (c === "\\") i++;
      else if (c === '"') inStr = false;
    } else if (c === '"') inStr = true;
    else if (c === "[" || c === "{") depth++;
    else if (c === "]" || c === "}") {
      depth--;
      if (depth === 0) return JSON.parse(s.slice(from, i + 1));
    }
  }
  throw new Error("JSON không đóng");
}

function workMode(m = ""): WorkMode {
  const l = m.toLowerCase();
  if (/remote|từ xa/.test(l) && !/hybrid|văn phòng/.test(l)) return "remote";
  if (/hybrid|kết hợp|wfh/.test(l)) return "hybrid";
  if (/văn phòng|onsite|on-site|tại công ty/.test(l)) return "onsite";
  return "unknown";
}

const STATUS_FROM_CATEGORY: Record<string, JobStatus | undefined> = {
  applied: "applied",
  assessment: "assessment",
  rejected: "rejected",
  "talent-pool": "rejected",
};
const RANK: Record<JobStatus, number> = { new: 0, saved: 1, skipped: 1, applied: 2, assessment: 3, interview: 4, rejected: 5, offer: 6 };

const raws: RawJob[] = data.map((d) => ({
  source: "external",
  sourceId: `codex-${dedupeKey(d.company, d.role)}`,
  title: d.role,
  company: d.company,
  url: d.url || undefined,
  location: d.location ?? "",
  workMode: workMode(d.mode),
  salary: d.salary && !/ẩn|thỏa thuận|thoả thuận|không công khai|chưa/i.test(d.salary) ? d.salary.slice(0, 80) : undefined,
  postedAt: d.posted_date ? new Date(d.posted_date).toISOString() : undefined,
  tags: [d.group, d.priority ? `Codex: ${d.priority}` : undefined, d.source].filter(Boolean) as string[],
  // `experience` is the report's summary of the JD requirements: good input for scoring.
  description: d.experience ?? "",
  vnEligible: true,
}));

const report = await updateDb((db) => {
  const before = new Set(db.jobs.map((j) => j.id));
  const { added, updated } = mergeRaw(db, raws);
  let statusChanged = 0;
  let expired = 0;
  const changes: string[] = [];

  data.forEach((d, i) => {
    const raw = raws[i];
    const id = jobId(raw);
    const job: Job | undefined =
      db.jobs.find((j) => j.id === id) ??
      db.jobs.find((j) => dedupeKey(j.company, j.title) === dedupeKey(raw.company, raw.title)) ??
      db.jobs.find((j) => sameCompany(j.company, raw.company) && titleSimilar(j.title, raw.title));
    if (!job) return;

    // Analysis → notes (once per import date).
    const tag = "[DS Codex 25/12]";
    if (!job.notes.includes(tag)) {
      const lines = [
        `${tag} ${d.priority ?? ""}${d.rank_score ? ` · điểm Codex ${d.rank_score} (${d.rank_verdict ?? ""})` : ""}`,
        d.priority_reason && `Lý do: ${d.priority_reason}`,
        d.fit && `Khớp: ${d.fit}`,
        d.gap && `Thiếu: ${d.gap}`,
        d.language_gate === "FLAG" && d.language_note ? `Ngôn ngữ: ${d.language_note}` : "",
        d.availability_note && `Tin (kiểm tra 25/12): ${d.availability_note}`,
        d.application_status && `Gmail (Codex): ${d.application_status}`,
        d.application_url && d.application_url !== d.url ? `Nộp qua: ${d.application_url}` : "",
      ].filter(Boolean);
      job.notes = job.notes ? `${job.notes}\n\n${lines.join("\n")}` : lines.join("\n");
    }

    // Deadline (ignore far-future placeholders).
    if (d.deadline && !job.deadline && d.deadline < "2027-06-01") job.deadline = new Date(`${d.deadline}T23:59:00+07:00`).toISOString();

    // Status: only forward.
    const target = STATUS_FROM_CATEGORY[d.application_category ?? ""];
    if (target && RANK[target] > RANK[job.status]) {
      const date = d.gmail_date ? new Date(d.gmail_date).toISOString() : new Date().toISOString();
      if (job.status === "new" || job.status === "saved") setStatus(job, "applied", "Theo DS Codex (Gmail)", date);
      setStatus(job, target, "Theo DS Codex", date);
      job.appliedVia ??= d.source;
      statusChanged++;
      changes.push(`${job.company} — ${job.title}: → ${target}`);
    }
    if (d.availability_category === "expired" && job.status === "new") {
      setStatus(job, "skipped", "Tin đã hết hạn (DS Codex 25/12)");
      expired++;
    }
  });

  const addedJobs = db.jobs.filter((j) => !before.has(j.id));
  return { added, updated, statusChanged, expired, changes, addedJobs: addedJobs.map((j) => `${j.match.score} | ${j.company} — ${j.title}`) };
});

console.log(`DS Codex: ${data.length} việc → thêm mới ${report.added}, gộp ${report.updated}, đổi trạng thái ${report.statusChanged}, đánh dấu hết hạn ${report.expired}`);
for (const c of report.changes) console.log("  trạng thái:", c);
console.log("Việc mới thêm (điểm | công ty — vị trí):");
for (const a of report.addedJobs.sort().reverse()) console.log("  ", a);
