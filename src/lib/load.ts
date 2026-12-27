import { readFile } from "node:fs/promises";
import path from "node:path";
import { connection } from "next/server";
import { lightJob, readDb } from "./store.ts";
import type { Db } from "./types.ts";

/** Public snapshot written by `npm run export:public` (committed; used by the GitHub Pages build). */
export const PUBLIC_SNAPSHOT = path.join(process.cwd(), "public-data", "jobs.json");

/** Data for the dashboard pages: the live local db, or the public snapshot in the Pages build. */
export async function loadDashboardDb(): Promise<Db> {
  if (process.env.PAGES_EXPORT === "1") return JSON.parse(await readFile(PUBLIC_SNAPSHOT, "utf8")) as Db;
  await connection(); // read the local JSON db per request, never at build time
  const db = await readDb();
  return { ...db, jobs: db.jobs.map(lightJob) };
}
