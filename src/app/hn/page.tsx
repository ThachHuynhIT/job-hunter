import type { Metadata } from "next";
import { Suspense } from "react";
import Dashboard from "@/components/Dashboard";
import { loadDashboardDb } from "@/lib/load.ts";

export const metadata: Metadata = { title: "Job Hunter · Hà Nội" };

/** Same database as "/", but only jobs located in Hanoi, scored for Hanoi. */
export default function HanoiPage() {
  return (
    <Suspense fallback={<p className="p-10 text-center text-muted">Đang tải danh sách việc ở Hà Nội…</p>}>
      <JobsFromDisk />
    </Suspense>
  );
}

async function JobsFromDisk() {
  return <Dashboard initial={await loadDashboardDb()} region="hn" />;
}
