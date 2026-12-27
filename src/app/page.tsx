import { Suspense } from "react";
import Dashboard from "@/components/Dashboard";
import { loadDashboardDb } from "@/lib/load.ts";

export default function Home() {
  return (
    <Suspense fallback={<p className="p-10 text-center text-muted">Đang tải danh sách việc…</p>}>
      <JobsFromDisk />
    </Suspense>
  );
}

async function JobsFromDisk() {
  return <Dashboard initial={await loadDashboardDb()} />;
}
