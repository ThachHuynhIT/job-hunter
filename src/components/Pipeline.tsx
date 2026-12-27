"use client";

import { useState } from "react";
import { STATUS_LABEL, type Job, type JobStatus } from "@/lib/types.ts";
import { Chip, cx, fmtDate, timeAgo } from "./ui";

const COLUMNS: { status: JobStatus; hint: string; tone: string }[] = [
  { status: "applied", hint: "chờ phản hồi", tone: "border-t-[#9aa5c4]" },
  { status: "assessment", hint: "làm bài test", tone: "border-t-mid" },
  { status: "interview", hint: "đang phỏng vấn", tone: "border-t-[#2f4fa8]" },
  { status: "offer", hint: "🎉", tone: "border-t-good" },
  { status: "rejected", hint: "rút kinh nghiệm", tone: "border-t-signal" },
];

/** Kanban of submitted applications. Stale = no reply after 14 days. */
export default function Pipeline({ jobs, onOpen }: { jobs: Job[]; onOpen: (id: string) => void }) {
  const [now] = useState(() => Date.now());
  return (
    <section className="mt-4 grid gap-3 lg:grid-cols-5">
      {COLUMNS.map((col) => {
        const items = jobs
          .filter((j) => j.status === col.status)
          .sort((a, b) => (b.appliedAt ?? "").localeCompare(a.appliedAt ?? ""));
        return (
          <div key={col.status} className={cx("rounded-xl border border-t-4 border-line bg-[#efece4] p-2", col.tone)}>
            <div className="flex items-baseline justify-between px-1 pb-2">
              <h3 className="text-sm font-semibold">{STATUS_LABEL[col.status]}</h3>
              <span className="font-mono text-xs text-muted">
                {items.length} · {col.hint}
              </span>
            </div>
            <div className="scroll-thin max-h-[70vh] space-y-2 overflow-y-auto pr-1">
              {items.map((j) => {
                const days = j.appliedAt ? Math.floor((now - new Date(j.appliedAt).getTime()) / 864e5) : 0;
                const stale = col.status === "applied" && days >= 14;
                const lastMail = j.emails[j.emails.length - 1];
                return (
                  <button key={j.id} onClick={() => onOpen(j.id)} className="block w-full rounded-lg border border-line bg-card p-3 text-left transition hover:border-ink">
                    <p className="truncate text-sm font-semibold" title={j.company}>
                      {j.company}
                    </p>
                    <p className="line-clamp-2 text-xs text-muted [overflow-wrap:anywhere]" title={j.title}>
                      {j.title}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-1">
                      {j.appliedVia && <Chip>{j.appliedVia}</Chip>}
                      {stale && <Chip tone="warn">{days} ngày chưa hồi âm</Chip>}
                      {j.deadline && <Chip tone={new Date(j.deadline).getTime() < now ? "bad" : "warn"}>hạn {fmtDate(j.deadline)}</Chip>}
                    </div>
                    <p className="mt-1.5 text-[11px] text-muted">
                      Nộp {fmtDate(j.appliedAt)}
                      {lastMail ? ` · mail cuối ${timeAgo(lastMail.date)}` : ""}
                    </p>
                  </button>
                );
              })}
              {items.length === 0 && <p className="px-1 py-4 text-center text-xs text-muted">—</p>}
            </div>
          </div>
        );
      })}
    </section>
  );
}
