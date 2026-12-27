// Pure job operations shared by the server (API routes, scripts) and the static site (localStorage).
// No Node.js imports here: this module runs in the browser too.
import { applyScores, scoreJob } from "./scoring.ts";
import { dedupeKey, shortHash } from "./text.ts";
import { STATUS_LABEL, type Job, type JobStatus, type RawJob, type WorkMode } from "./types.ts";

export function jobId(raw: Pick<RawJob, "source" | "company" | "title"> & { sourceId?: string }): string {
  return `${raw.source}-${shortHash(raw.sourceId || dedupeKey(raw.company, raw.title))}`;
}

export function newJobFromRaw(raw: RawJob, now = new Date().toISOString()): Job {
  return {
    id: jobId(raw),
    source: raw.source,
    title: raw.title,
    company: raw.company,
    url: raw.url,
    location: raw.location,
    workMode: raw.workMode,
    salary: raw.salary,
    postedAt: raw.postedAt,
    tags: raw.tags,
    description: raw.description,
    fetchedAt: now,
    status: "new",
    history: [{ status: "new", date: now }],
    notes: "",
    starred: false,
    emails: [],
    match: scoreJob(raw),
    matchHn: scoreJob(raw, "hn"),
    vnEligible: raw.vnEligible,
  };
}

export function setStatus(job: Job, status: JobStatus, note?: string, date = new Date().toISOString()) {
  if (job.status === status) return;
  job.status = status;
  job.history.push({ status, date, note });
  if (status === "applied" && !job.appliedAt) job.appliedAt = date;
}

/** Fields the user can edit from the UI. */
export interface JobPatch {
  status?: JobStatus;
  notes?: string;
  starred?: boolean;
  nextAction?: string | null;
  deadline?: string | null;
  description?: string;
}

/** Returns an error message for an invalid patch, otherwise null. */
export function validatePatch(patch: JobPatch): string | null {
  if (patch.status && !(patch.status in STATUS_LABEL)) return "Trạng thái không hợp lệ";
  return null;
}

/** Apply a UI edit in place. A new JD re-scores the job. */
export function applyPatch(j: Job, patch: JobPatch): void {
  if (patch.status) setStatus(j, patch.status);
  if (patch.notes !== undefined) j.notes = patch.notes;
  if (patch.starred !== undefined) j.starred = patch.starred;
  if (patch.nextAction !== undefined) j.nextAction = patch.nextAction || undefined;
  if (patch.deadline !== undefined) j.deadline = patch.deadline || undefined;
  if (patch.description !== undefined) {
    j.description = patch.description;
    j.descriptionLength = patch.description.length;
    applyScores(j);
  }
}

export interface ManualJobInput {
  title?: string;
  company?: string;
  url?: string;
  location?: string;
  workMode?: WorkMode;
  description?: string;
}

/** Build a hand-added job ("+ Thêm việc"), or return the existing one with the same company + title. */
export function createManualJob(jobs: Job[], body: ManualJobInput): { job: Job; duplicate: boolean } | { error: string } {
  const title = body.title?.trim();
  const company = body.company?.trim();
  if (!title || !company) return { error: "Cần nhập tên vị trí và công ty" };
  const key = dedupeKey(company, title);
  const dup = jobs.find((j) => dedupeKey(j.company, j.title) === key);
  if (dup) return { job: dup, duplicate: true };
  const job = newJobFromRaw({
    source: "manual",
    sourceId: `${key}|${Date.now()}`,
    title,
    company,
    url: body.url?.trim() || undefined,
    location: body.location?.trim() || "",
    workMode: body.workMode ?? "unknown",
    tags: [],
    description: body.description?.trim() ?? "",
  });
  job.status = "saved";
  job.history.push({ status: "saved", date: job.fetchedAt, note: "Thêm tay" });
  return { job, duplicate: false };
}
