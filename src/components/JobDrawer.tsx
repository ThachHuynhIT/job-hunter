"use client";

import { useEffect, useState } from "react";
import type { JobPatch } from "@/lib/job-ops.ts";
import { searchLinks, tailorPrompt } from "@/lib/links.ts";
import { STATIC_SITE } from "@/lib/mode.ts";
import { SOURCE_LABEL, STATUS_LABEL, type Job, type JobStatus } from "@/lib/types.ts";
import { Button, Chip, ScoreBadge, cx, fmtDate, fmtDateTime, timeAgo } from "./ui";

const FLOW: JobStatus[] = ["saved", "applied", "assessment", "interview", "offer", "rejected", "skipped"];

export default function JobDrawer({
  job,
  previous,
  onClose,
  onPatch,
  onReplace,
  onDelete,
  onFlash,
}: {
  job: Job;
  previous?: Job[];
  onClose: () => void;
  onPatch: (p: JobPatch) => Promise<void>;
  onReplace: (j: Job) => void;
  onDelete: () => void;
  onFlash: (m: string) => void;
}) {
  const [notes, setNotes] = useState(job.notes);
  const [nextAction, setNextAction] = useState(job.nextAction ?? "");
  const [deadline, setDeadline] = useState(toLocalInput(job.deadline));
  const [jd, setJd] = useState("");
  const [loadingJd, setLoadingJd] = useState(false);
  // List payloads carry no JD text (keeps the page light) — fetch it when the drawer opens.
  const [fullDesc, setFullDesc] = useState<string | null>(STATIC_SITE || job.description || !job.descriptionLength ? job.description : null);
  useEffect(() => {
    if (fullDesc !== null) return;
    let alive = true;
    fetch(`/api/jobs/${job.id}`)
      .then((r) => r.json())
      .then((j: Job) => alive && setFullDesc(j.description ?? ""))
      .catch(() => alive && setFullDesc(""));
    return () => {
      alive = false;
    };
  }, [job.id, fullDesc]);
  const description = job.description || fullDesc || "";
  const descLoading = !job.description && fullDesc === null;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function fetchJd() {
    setLoadingJd(true);
    const res = await fetch(`/api/jobs/${job.id}/jd`, { method: "POST" });
    const data = await res.json();
    setLoadingJd(false);
    if (!res.ok) return onFlash(data.error ?? "Không tải được JD");
    onReplace(data);
    onFlash(`Đã tải JD · điểm mới ${data.match.score}`);
  }

  async function copyPrompt() {
    await navigator.clipboard.writeText(tailorPrompt({ ...job, description }));
    onFlash("Đã copy prompt — dán vào Claude Code để sửa CV & viết thư");
  }

  const b = job.match.breakdown;
  const isItviec = job.url?.includes("itviec.com/it-jobs/");

  return (
    <div className="fixed inset-0 z-30 flex justify-end bg-ink/30" onClick={onClose}>
      <aside onClick={(e) => e.stopPropagation()} className="animate-slide-in scroll-thin h-full w-full max-w-2xl overflow-y-auto bg-paper shadow-2xl" aria-label={`Chi tiết ${job.title}`}>
        {/* Compact sticky bar (small on phones so the content keeps most of the screen) */}
        <div className="sticky top-0 z-10 flex items-start gap-3 border-b border-line bg-paper/95 px-4 py-3 backdrop-blur sm:gap-4 sm:p-5">
          <span className="sm:hidden">
            <ScoreBadge score={job.match.score} />
          </span>
          <span className="hidden sm:block">
            <ScoreBadge score={job.match.score} size="lg" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="line-clamp-2 text-base font-bold leading-snug [overflow-wrap:anywhere] sm:line-clamp-none sm:text-lg">{job.title}</h2>
            <p className="truncate text-sm text-muted sm:whitespace-normal">
              {[job.company, job.location, SOURCE_LABEL[job.source], job.postedAt && `đăng ${timeAgo(job.postedAt)}`].filter(Boolean).join(" · ")}
            </p>
          </div>
          <button onClick={onClose} className="-mr-2 -mt-1 grid size-10 shrink-0 place-items-center rounded-md text-2xl leading-none text-muted hover:text-ink" aria-label="Đóng">
            ×
          </button>
        </div>

        <div className="space-y-6 p-4 sm:p-5">
          <div className="flex flex-wrap gap-2">
            {job.url ? (
              <a
                href={job.url}
                target="_blank"
                rel="noreferrer"
                className="flex-1 whitespace-nowrap rounded-lg bg-signal px-3 py-2 text-center text-sm font-semibold text-white hover:brightness-95 sm:flex-none"
              >
                Mở tin gốc / Ứng tuyển ↗
              </a>
            ) : (
              <a
                href={`https://www.google.com/search?q=${encodeURIComponent(`"${job.company}" ${job.title.replace(/\(.*?\)/g, "")}`)}`}
                target="_blank"
                rel="noreferrer"
                className="flex-1 whitespace-nowrap rounded-lg border border-line bg-card px-3 py-2 text-center text-sm font-semibold hover:border-ink sm:flex-none"
                title="Đơn này chỉ biết qua email — tìm lại tin tuyển dụng gốc"
              >
                Tìm tin gốc ↗
              </a>
            )}
            <Button variant="outline" onClick={copyPrompt} className="flex-1 whitespace-nowrap py-2 sm:flex-none" title="Prompt cho Claude Code: sửa CV theo JD + viết email ứng tuyển tự nhiên">
              ✎ Copy prompt sửa CV & thư
            </Button>
          </div>

          {previous && (
            <div className="rounded-xl border border-[#eedcae] bg-[#fbf1dc] p-3 text-sm">
              <p className="font-semibold">⚠ Bạn đã từng nộp vào công ty này</p>
              <ul className="mt-1 list-disc pl-5">
                {previous.map((p) => (
                  <li key={p.id}>
                    {p.title} — <b>{STATUS_LABEL[p.status]}</b>
                    {p.appliedAt ? ` (nộp ${fmtDate(p.appliedAt)})` : ""}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Status */}
          <section>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">Trạng thái</h3>
            <div className="flex flex-wrap gap-1.5">
              {FLOW.map((s) => (
                <button
                  key={s}
                  onClick={() => onPatch({ status: s })}
                  className={cx("rounded-full border px-3 py-1 text-sm font-medium transition", job.status === s ? "border-ink bg-ink text-paper" : "border-line bg-card hover:border-ink")}
                >
                  {STATUS_LABEL[s]}
                </button>
              ))}
            </div>
            {job.appliedAt && (
              <p className="mt-2 text-sm text-muted">
                Nộp ngày {fmtDate(job.appliedAt)}
                {job.appliedVia ? ` qua ${job.appliedVia}` : ""}
              </p>
            )}
          </section>

          {/* Next step */}
          <section className="grid gap-3 sm:grid-cols-[1fr_200px]">
            <label className="text-sm">
              <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">Việc cần làm tiếp</span>
              <input
                value={nextAction}
                onChange={(e) => setNextAction(e.target.value)}
                onBlur={() => nextAction !== (job.nextAction ?? "") && onPatch({ nextAction })}
                placeholder="VD: làm bài test, gửi email follow-up…"
                className="w-full rounded-lg border border-line bg-card px-3 py-2"
              />
            </label>
            <label className="text-sm">
              <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">Hạn chót</span>
              <input
                type="datetime-local"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                onBlur={() => onPatch({ deadline: deadline ? new Date(deadline).toISOString() : null })}
                className="w-full rounded-lg border border-line bg-card px-3 py-2"
              />
            </label>
          </section>

          {/* Match */}
          <section>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">Vì sao {job.match.score} điểm</h3>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Bar label="Đúng vai trò" v={b.title} max={30} />
              <Bar label="Kỹ năng khớp" v={b.skills} max={40} />
              <Bar label="Kinh nghiệm" v={b.seniority} max={20} />
              <Bar label="Địa điểm" v={b.location} max={10} />
            </div>
            {b.penalty < 0 && <p className="mt-2 text-sm text-signal">Trừ {-b.penalty} điểm (stack thiếu / ngôn ngữ / loại hợp đồng)</p>}
            <div className="mt-3 flex flex-wrap gap-1.5">
              {job.match.matched.map((m) => (
                <Chip key={m} tone="good">
                  ✓ {m}
                </Chip>
              ))}
              {job.match.gaps.map((g) => (
                <Chip key={g} tone="bad">
                  ✗ {g}
                </Chip>
              ))}
              {job.match.flags.map((f) => (
                <Chip key={f} tone="warn">
                  {f}
                </Chip>
              ))}
            </div>
            {!description && !descLoading && (
              <p className="mt-2 text-xs text-muted">
                {STATIC_SITE && job.source !== "manual"
                  ? "Điểm đã chấm từ JD lúc lấy tin. Bản online không lưu JD: bấm “Mở tin gốc” để đọc, hoặc dán JD bên dưới để chấm lại."
                  : "Chưa có JD nên điểm chỉ dựa trên tiêu đề — tải hoặc dán JD để chấm chính xác hơn."}
              </p>
            )}
          </section>

          {/* Notes */}
          <section>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">Ghi chú</h3>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              onBlur={() => notes !== job.notes && onPatch({ notes })}
              rows={3}
              placeholder="Người liên hệ, lương đề xuất, cảm nhận sau phỏng vấn…"
              className="w-full rounded-lg border border-line bg-card px-3 py-2 text-sm"
            />
          </section>

          {/* E-mails */}
          {job.emails.length > 0 && (
            <section>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">Email liên quan (Gmail)</h3>
              <ol className="relative space-y-3 border-l border-line pl-4">
                {job.emails.map((e) => (
                  <li key={e.date + e.subject} className="text-sm">
                    <span
                      className={cx(
                        "absolute -left-[5px] mt-1.5 size-2.5 rounded-full",
                        e.kind === "rejected" ? "bg-signal" : e.kind === "assessment" || e.kind === "interview" ? "bg-mid" : "bg-[#9aa5c4]",
                      )}
                    />
                    <p className="font-medium">{e.subject}</p>
                    <p className="text-xs text-muted">
                      {fmtDateTime(e.date)} · {e.from}
                    </p>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {/* JD */}
          <section>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">Mô tả công việc</h3>
              {isItviec && !STATIC_SITE && (
                <Button onClick={fetchJd} disabled={loadingJd}>
                  {loadingJd ? "Đang tải…" : "↻ Tải lại JD từ ITviec"}
                </Button>
              )}
            </div>
            {descLoading ? (
              <p className="rounded-xl border border-line bg-card p-4 text-sm text-muted">Đang tải JD…</p>
            ) : description ? (
              <div className="scroll-thin max-h-[50vh] overflow-y-auto whitespace-pre-wrap rounded-xl border border-line bg-card p-4 text-sm leading-relaxed">{description}</div>
            ) : (
              <div className="space-y-2">
                <textarea
                  value={jd}
                  onChange={(e) => setJd(e.target.value)}
                  rows={6}
                  placeholder="Dán JD vào đây rồi bấm Lưu để chấm lại điểm"
                  className="w-full rounded-lg border border-line bg-card px-3 py-2 text-sm"
                />
                <Button variant="primary" disabled={!jd.trim()} onClick={() => onPatch({ description: jd.trim() })}>
                  Lưu JD & chấm lại
                </Button>
              </div>
            )}
            {job.tags.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1">
                {job.tags.map((t) => (
                  <Chip key={t}>{t}</Chip>
                ))}
              </div>
            )}
          </section>

          {/* Search elsewhere */}
          <section>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">Tìm việc này ở nơi khác</h3>
            <div className="flex flex-wrap gap-2">
              {searchLinks(job).map((l) => (
                <a key={l.label} href={l.href} target="_blank" rel="noreferrer" className="rounded-full border border-line bg-card px-3 py-1 text-sm hover:border-ink">
                  {l.label} ↗
                </a>
              ))}
            </div>
          </section>

          {/* History */}
          <section className="text-xs text-muted">
            <p>
              Lịch sử:{" "}
              {job.history.map((h, i) => (
                <span key={i}>
                  {i > 0 && " → "}
                  {STATUS_LABEL[h.status]} ({fmtDate(h.date)})
                </span>
              ))}
            </p>
            <button onClick={() => confirm(`Xoá "${job.title}" khỏi danh sách?`) && onDelete()} className="mt-3 text-signal underline-offset-2 hover:underline">
              Xoá việc này
            </button>
          </section>
        </div>
      </aside>
    </div>
  );
}

function Bar({ label, v, max }: { label: string; v: number; max: number }) {
  return (
    <div className="rounded-lg border border-line bg-card p-2">
      <div className="flex items-baseline justify-between text-xs">
        <span className="text-muted">{label}</span>
        <span className="font-mono font-semibold">
          {v}/{max}
        </span>
      </div>
      <div className="mt-1.5 h-1.5 rounded-full bg-line">
        <div className="h-1.5 rounded-full bg-ink" style={{ width: `${Math.max(0, Math.min(100, (v / max) * 100))}%` }} />
      </div>
    </div>
  );
}

function toLocalInput(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
