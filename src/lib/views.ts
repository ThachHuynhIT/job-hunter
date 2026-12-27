// The three dashboard pages. Every job belongs to the page(s) where the candidate could work it:
//   /        TP.HCM  on-site / hybrid jobs, plus anything without a known city elsewhere
//                    (e.g. applications known only from Gmail), so nothing gets lost
//   /remote  Remote  remote jobs, wherever the company is
//   /hn      Hà Nội  on-site / hybrid jobs in Hanoi, scored for Hanoi (`matchHn`)
// A posting listed for both HCMC and Hanoi shows on both city pages.
import { inRegion } from "./profile.ts";
import type { Job, WorkMode } from "./types.ts";

export type View = "hcm" | "remote" | "hn";

export const VIEWS: Record<View, { href: string; label: string; tagline: string; defaultLocation: string; defaultWorkMode: WorkMode }> = {
  hcm: { href: "/", label: "TP.HCM", tagline: "việc tại TP.HCM (văn phòng / hybrid)", defaultLocation: "Ho Chi Minh", defaultWorkMode: "unknown" },
  remote: { href: "/remote", label: "Remote", tagline: "việc remote, nhận ứng viên ở Việt Nam", defaultLocation: "Remote", defaultWorkMode: "remote" },
  hn: { href: "/hn", label: "Hà Nội", tagline: "việc tại Hà Nội (văn phòng / hybrid)", defaultLocation: "Hà Nội", defaultWorkMode: "unknown" },
};

export const VIEW_ORDER: View[] = ["hcm", "remote", "hn"];

/** Remote job: tagged remote, or no work mode but a location that only says remote. */
export function isRemote(job: Pick<Job, "workMode" | "location">): boolean {
  if (job.workMode === "remote") return true;
  if (job.workMode !== "unknown") return false;
  return /remote|từ xa|anywhere|worldwide/i.test(job.location) && !inRegion(job, "hcm") && !inRegion(job, "hn");
}

export function inView(job: Pick<Job, "workMode" | "location">, view: View): boolean {
  const remote = isRemote(job);
  if (view === "remote") return remote;
  if (remote) return false;
  if (view === "hn") return inRegion(job, "hn");
  // Home: HCMC plus every non-remote job that is not Hanoi-only.
  return inRegion(job, "hcm") || !inRegion(job, "hn");
}

/** The job as shown on a page: Hanoi uses the Hanoi score. */
export function forView(job: Job, view: View): Job {
  return view === "hn" && job.matchHn ? { ...job, match: job.matchHn } : job;
}
