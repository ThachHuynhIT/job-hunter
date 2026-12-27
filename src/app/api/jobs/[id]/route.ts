import type { NextRequest } from "next/server";
import { applyPatch, validatePatch, type JobPatch } from "@/lib/job-ops.ts";
import { readDb, updateDb } from "@/lib/store.ts";

export async function GET(_req: NextRequest, ctx: RouteContext<"/api/jobs/[id]">) {
  const { id } = await ctx.params;
  const job = (await readDb()).jobs.find((j) => j.id === id);
  return job ? Response.json(job) : Response.json({ error: "Không tìm thấy" }, { status: 404 });
}

export async function PATCH(req: NextRequest, ctx: RouteContext<"/api/jobs/[id]">) {
  const { id } = await ctx.params;
  const patch = (await req.json()) as JobPatch;
  const invalid = validatePatch(patch);
  if (invalid) return Response.json({ error: invalid }, { status: 400 });

  const job = await updateDb((db) => {
    const j = db.jobs.find((x) => x.id === id);
    if (!j) return null;
    applyPatch(j, patch);
    return j;
  });
  if (!job) return Response.json({ error: "Không tìm thấy" }, { status: 404 });
  return Response.json(job);
}

export async function DELETE(_req: NextRequest, ctx: RouteContext<"/api/jobs/[id]">) {
  const { id } = await ctx.params;
  const ok = await updateDb((db) => {
    const before = db.jobs.length;
    db.jobs = db.jobs.filter((x) => x.id !== id);
    return db.jobs.length < before;
  });
  return ok ? new Response(null, { status: 204 }) : Response.json({ error: "Không tìm thấy" }, { status: 404 });
}
