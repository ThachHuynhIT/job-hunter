import { connection } from "next/server";
import { createManualJob, type ManualJobInput } from "@/lib/job-ops.ts";
import { lightJob, readDb, updateDb } from "@/lib/store.ts";

export async function GET() {
  await connection();
  const db = await readDb();
  return Response.json({ ...db, jobs: db.jobs.map(lightJob) });
}

/** Manually add a posting (e.g. one seen on LinkedIn) by pasting its details. */
export async function POST(req: Request) {
  const body = (await req.json()) as ManualJobInput;
  const result = await updateDb((db) => {
    const r = createManualJob(db.jobs, body);
    if ("job" in r && !r.duplicate) db.jobs.push(r.job);
    return r;
  });
  if ("error" in result) return Response.json(result, { status: 400 });
  return Response.json(result, { status: result.duplicate ? 200 : 201 });
}
