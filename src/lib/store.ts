import { promises as fs } from "node:fs";
import path from "node:path";
import { jobId, newJobFromRaw } from "./job-ops.ts";
import { applyScores } from "./scoring.ts";
import { dedupeKey, sameCompany, titleSimilar } from "./text.ts";
import type { Db, Job, RawJob } from "./types.ts";

// Pure helpers live in job-ops.ts (shared with the browser); re-exported for existing callers.
export { jobId, newJobFromRaw, setStatus } from "./job-ops.ts";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_FILE = path.join(DATA_DIR, "db.json");

export async function readDb(): Promise<Db> {
  try {
    const raw = await fs.readFile(DB_FILE, "utf8");
    return JSON.parse(raw) as Db;
  } catch (e: unknown) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return { jobs: [], meta: {} };
    throw e;
  }
}

// Serialise writes inside one process so concurrent PATCHes don't clobber each other.
let writeChain: Promise<unknown> = Promise.resolve();

export async function writeDb(db: Db): Promise<void> {
  const run = async () => {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const tmp = `${DB_FILE}.${process.pid}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(db, null, 2), "utf8");
    await fs.rename(tmp, DB_FILE);
  };
  const p = writeChain.then(run, run);
  writeChain = p.catch(() => undefined);
  return p;
}

/** Read-modify-write under the same chain. */
export async function updateDb<T>(fn: (db: Db) => T | Promise<T>): Promise<T> {
  let result!: T;
  const run = async () => {
    const db = await readDb();
    result = await fn(db);
    await fs.mkdir(DATA_DIR, { recursive: true });
    const tmp = `${DB_FILE}.${process.pid}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(db, null, 2), "utf8");
    await fs.rename(tmp, DB_FILE);
  };
  const p = writeChain.then(run, run);
  writeChain = p.catch(() => undefined);
  await p;
  return result;
}

/** List payload without the (large) JD text; the drawer fetches the full job. */
export function lightJob(j: Job): Job {
  return { ...j, description: "", descriptionLength: j.description.length };
}

export interface MergeResult {
  added: number;
  updated: number;
}

/**
 * Merge freshly fetched postings into the db. Existing jobs keep their
 * user-owned fields (status, notes, star…); listing fields are refreshed.
 * Dedupes on source id first, then on company+title across sources.
 */
export function mergeRaw(db: Db, raws: RawJob[]): MergeResult {
  const now = new Date().toISOString();
  const byId = new Map(db.jobs.map((j) => [j.id, j]));
  const byKey = new Map(db.jobs.map((j) => [dedupeKey(j.company, j.title), j]));
  let added = 0;
  let updated = 0;
  for (const raw of raws) {
    const id = jobId(raw);
    const existing =
      byId.get(id) ??
      byKey.get(dedupeKey(raw.company, raw.title)) ??
      // Postings we only know from application e-mails: attach the real listing to them.
      db.jobs.find((j) => j.source === "gmail" && sameCompany(j.company, raw.company) && titleSimilar(j.title, raw.title));
    if (existing) {
      // Fill in listing data; never touch the user's tracking fields.
      if (raw.description && raw.description.length > existing.description.length) existing.description = raw.description;
      if (!existing.url && raw.url) existing.url = raw.url;
      if (existing.source === "gmail" && existing.tags.length === 0) {
        existing.location = existing.location || raw.location;
        existing.workMode = raw.workMode;
      }
      if (raw.salary) existing.salary = raw.salary;
      if (raw.postedAt) existing.postedAt = raw.postedAt;
      if (raw.tags.length) existing.tags = Array.from(new Set([...existing.tags, ...raw.tags]));
      if (existing.location === "" && raw.location) existing.location = raw.location;
      if (existing.workMode === "unknown") existing.workMode = raw.workMode;
      if (raw.vnEligible !== undefined) existing.vnEligible = raw.vnEligible;
      applyScores(existing);
      updated++;
      continue;
    }
    const job = newJobFromRaw(raw, now);
    db.jobs.push(job);
    byId.set(job.id, job);
    byKey.set(dedupeKey(job.company, job.title), job);
    added++;
  }
  return { added, updated };
}
