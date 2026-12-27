// Write the public snapshot used by the GitHub Pages build: public-data/jobs.json.
// Usage: npm run export:public   (then commit + push; the Pages workflow rebuilds the site)
//
// The Pages site is public even when the repo is private, so the snapshot keeps only public
// job postings and their scores. Dropped: applications and anything the user has acted on
// (status, notes, e-mails, history, star, deadlines), jobs known only from Gmail or added by hand,
// and full JD text (the site links to the original posting; JDs belong to the job boards).
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { readDb } from "../src/lib/store.ts";
import type { Db, Job } from "../src/lib/types.ts";

const OUT = path.join(process.cwd(), "public-data", "jobs.json");

const db = await readDb();
const jobs: Job[] = db.jobs
  .filter((j) => j.source !== "gmail" && j.source !== "manual")
  .filter((j) => j.status === "new" || j.status === "saved")
  .filter((j) => j.vnEligible !== false)
  .map((j) => ({
    id: j.id,
    source: j.source,
    title: j.title,
    company: j.company,
    url: j.url,
    location: j.location,
    workMode: j.workMode,
    salary: j.salary,
    postedAt: j.postedAt,
    tags: j.tags.filter((t) => !/^Codex:/i.test(t)),
    description: "",
    descriptionLength: 0,
    fetchedAt: j.fetchedAt,
    status: "new",
    history: [{ status: "new", date: j.fetchedAt }],
    notes: "",
    starred: false,
    emails: [],
    match: j.match,
    matchHn: j.matchHn,
    vnEligible: j.vnEligible,
  }));

const snapshot: Db = { jobs, meta: { lastRefresh: db.meta.lastRefresh } };
mkdirSync(path.dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(snapshot) + "\n", "utf8");
console.log(`public-data/jobs.json: ${jobs.length} tin (bỏ ${db.jobs.length - jobs.length} đơn đã nộp / tin Gmail / tin tự thêm / tin đã bỏ qua)`);
