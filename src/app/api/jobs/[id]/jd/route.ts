import type { NextRequest } from "next/server";
import { applyScores } from "@/lib/scoring.ts";
import { fetchItviecDescription } from "@/lib/sources/itviec.ts";
import { readDb, updateDb } from "@/lib/store.ts";

/** Download the full JD for an ITviec posting and re-score it. */
export async function POST(_req: NextRequest, ctx: RouteContext<"/api/jobs/[id]/jd">) {
  const { id } = await ctx.params;
  const db = await readDb();
  const job = db.jobs.find((j) => j.id === id);
  if (!job) return Response.json({ error: "Không tìm thấy" }, { status: 404 });
  const slug = job.url?.match(/itviec\.com\/it-jobs\/([^/?#]+)/)?.[1];
  if (!slug) return Response.json({ error: "Chỉ hỗ trợ tải JD tự động cho tin ITviec. Với nguồn khác, dán JD vào ô mô tả." }, { status: 400 });

  let text: string;
  try {
    text = await fetchItviecDescription(slug);
  } catch (e) {
    return Response.json({ error: `Không tải được JD: ${(e as Error).message}` }, { status: 502 });
  }
  const updated = await updateDb((d) => {
    const j = d.jobs.find((x) => x.id === id);
    if (!j) return null;
    j.description = text;
    applyScores(j);
    return j;
  });
  return Response.json(updated);
}
