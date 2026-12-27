import { jobId, setStatus } from "./store.ts";
import { scoreJob } from "./scoring.ts";
import { sameCompany, titleSimilar } from "./text.ts";
import type { Db, EmailRef, Job, JobStatus } from "./types.ts";

/**
 * One application reconstructed from Gmail (confirmation / rejection / test invite
 * e-mails). Claude produces these records during a "Gmail sync" and they are
 * merged with `importApplications`.
 */
export interface ApplicationRecord {
  company: string;
  title: string;
  appliedAt: string; // ISO date
  via: string; // ITviec, TopCV, JobOKO, Email, Company site, LinkedIn…
  status: JobStatus;
  emails: EmailRef[];
  url?: string;
  location?: string;
  nextAction?: string;
  deadline?: string;
  notes?: string;
}

const RANK: Record<JobStatus, number> = {
  new: 0,
  saved: 1,
  skipped: 1,
  applied: 2,
  assessment: 3,
  interview: 4,
  rejected: 5,
  offer: 6,
};

export function importApplications(db: Db, records: ApplicationRecord[]): { added: number; updated: number } {
  let added = 0;
  let updated = 0;
  for (const r of records) {
    let job: Job | undefined = db.jobs.find((j) => sameCompany(j.company, r.company) && titleSimilar(j.title, r.title));
    if (!job) {
      const raw = {
        source: "gmail" as const,
        sourceId: `${r.company}|${r.title}|${r.appliedAt.slice(0, 10)}`,
        title: r.title,
        company: r.company,
        url: r.url,
        location: r.location ?? "",
        workMode: "unknown" as const,
        tags: [],
        description: "",
      };
      job = {
        id: jobId(raw),
        source: "gmail",
        title: r.title,
        company: r.company,
        url: r.url,
        location: r.location ?? "",
        workMode: "unknown",
        tags: [],
        description: "",
        fetchedAt: new Date().toISOString(),
        status: "new",
        history: [],
        notes: "",
        starred: false,
        emails: [],
        match: scoreJob(raw),
        matchHn: scoreJob(raw, "hn"),
      };
      db.jobs.push(job);
      added++;
    } else {
      updated++;
    }
    // Merge e-mails (dedupe by date+subject).
    const seen = new Set(job.emails.map((e) => e.date + e.subject));
    for (const e of r.emails) if (!seen.has(e.date + e.subject)) job.emails.push(e);
    job.emails.sort((a, b) => a.date.localeCompare(b.date));
    job.appliedAt = job.appliedAt && job.appliedAt < r.appliedAt ? job.appliedAt : r.appliedAt;
    job.appliedVia = r.via;
    if (r.url && !job.url) job.url = r.url;
    if (r.nextAction !== undefined) job.nextAction = r.nextAction || undefined;
    if (r.deadline !== undefined) job.deadline = r.deadline || undefined;
    if (r.notes && !job.notes.includes(r.notes)) job.notes = job.notes ? `${job.notes}\n${r.notes}` : r.notes;
    // Only move forward in the pipeline unless the user already set something later.
    if (RANK[r.status] >= RANK[job.status]) {
      if (job.status === "new" || job.status === "saved") setStatus(job, "applied", `Nộp qua ${r.via}`, r.appliedAt);
      const last = job.emails[job.emails.length - 1];
      setStatus(job, r.status, undefined, r.status === "applied" ? r.appliedAt : (last?.date ?? r.appliedAt));
    }
  }
  return { added, updated };
}
