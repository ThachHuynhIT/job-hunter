import { fetchCompanies } from "./sources/companies.ts";
import { fetchHimalayas } from "./sources/himalayas.ts";
import { fetchItviec } from "./sources/itviec.ts";
import { fetchJobicy, fetchRemoteOk, fetchRemotive } from "./sources/remote-boards.ts";
import { mergeRaw, readDb, updateDb } from "./store.ts";
import { bestScore } from "./scoring.ts";
import type { JobSource, RawJob, RefreshReport, SourceReport } from "./types.ts";

/** Postings scoring below this are not worth storing. */
export const MIN_SCORE_TO_KEEP = 35;

type Fetcher = () => Promise<RawJob[]>;

export async function refreshAll(only?: JobSource[], log: (s: string) => void = () => {}): Promise<RefreshReport> {
  // Which ITviec postings already have a JD (skip re-downloading them).
  const before = await readDb();
  const knownSlugsWithJd = new Set(before.jobs.filter((j) => j.source === "itviec" && j.description.length > 200 && j.url).map((j) => j.url!.split("/it-jobs/")[1]));

  const knownDesc = new Map<string, string>();
  for (const j of before.jobs) {
    if (!j.description) continue;
    if (j.url) knownDesc.set(j.url, j.description);
    if (j.source === "itviec" && j.url) knownDesc.set(`itviec|${j.url.split("/it-jobs/")[1]}`, j.description);
  }

  const fetchers: [JobSource, Fetcher][] = [
    ["itviec", () => fetchItviec({ knownSlugsWithJd })],
    ["himalayas", fetchHimalayas],
    ["remotive", fetchRemotive],
    ["remoteok", fetchRemoteOk],
    ["jobicy", fetchJobicy],
    ["company", fetchCompanies],
  ];
  const selected = fetchers.filter(([s]) => !only || only.includes(s));

  const reports: SourceReport[] = [];
  const kept: RawJob[] = [];
  // Run sources in parallel; each one is internally rate-limited.
  await Promise.all(
    selected.map(async ([source, fn]) => {
      try {
        log(`→ ${source}…`);
        const raws = await fn();
        // Listings we already stored come back without their JD (not re-downloaded):
        // score them with the stored JD, otherwise they'd be judged on the title alone.
        for (const r of raws) if (!r.description) r.description = knownDesc.get(`${r.source}|${r.sourceId}`) ?? knownDesc.get(r.url ?? "") ?? "";
        const good = raws.filter((r) => r.vnEligible !== false && bestScore(r) >= MIN_SCORE_TO_KEEP);
        kept.push(...good);
        reports.push({ source, fetched: raws.length, kept: good.length });
        log(`✓ ${source}: ${raws.length} tin, giữ ${good.length}`);
      } catch (e) {
        reports.push({ source, fetched: 0, kept: 0, error: (e as Error).message });
        log(`✗ ${source}: ${(e as Error).message}`);
      }
    }),
  );

  return updateDb((db) => {
    const { added, updated } = mergeRaw(db, kept);
    const report: RefreshReport = { at: new Date().toISOString(), added, updated, sources: reports };
    db.meta.lastRefresh = report.at;
    db.meta.lastRefreshReport = report;
    return report;
  });
}
