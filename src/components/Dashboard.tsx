"use client";

import Link from "next/link";
import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import { BOARD_SEARCHES_BY_VIEW } from "@/lib/links.ts";
import { applyPatch, createManualJob, validatePatch, type JobPatch, type ManualJobInput } from "@/lib/job-ops.ts";
import { addLocalJob, applyLocal, deleteLocalJob, exportLocal, importLocal, localChangeCount, saveJob } from "@/lib/local-store.ts";
import { STATIC_SITE } from "@/lib/mode.ts";
import { sameCompany } from "@/lib/text.ts";
import { VIEWS, VIEW_ORDER, forView, inView, type View } from "@/lib/views.ts";
import { SOURCE_LABEL, STATUS_LABEL, type Db, type Job, type JobSource, type JobStatus, type RefreshReport } from "@/lib/types.ts";
import JobDrawer from "./JobDrawer";
import JobRow from "./JobRow";
import Pipeline from "./Pipeline";
import { Button, Chip, cx, fmtDateTime, timeAgo } from "./ui";

type Tab = "todo" | "pipeline" | "all";
type Sort = "score" | "newest";

const APPLIED_LIKE: JobStatus[] = ["applied", "assessment", "interview", "offer", "rejected"];
const FREELANCE_FLAG = "Freelance / hợp đồng / part-time";

/** One page per area (TP.HCM, Remote, Hà Nội): see lib/views.ts. Company-history warnings always use all applications. */
const noSubscribe = () => () => {};
const SAVE_FAILED = "Không lưu được vào trình duyệt (bộ nhớ đầy hoặc đang ở chế độ ẩn danh)";

export default function Dashboard({ initial, view = "hcm" }: { initial: Db; view?: View }) {
  // Static site: the prerendered HTML holds the public snapshot. Once running in the browser,
  // remount with this device's saved edits layered on top (localStorage is not readable during prerender).
  const onClient = useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  );
  const local = useMemo(() => (STATIC_SITE && onClient ? applyLocal(initial) : null), [onClient, initial]);
  return <DashboardView key={local ? "local" : "snapshot"} initial={local ?? initial} view={view} initialChanges={local ? localChangeCount() : 0} />;
}

