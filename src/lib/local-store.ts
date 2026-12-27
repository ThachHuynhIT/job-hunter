// Edits on the static GitHub Pages site live in this browser's localStorage, layered over the
// public snapshot. Only user-owned fields are stored for snapshot jobs, so a newer snapshot still
// refreshes listing data (salary, tags…) while keeping the user's status, notes, star…
import type { Db, Job } from "./types.ts";

const KEY = "job-hunter:local:v1";

/** Fields the UI can change on a snapshot job. */
const USER_FIELDS = ["status", "history", "appliedAt", "appliedVia", "notes", "starred", "nextAction", "deadline", "description", "descriptionLength", "match", "matchHn"] as const;
type UserFields = Partial<Pick<Job, (typeof USER_FIELDS)[number]>>;

export interface LocalData {
  version: 1;
  /** Edits to snapshot jobs, by id. */
  edits: Record<string, UserFields>;
  /** Jobs added by hand on this device (full objects). */
  added: Job[];
  /** Snapshot or added jobs the user deleted. */
  deleted: string[];
  savedAt?: string;
}

const empty = (): LocalData => ({ version: 1, edits: {}, added: [], deleted: [] });

export function readLocal(): LocalData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return empty();
    const d = JSON.parse(raw) as Partial<LocalData>;
    return { version: 1, edits: d.edits ?? {}, added: d.added ?? [], deleted: d.deleted ?? [], savedAt: d.savedAt };
  } catch {
    return empty();
  }
}

/** Throws when storage is full or blocked (private mode), so the UI can tell the user. */
function writeLocal(d: LocalData): void {
  localStorage.setItem(KEY, JSON.stringify({ ...d, savedAt: new Date().toISOString() }));
}

/** Snapshot + this device's edits. */
export function applyLocal(db: Db, d = readLocal()): Db {
  const deleted = new Set(d.deleted);
  const ids = new Set(db.jobs.map((j) => j.id));
  const jobs = db.jobs.filter((j) => !deleted.has(j.id)).map((j) => (d.edits[j.id] ? { ...j, ...d.edits[j.id] } : j));
  for (const a of d.added) if (!deleted.has(a.id) && !ids.has(a.id)) jobs.push(a);
  return { ...db, jobs };
}

/** Persist the new state of one job (edited snapshot job or hand-added job). */
export function saveJob(job: Job): void {
  const d = readLocal();
  const i = d.added.findIndex((a) => a.id === job.id);
  if (i >= 0) d.added[i] = job;
  else {
    const edit: UserFields = {};
    for (const f of USER_FIELDS) (edit as Record<string, unknown>)[f] = job[f];
    d.edits[job.id] = edit;
  }
  writeLocal(d);
}

export function addLocalJob(job: Job): void {
  const d = readLocal();
  d.added.push(job);
  d.deleted = d.deleted.filter((id) => id !== job.id);
  writeLocal(d);
}

export function deleteLocalJob(id: string): void {
  const d = readLocal();
  d.added = d.added.filter((a) => a.id !== id);
  delete d.edits[id];
  if (!d.deleted.includes(id)) d.deleted.push(id);
  writeLocal(d);
}

/** Number of jobs this device has changed (for the header). */
export function localChangeCount(d = readLocal()): number {
  return Object.keys(d.edits).length + d.added.length + d.deleted.length;
}

/** Backup file content (download) and restore from it. */
export function exportLocal(): string {
  return JSON.stringify(readLocal(), null, 2);
}

export function importLocal(text: string): LocalData {
  const d = JSON.parse(text) as Partial<LocalData>;
  if (d.version !== 1 || typeof d.edits !== "object" || !Array.isArray(d.added) || !Array.isArray(d.deleted)) throw new Error("File sao lưu không đúng định dạng");
  const data: LocalData = { version: 1, edits: d.edits ?? {}, added: d.added, deleted: d.deleted };
  writeLocal(data);
  return data;
}

export function clearLocal(): void {
  localStorage.removeItem(KEY);
}
