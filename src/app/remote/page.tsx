import type { Metadata } from "next";
import { Suspense } from "react";
import Dashboard from "@/components/Dashboard";
import { loadDashboardDb } from "@/lib/load.ts";

export const metadata: Metadata = { title: "Job Hunter · Remote" };

/** Same database as "/", remote jobs only (see lib/views.ts). */
export default function RemotePage() {
  return (
    <Suspense fallback={<p className="p-10 text-center text-muted">Đang tải danh sách việc remote…</p>}>
      <JobsFromDisk />
    </Suspense>
  );
}

async function JobsFromDisk() {
  return <Dashboard initial={await loadDashboardDb()} view="remote" />;
}