function DashboardView({ initial, view, initialChanges }: { initial: Db; view: View; initialChanges: number }) {
  const [db, setDb] = useState<Db>(initial);
  const [changes, setChanges] = useState(initialChanges);
  const restoreInput = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<Tab>("todo");
  const [query, setQuery] = useState("");
  const [minScore, setMinScore] = useState(50);
  const [source, setSource] = useState<JobSource | "all">("all");
  const [hideAppliedCompanies, setHideAppliedCompanies] = useState(false);
  const [hideFreelance, setHideFreelance] = useState(true);
  const [sort, setSort] = useState<Sort>("score");
  const [openId, setOpenId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [showFilters, setShowFilters] = useState(false); // phones: filters folded behind a button
  const [now] = useState(() => Date.now());

  const allJobs = db.jobs;
  const jobs = useMemo(() => allJobs.filter((j) => inView(j, view)).map((j) => forView(j, view)), [allJobs, view]);
  /** "Worth applying" count per page, for the area switcher. */
  const todoByView = useMemo(() => {
    const todo = allJobs.filter((j) => j.status === "new" || j.status === "saved");
    return Object.fromEntries(VIEW_ORDER.map((v) => [v, todo.filter((j) => inView(j, v)).length])) as Record<View, number>;
  }, [allJobs]);
  const appliedJobs = useMemo(() => jobs.filter((j) => APPLIED_LIKE.includes(j.status)), [jobs]);
  const appliedAnywhere = useMemo(() => allJobs.filter((j) => APPLIED_LIKE.includes(j.status)), [allJobs]);

  /** For a not-yet-applied job: earlier applications to the same company. */
  const companyHistory = useMemo(() => {
    const map = new Map<string, Job[]>();
    for (const j of jobs) {
      if (APPLIED_LIKE.includes(j.status)) continue;
      const prev = appliedAnywhere.filter((a) => a.id !== j.id && sameCompany(a.company, j.company));
      if (prev.length) map.set(j.id, prev);
    }
    return map;
  }, [jobs, appliedAnywhere]);

  const urgent = useMemo(
    () =>
      jobs
        .filter((j) => (j.deadline || j.nextAction) && ["assessment", "interview", "offer", "applied", "saved"].includes(j.status))
        .sort((a, b) => (a.deadline ?? "9999").localeCompare(b.deadline ?? "9999")),
    [jobs],
  );

  const stats = useMemo(() => {
    const found = jobs.filter((j) => j.source !== "gmail");
    const fresh = found.filter((j) => j.status === "new" || j.status === "saved");
    const responded = appliedJobs.filter((j) => ["assessment", "interview", "offer", "rejected"].includes(j.status)).length;
    return {
      found: found.length,
      strong: fresh.filter((j) => j.match.score >= 70).length,
      applied: appliedJobs.length,
      active: jobs.filter((j) => ["assessment", "interview", "offer"].includes(j.status)).length,
      rejected: jobs.filter((j) => j.status === "rejected").length,
      waiting: jobs.filter((j) => j.status === "applied").length,
      responseRate: appliedJobs.length ? Math.round((responded / appliedJobs.length) * 100) : 0,
    };
  }, [jobs, appliedJobs]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = jobs.filter((j) => {
      if (tab === "todo" && !(j.status === "new" || j.status === "saved")) return false;
      if (source !== "all" && j.source !== source) return false;
      if (tab !== "pipeline" && j.match.score < minScore && j.source !== "gmail") return false;
      if (hideAppliedCompanies && companyHistory.has(j.id)) return false;
      if (hideFreelance && tab !== "pipeline" && j.match.flags.includes(FREELANCE_FLAG) && !APPLIED_LIKE.includes(j.status)) return false;
      if (q) {
        const hay = `${j.title} ${j.company} ${j.location} ${j.tags.join(" ")} ${j.match.matched.join(" ")}`.toLowerCase();
        if (!q.split(/\s+/).every((w) => hay.includes(w))) return false;
      }
      return true;
    });
    list = list.sort((a, b) => {
      if (a.starred !== b.starred) return a.starred ? -1 : 1;
      if (sort === "newest") return (b.postedAt ?? b.fetchedAt).localeCompare(a.postedAt ?? a.fetchedAt);
      return b.match.score - a.match.score;
    });
    return list;
  }, [jobs, tab, query, minScore, source, hideAppliedCompanies, hideFreelance, companyHistory, sort]);

  const openJob = jobs.find((j) => j.id === openId) ?? null;

  function flash(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }

  function replaceJob(job: Job) {
    setDb((d) => ({ ...d, jobs: d.jobs.map((j) => (j.id === job.id ? job : j)) }));
  }

  async function patchJob(id: string, patch: JobPatch) {
    if (STATIC_SITE) {
      const current = db.jobs.find((j) => j.id === id);
      if (!current) return;
      const invalid = validatePatch(patch);
      if (invalid) return flash(invalid);
      const next = structuredClone(current);
      applyPatch(next, patch);
      try {
        saveJob(next);
      } catch {
        return flash(SAVE_FAILED);
      }
      setChanges(localChangeCount());
      return replaceJob(next);
    }
    const res = await fetch(`/api/jobs/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) });
    if (!res.ok) return flash((await res.json()).error ?? "Lỗi lưu");
    replaceJob(await res.json());
  }

  async function deleteJob(id: string) {
    if (STATIC_SITE) {
      try {
        deleteLocalJob(id);
      } catch {
        return flash(SAVE_FAILED);
      }
      setChanges(localChangeCount());
      setDb((d) => ({ ...d, jobs: d.jobs.filter((j) => j.id !== id) }));
      return setOpenId(null);
    }
    const res = await fetch(`/api/jobs/${id}`, { method: "DELETE" });
    if (!res.ok) return flash("Không xoá được");
    setDb((d) => ({ ...d, jobs: d.jobs.filter((j) => j.id !== id) }));
    setOpenId(null);
  }

  async function addJob(form: ManualJobInput): Promise<{ job: Job; duplicate: boolean } | { error: string }> {
    if (!STATIC_SITE) {
      const res = await fetch("/api/jobs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const data = await res.json();
      return res.ok ? data : { error: data.error ?? "Lỗi" };
    }
    const r = createManualJob(db.jobs, form);
    if ("job" in r && !r.duplicate) {
      try {
        addLocalJob(r.job);
      } catch {
        return { error: SAVE_FAILED };
      }
      setChanges(localChangeCount());
    }
    return r;
  }

  function downloadBackup() {
    const url = URL.createObjectURL(new Blob([exportLocal()], { type: "application/json" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `job-hunter-sao-luu-${new Date().toISOString().slice(0, 10)}.json` });
    a.click();
    URL.revokeObjectURL(url);
  }

  async function restoreBackup(file: File) {
    try {
      importLocal(await file.text());
      location.reload();
    } catch (e) {
      flash(`Không khôi phục được: ${(e as Error).message}`);
    }
  }

  async function reload() {
    const res = await fetch("/api/jobs", { cache: "no-store" });
    setDb(await res.json());
  }

  async function refresh() {
    setRefreshing(true);
    try {
      const res = await fetch("/api/refresh", { method: "POST" });
      const data = (await res.json()) as RefreshReport & { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Lỗi");
      await reload();
      const errs = data.sources.filter((s) => s.error).map((s) => SOURCE_LABEL[s.source]);
      flash(`Thêm ${data.added} việc mới, cập nhật ${data.updated}${errs.length ? ` · lỗi nguồn: ${errs.join(", ")}` : ""}`);
    } catch (e) {
      flash(`Tìm việc thất bại: ${(e as Error).message}`);
    } finally {
      setRefreshing(false);
    }
  }

  const sourceCounts = useMemo(() => {
    const c = new Map<JobSource, number>();
    for (const j of jobs) c.set(j.source, (c.get(j.source) ?? 0) + 1);
    return c;
  }, [jobs]);

  return (
    <div className="mx-auto max-w-[1280px] px-4 pb-24 sm:px-6">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line py-6">
        <div className="w-full sm:w-auto">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted">Frontend · React / TypeScript · {VIEWS[view].tagline}</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">
            Job Hunter<span className="text-signal">.</span>
          </h1>
          <p className="mt-1 text-sm text-muted">
            Lấy việc lần cuối: {db.meta.lastRefresh ? `${fmtDateTime(db.meta.lastRefresh)} (${timeAgo(db.meta.lastRefresh)})` : "chưa"}
            {STATIC_SITE ? ` · lưu trên trình duyệt này: ${changes} việc đã sửa` : ` · Gmail: ${db.meta.lastGmailSync ? fmtDateTime(db.meta.lastGmailSync) : "chưa"}`}
          </p>
          <nav aria-label="Khu vực" className="mt-4 grid grid-cols-3 gap-1 rounded-xl border border-line bg-card p-1 sm:inline-grid">
            {VIEW_ORDER.map((v) => (
              <Link
                key={v}
                href={VIEWS[v].href}
                aria-current={v === view ? "page" : undefined}
                className={cx("rounded-lg px-3 py-2 text-center text-sm font-semibold transition sm:px-5", v === view ? "bg-ink text-paper" : "text-muted hover:bg-paper hover:text-ink")}
              >
                {VIEWS[v].label} <span className={cx("font-mono text-xs", v === view ? "text-[#d8d3c7]" : "text-muted")}>{todoByView[v]}</span>
              </Link>
            ))}
          </nav>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/resources" className="rounded-lg px-3 py-1.5 text-sm font-medium hover:bg-[#ece8de]">
            Tài nguyên &amp; skill
          </Link>
          {STATIC_SITE && (
            <>
              <Button variant="outline" onClick={downloadBackup} title="Tải file sao lưu các thay đổi lưu trên trình duyệt này">
                ⤓ Sao lưu
              </Button>
              <Button variant="outline" onClick={() => restoreInput.current?.click()} title="Nạp lại file sao lưu (ghi đè thay đổi trên trình duyệt này)">
                ⤒ Khôi phục
              </Button>
              <input
                ref={restoreInput}
                type="file"
                accept="application/json,.json"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) restoreBackup(f);
                  e.target.value = "";
                }}
              />
            </>
          )}
          <Button variant="outline" onClick={() => setAdding(true)}>
            + Thêm việc
          </Button>
          {!STATIC_SITE && (
            <>
              <Button variant="primary" onClick={refresh} disabled={refreshing} title="Lấy tin mới từ ITviec, Himalayas, Remotive, Remote OK, Jobicy (1–3 phút)">
                {refreshing ? (
                  <>
                    <span className="size-3 animate-spin rounded-full border-2 border-paper border-t-transparent" /> Đang tìm… (1–3 phút)
                  </>
                ) : (
                  "↻ Tìm việc mới"
                )}
              </Button>
            </>
          )}
        </div>
      </header>

      {/* Urgent */}
      {urgent.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-signal">
            <span className="size-2 animate-pulse rounded-full bg-signal" /> Cần làm ngay
          </h2>
          <div className="grid gap-3 md:grid-cols-2">
            {urgent.map((j) => {
              const overdue = j.deadline && new Date(j.deadline).getTime() < now;
              return (
                <button
                  key={j.id}
                  onClick={() => setOpenId(j.id)}
                  className={cx("min-w-0 rounded-xl border-l-4 bg-card p-4 text-left shadow-[0_1px_0_var(--line)] transition hover:shadow-md", overdue ? "border-signal" : "border-mid")}
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{j.company}</p>
                      <p className="truncate text-sm text-muted">{j.title}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0 sm:flex-col sm:items-end">
                      <Chip tone="dark">{STATUS_LABEL[j.status]}</Chip>
                      {j.deadline && (
                        <span className={cx("font-mono text-xs font-semibold", overdue ? "text-signal" : "text-[#8a5d05]")}>
                          {overdue ? `quá hạn ${timeAgo(j.deadline)}` : `hạn ${fmtDateTime(j.deadline)} · ${timeAgo(j.deadline)}`}
                        </span>
                      )}
                    </div>
                  </div>
                  {j.nextAction && <p className="mt-2 text-sm leading-snug">{j.nextAction}</p>}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Stats */}
      <section className="mt-5 grid grid-cols-3 gap-2 sm:mt-6 sm:gap-3 lg:grid-cols-6">
        <Stat label="Việc tìm được" value={stats.found} hint="từ các trang tuyển dụng" />
        <Stat label="Phù hợp cao, chưa nộp" value={stats.strong} hint="điểm ≥ 70" accent />
        <Stat label="Đã nộp" value={stats.applied} hint={`${stats.waiting} đang chờ phản hồi`} />
        <Stat label="Test / Phỏng vấn" value={stats.active} hint="đang trong vòng tuyển" />
        <Stat label="Bị từ chối" value={stats.rejected} hint="đừng nản 🙂" />
        <Stat label="Tỉ lệ phản hồi" value={`${stats.responseRate}%`} hint="có hồi âm / đã nộp" />
      </section>

      {/* Tabs + filters */}
      <section className="z-10 -mx-4 mt-6 border-b sm:sticky sm:top-0 border-line bg-paper/95 px-4 pt-2 backdrop-blur sm:-mx-6 sm:px-6">
        <div className="flex items-center gap-0.5 overflow-x-auto whitespace-nowrap [scrollbar-width:none] sm:gap-1">
          {(
            [
              ["todo", `Việc nên nộp`, jobs.filter((j) => j.status === "new" || j.status === "saved").length],
              ["pipeline", "Đơn đã nộp", appliedJobs.length],
              ["all", "Tất cả", jobs.length],
            ] as [Tab, string, number][]
          ).map(([t, label, n]) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={cx("relative shrink-0 px-2 py-2 text-[13px] font-semibold transition sm:px-3 sm:text-sm", tab === t ? "text-ink" : "text-muted hover:text-ink")}
            >
              {label} <span className="font-mono text-xs text-muted">{n}</span>
              {tab === t && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded bg-signal" />}
            </button>
          ))}
        </div>
        {tab !== "pipeline" && (
          <div className="flex flex-wrap items-center gap-2 py-3">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm theo vị trí, công ty, kỹ năng…"
              className="min-w-0 flex-1 rounded-lg border border-line bg-card px-3 py-2 text-sm outline-none focus:border-ink sm:w-72 sm:flex-none sm:py-1.5"
            />
            <button
              onClick={() => setShowFilters((v) => !v)}
              aria-expanded={showFilters}
              className={cx("shrink-0 rounded-lg border px-3 py-2 text-sm font-medium sm:hidden", showFilters ? "border-ink bg-ink text-paper" : "border-line bg-card")}
            >
              {visible.length} việc · Lọc {showFilters ? "▴" : "▾"}
            </button>
            <div className={cx("w-full flex-wrap items-center gap-2 sm:contents", showFilters ? "flex" : "hidden")}>
              <label className="flex items-center gap-2 rounded-lg border border-line bg-card px-3 py-1.5 text-sm">
                Điểm ≥ <span className="w-6 font-mono font-semibold">{minScore}</span>
                <input type="range" min={0} max={90} step={5} value={minScore} onChange={(e) => setMinScore(Number(e.target.value))} className="w-24 accent-[var(--signal)]" />
              </label>
              <select value={source} onChange={(e) => setSource(e.target.value as JobSource | "all")} className="rounded-lg border border-line bg-card px-2 py-1.5 text-sm">
                <option value="all">Mọi nguồn</option>
                {[...sourceCounts.entries()].map(([s, n]) => (
                  <option key={s} value={s}>
                    {SOURCE_LABEL[s]} ({n})
                  </option>
                ))}
              </select>
              <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="rounded-lg border border-line bg-card px-2 py-1.5 text-sm">
                <option value="score">Sắp theo độ phù hợp</option>
                <option value="newest">Sắp theo mới đăng</option>
              </select>
              <label className="flex items-center gap-1.5 text-sm text-muted">
                <input type="checkbox" checked={hideAppliedCompanies} onChange={(e) => setHideAppliedCompanies(e.target.checked)} className="accent-[var(--signal)]" />
                Ẩn công ty đã nộp
              </label>
              <label className="flex items-center gap-1.5 text-sm text-muted">
                <input type="checkbox" checked={hideFreelance} onChange={(e) => setHideFreelance(e.target.checked)} className="accent-[var(--signal)]" />
                Ẩn freelance / part-time
              </label>
            </div>
            <span className="ml-auto hidden font-mono text-xs text-muted sm:inline">{visible.length} việc</span>
          </div>
        )}
      </section>

      {tab === "pipeline" ? (
        <Pipeline jobs={appliedJobs} onOpen={setOpenId} />
      ) : (
        <section className="mt-4 space-y-2">
          {visible.length === 0 && (
            <p className="rounded-xl border border-dashed border-line p-10 text-center text-muted">Không có việc nào khớp bộ lọc. Thử hạ điểm tối thiểu hoặc bấm “Tìm việc mới”.</p>
          )}
          {visible.map((j) => (
            <JobRow
              key={j.id}
              job={j}
              previous={companyHistory.get(j.id)}
              onOpen={() => setOpenId(j.id)}
              onStar={() => patchJob(j.id, { starred: !j.starred })}
              onStatus={(s) => patchJob(j.id, { status: s })}
            />
          ))}
        </section>
      )}

      {/* Boards we don't crawl */}
      <section className="mt-10 rounded-xl border border-line bg-card p-4">
        <h2 className="text-sm font-semibold">Tìm thêm trên các trang không tự quét được</h2>
        <p className="mt-1 text-xs text-muted">Nút “Tìm việc mới” không tự quét LinkedIn, TopCV, VietnamWorks, Saramin (TopDev cũ). Các việc nguồn “Tổng hợp web” là do Claude tìm trên các trang này. Thấy việc hay thì bấm “+ Thêm việc”.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {BOARD_SEARCHES_BY_VIEW[view].map((b) => (
            <a key={b.href} href={b.href} target="_blank" rel="noreferrer" className="rounded-full border border-line px-3 py-1.5 text-sm hover:border-ink sm:py-1">
              {b.label} ↗
            </a>
          ))}
        </div>
        <p className="mt-3 text-[11px] text-muted">
          Nguồn dữ liệu: ITviec,{" "}
          <a className="underline" href="https://himalayas.app" target="_blank" rel="noreferrer">
            Himalayas
          </a>
          ,{" "}
          <a className="underline" href="https://remotive.com" target="_blank" rel="noreferrer">
            Remotive
          </a>
          ,{" "}
          <a className="underline" href="https://remoteok.com" target="_blank" rel="noreferrer">
            Remote OK
          </a>
          ,{" "}
          <a className="underline" href="https://jobicy.com" target="_blank" rel="noreferrer">
            Jobicy
          </a>
          . Điểm phù hợp là ước lượng theo từ khoá, không phải dự đoán kết quả tuyển.
        </p>
      </section>

      {openJob && (
        <JobDrawer
          key={openJob.id}
          job={openJob}
          previous={companyHistory.get(openJob.id)}
          onClose={() => setOpenId(null)}
          onPatch={(p) => patchJob(openJob.id, p)}
          onReplace={replaceJob}
          onDelete={() => deleteJob(openJob.id)}
          onFlash={flash}
        />
      )}

      {adding && (
        <AddJobDialog
          defaultLocation={VIEWS[view].defaultLocation}
          defaultWorkMode={VIEWS[view].defaultWorkMode}
          onClose={() => setAdding(false)}
          submit={addJob}
          onAdded={(job, dup) => {
            if (!dup) setDb((d) => ({ ...d, jobs: [...d.jobs, job] }));
            setAdding(false);
            setOpenId(job.id);
            flash(dup ? "Việc này đã có trong danh sách" : "Đã thêm việc");
          }}
        />
      )}

      {toast && (
        <div role="status" className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full bg-ink px-4 py-2 text-sm text-paper shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, hint, accent }: { label: string; value: number | string; hint: string; accent?: boolean }) {
  return (
    <div className={cx("min-w-0 rounded-xl border p-2.5 sm:p-4", accent ? "border-ink bg-ink text-paper" : "border-line bg-card")}>
      <p className={cx("text-[11px] font-medium leading-tight sm:text-xs", accent ? "text-[#d8d3c7]" : "text-muted")}>{label}</p>
      <p className="mt-1 font-mono text-2xl font-semibold tracking-tight sm:text-3xl">{value}</p>
      <p className={cx("mt-1 hidden text-[11px] sm:block", accent ? "text-[#b8b2a4]" : "text-muted")}>{hint}</p>
    </div>
  );
}

function AddJobDialog({
  defaultLocation,
  defaultWorkMode,
  submit: save,
  onClose,
  onAdded,
}: {
  defaultLocation: string;
  defaultWorkMode: string;
  submit: (form: ManualJobInput) => Promise<{ job: Job; duplicate: boolean } | { error: string }>;
  onClose: () => void;
  onAdded: (job: Job, duplicate: boolean) => void;
}) {
  const [form, setForm] = useState({ title: "", company: "", url: "", location: defaultLocation, workMode: defaultWorkMode, description: "" });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const result = await save({ ...form, workMode: form.workMode as ManualJobInput["workMode"] });
    setBusy(false);
    if ("error" in result) return setErr(result.error);
    onAdded(result.job, result.duplicate);
  }

  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-ink/40 p-4" onClick={onClose}>
      <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="w-full max-w-lg space-y-3 rounded-2xl bg-card p-5 shadow-xl">
        <h2 className="text-lg font-semibold">Thêm việc (từ LinkedIn, TopCV, Facebook…)</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <input required value={form.title} onChange={set("title")} placeholder="Vị trí *" className="rounded-lg border border-line px-3 py-2 text-sm" />
          <input required value={form.company} onChange={set("company")} placeholder="Công ty *" className="rounded-lg border border-line px-3 py-2 text-sm" />
          <input value={form.url} onChange={set("url")} placeholder="Link tin tuyển dụng" className="rounded-lg border border-line px-3 py-2 text-sm sm:col-span-2" />
          <input value={form.location} onChange={set("location")} placeholder="Địa điểm" className="rounded-lg border border-line px-3 py-2 text-sm" />
          <select value={form.workMode} onChange={set("workMode")} className="rounded-lg border border-line px-3 py-2 text-sm">
            <option value="unknown">Hình thức?</option>
            <option value="onsite">Văn phòng</option>
            <option value="hybrid">Hybrid</option>
            <option value="remote">Remote</option>
          </select>
        </div>
        <textarea
          value={form.description}
          onChange={set("description")}
          rows={7}
          placeholder="Dán JD vào đây để chấm điểm phù hợp"
          className="w-full rounded-lg border border-line px-3 py-2 text-sm"
        />
        {err && <p className="text-sm text-signal">{err}</p>}
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Huỷ</Button>
          <Button type="submit" variant="primary" disabled={busy}>
            {busy ? "Đang lưu…" : "Thêm & chấm điểm"}
          </Button>
        </div>
      </form>
    </div>
  );
}
