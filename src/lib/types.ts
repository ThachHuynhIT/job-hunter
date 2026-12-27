export type JobStatus =
  | "new" // found, not reviewed
  | "saved" // shortlisted, want to apply
  | "applied" // application sent
  | "assessment" // take-home / online test
  | "interview"
  | "offer"
  | "rejected"
  | "skipped"; // not interested

export const STATUS_LABEL: Record<JobStatus, string> = {
  new: "Mới",
  saved: "Muốn nộp",
  applied: "Đã nộp",
  assessment: "Làm test",
  interview: "Phỏng vấn",
  offer: "Offer",
  rejected: "Bị từ chối",
  skipped: "Bỏ qua",
};

export const ACTIVE_PIPELINE: JobStatus[] = ["applied", "assessment", "interview", "offer"];

export type WorkMode = "remote" | "hybrid" | "onsite" | "unknown";

export type JobSource =
  | "itviec"
  | "himalayas"
  | "remotive"
  | "remoteok"
  | "jobicy"
  | "company" // official career-site APIs (Greenhouse / Lever / Ashby)
  | "external" // imported from another job list (e.g. the Codex HTML report)
  | "collected" // collected by Claude in a browser from LinkedIn / TopDev / VietnamWorks / TopCV / career sites
  | "gmail" // reconstructed from application e-mails
  | "manual";

export const SOURCE_LABEL: Record<JobSource, string> = {
  itviec: "ITviec",
  himalayas: "Himalayas",
  remotive: "Remotive",
  remoteok: "Remote OK",
  jobicy: "Jobicy",
  company: "Trang công ty",
  external: "DS Codex",
  collected: "Tổng hợp web",
  gmail: "Gmail",
  manual: "Thêm tay",
};

export interface MatchResult {
  score: number; // 0..100
  breakdown: { title: number; skills: number; seniority: number; location: number; penalty: number };
  matched: string[]; // CV skills found in the JD
  gaps: string[]; // stacks the JD wants that are not on the CV
  flags: string[]; // human-readable warnings (Vietnamese)
}

export interface StatusEvent {
  status: JobStatus;
  date: string; // ISO
  note?: string;
}

export interface EmailRef {
  date: string; // ISO
  from: string;
  subject: string;
  kind: "applied" | "rejected" | "assessment" | "interview" | "other";
}

export interface Job {
  id: string;
  source: JobSource;
  title: string;
  company: string;
  url?: string;
  location: string;
  workMode: WorkMode;
  salary?: string;
  postedAt?: string; // ISO
  tags: string[];
  description: string; // plain text, trimmed
  fetchedAt: string; // ISO
  status: JobStatus;
  history: StatusEvent[];
  appliedAt?: string;
  appliedVia?: string; // ITviec, TopCV, email, company site…
  notes: string;
  starred: boolean;
  nextAction?: string;
  deadline?: string; // ISO
  emails: EmailRef[];
  match: MatchResult; // scored for TP.HCM (home city)
  matchHn?: MatchResult; // same job scored for Hanoi (/hn)
  /** false when the posting excludes candidates based in Vietnam */
  vnEligible?: boolean;
  /** set on list payloads where `description` was stripped to keep the page light */
  descriptionLength?: number;
}

export interface Db {
  jobs: Job[];
  meta: {
    lastRefresh?: string;
    lastGmailSync?: string;
    lastRefreshReport?: RefreshReport;
  };
}

export interface SourceReport {
  source: JobSource;
  fetched: number;
  kept: number;
  error?: string;
}

export interface RefreshReport {
  at: string;
  added: number;
  updated: number;
  sources: SourceReport[];
}

/** Minimal shape every source adapter returns before scoring/merging. */
export interface RawJob {
  source: JobSource;
  sourceId: string;
  title: string;
  company: string;
  url?: string;
  location: string;
  workMode: WorkMode;
  salary?: string;
  postedAt?: string;
  tags: string[];
  description: string;
  /** false when the posting explicitly excludes candidates based in Vietnam */
  vnEligible?: boolean;
}
