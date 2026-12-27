"use client";

import { SOURCE_LABEL, STATUS_LABEL, type Job, type JobStatus } from "@/lib/types.ts";
import { Chip, ScoreBadge, cx, fmtDate, timeAgo } from "./ui";

const MODE_LABEL = { remote: "Remote", hybrid: "Hybrid", onsite: "Văn phòng", unknown: "" } as const;

export default function JobRow({ job, previous, onOpen, onStar, onStatus }: { job: Job; previous?: Job[]; onOpen: () => void; onStar: () => void; onStatus: (s: JobStatus) => void }) {
  const applied = ["applied", "assessment", "interview", "offer", "rejected"].includes(job.status);
  return (
    <article className={cx("group flex gap-4 rounded-xl border bg-card p-4 transition hover:border-ink", job.starred ? "border-[#e9c46a]" : "border-line", job.status === "skipped" && "opacity-60")}>
      <ScoreBadge score={job.match.score} muted={job.source === "gmail" && !(job.description || job.descriptionLength)} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
          <button onClick={onOpen} className="min-w-0 text-left">
            <h3 className="font-semibold leading-snug [overflow-wrap:anywhere] group-hover:underline">{job.title}</h3>
            <p className="text-sm text-muted [overflow-wrap:anywhere]">{job.company}</p>
          </button>
          <div className="flex shrink-0 items-center gap-1">
            <button
              onClick={onStar}
              title={job.starred ? "Bỏ ghim" : "Ghim lên đầu"}
              aria-label={job.starred ? "Bỏ ghim" : "Ghim lên đầu"}
              aria-pressed={job.starred}
              className={cx("grid size-10 place-items-center rounded-md text-xl leading-none sm:size-8 sm:text-lg", job.starred ? "text-[#d4a017]" : "text-line hover:text-muted")}
            >
              ★
            </button>
            <select
              value={job.status}
              onChange={(e) => onStatus(e.target.value as JobStatus)}
              aria-label="Trạng thái"
              className={cx(
                "rounded-lg border px-2 py-1.5 text-xs font-semibold sm:py-1",
                applied ? "border-ink bg-ink text-paper" : job.status === "saved" ? "border-mid text-[#8a5d05]" : "border-line bg-card",
              )}
            >
              {Object.entries(STATUS_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {job.location && <Chip>{job.location.length > 40 ? job.location.slice(0, 40) + "…" : job.location}</Chip>}
          {MODE_LABEL[job.workMode] && <Chip tone={job.workMode === "remote" ? "info" : "plain"}>{MODE_LABEL[job.workMode]}</Chip>}
          {job.salary && <Chip tone="good">{job.salary}</Chip>}
          <Chip>{SOURCE_LABEL[job.source]}</Chip>
          {job.postedAt && <span className="text-[11px] text-muted">đăng {timeAgo(job.postedAt)}</span>}
          {job.appliedAt && (
            <span className="text-[11px] font-medium text-ink">
              · nộp {fmtDate(job.appliedAt)}
              {job.appliedVia ? ` qua ${job.appliedVia}` : ""}
            </span>
          )}
        </div>

        {(job.match.matched.length > 0 || job.match.gaps.length > 0 || job.match.flags.length > 0 || previous) && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {previous && (
              <Chip tone="warn" title={previous.map((p) => `${p.title} — ${STATUS_LABEL[p.status]}`).join("\n")}>
                ⚠ Đã nộp công ty này {previous.length} lần ({STATUS_LABEL[previous[0].status]})
              </Chip>
            )}
            {job.match.matched.slice(0, 6).map((m) => (
              <Chip key={m} tone="good">
                ✓ {m}
              </Chip>
            ))}
            {job.match.gaps.slice(0, 4).map((g) => (
              <Chip key={g} tone="bad">
                ✗ {g}
              </Chip>
            ))}
            {job.match.flags.slice(0, 3).map((f) => (
              <Chip key={f} tone="warn">
                {f}
              </Chip>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
