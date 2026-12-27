import { refreshAll } from "@/lib/refresh.ts";
import type { JobSource } from "@/lib/types.ts";

// Pulls new postings from every source (takes 1–3 minutes: ITviec is fetched slowly on purpose).
let running: Promise<unknown> | null = null;

export async function POST(req: Request) {
  if (running) return Response.json({ error: "Đang tìm việc, vui lòng chờ lượt trước xong" }, { status: 409 });
  const { sources } = (await req.json().catch(() => ({}))) as { sources?: JobSource[] };
  const p = refreshAll(sources);
  running = p;
  try {
    return Response.json(await p);
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  } finally {
    running = null;
  }
}
