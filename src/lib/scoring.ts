import { GAPS, REGIONS, SKILLS, SKILL_CAP, yearsOfExperience, type Region } from "./profile.ts";
import type { Job, MatchResult, RawJob } from "./types.ts";

/**
 * Heuristic fit score 0..100 between the CV and a job posting.
 *   title     0..30  role family (frontend > fullstack > generic SWE > other)
 *   skills    0..40  weighted CV skills mentioned in the posting (capped)
 *   seniority 0..20  required years / level vs. the candidate's experience
 *   location  0..10  home city of the region (HCM by default) / remote-from-Vietnam
 *   penalty   <= 0   stacks the CV does not cover, language requirements
 * It is a triage aid, not a prediction of hiring outcome.
 */
type Scorable = Pick<RawJob, "title" | "description" | "tags" | "location" | "workMode" | "vnEligible">;

export function scoreJob(job: Scorable, region: Region = "hcm"): MatchResult {
  const area = REGIONS[region];
  const title = job.title;
  const text = `${job.title}\n${job.tags.join(", ")}\n${job.description}`;
  const flags: string[] = [];

  // --- title (role family) ---
  let titleScore = 0;
  const t = title.toLowerCase();
  const isFrontend = /front[\s-]?end|\bfe\b|\breact(?:\.?js)?\b(?!\s*native)|next\.?js|\bui\s*(?:engineer|developer)|web\s*(?:developer|engineer|ui)|javascript|typescript|\bjs\b/.test(t);
  const isFullstack = /full[\s-]?stack/.test(t);
  const is3d = /\b3d\b|webgl|three\.?js/.test(t);
  const isMobile = /react[\s-]?native|mobile|\bios\b|android|flutter/.test(t);
  const isGenericSwe = /software\s*(?:engineer|developer)|\bdeveloper\b|\bengineer\b|lập trình|kỹ sư/.test(t);
  const isOffTrack =
    /\bqa\b|tester|test automation|sdet|devops|\bsre\b|data\s*(?:engineer|scientist|analyst)|machine learning|\bml\b|designer|sales|marketing|recruit|manager(?!.*engineer)|product owner|business analyst|\bba\b|backend|back-end|embedded|blockchain|solidity/.test(
      t,
    );

  if (is3d) titleScore = 26;
  else if (isFrontend && !isOffTrack) titleScore = 30;
  else if (isFullstack) titleScore = 22;
  else if (isMobile) titleScore = 10;
  else if (isOffTrack) titleScore = 0;
  else if (isGenericSwe) titleScore = 15;
  if (isFrontend && isFullstack) titleScore = 24;
  if (titleScore === 0) flags.push("Không đúng chuyên môn Frontend");
  if (isMobile && !isFrontend) flags.push("Thiên về mobile");

  // --- skills ---
  const matched: string[] = [];
  let skillPoints = 0;
  for (const s of SKILLS) {
    if (s.pattern.test(text)) {
      matched.push(s.name);
      skillPoints += s.weight;
    }
  }
  const skillsScore = Math.min(SKILL_CAP, skillPoints);

  // --- gaps ---
  const gaps: string[] = [];
  let penalty = 0;
  let hardInTitle = 0;
  let hardInBody = 0;
  for (const g of GAPS) {
    const inTitle = g.pattern.test(title);
    const inText = inTitle || g.pattern.test(text);
    if (!inText) continue;
    gaps.push(g.name);
    if (g.kind === "hard") {
      if (inTitle) hardInTitle++;
      else hardInBody++;
    }
  }
  const titleHasReact = /react(?!\s*native)|front/i.test(title);
  if (hardInTitle > 0) {
    // "Fullstack (React, Ruby on Rails)" still partly fits; "Angular Developer" does not
    penalty -= titleHasReact ? 8 * hardInTitle : 18 * hardInTitle;
    flags.push("Tiêu đề yêu cầu stack khác React/TS");
  }
  penalty -= Math.min(12, hardInBody * 3);

  // --- seniority ---
  const yrs = yearsOfExperience();
  let seniority = 18;
  const reqYears = requiredYears(text);
  if (reqYears !== null) {
    const diff = reqYears - yrs;
    if (diff <= 0.5) seniority = 20;
    else if (diff <= 1.5) seniority = 14;
    else if (diff <= 2.5) seniority = 7;
    else seniority = 0;
    if (diff > 1.5) flags.push(`Yêu cầu ${reqYears}+ năm kinh nghiệm`);
  }
  if (/\b(principal|staff|head of|architect|director|vp\b|cto)\b/i.test(title)) {
    seniority = Math.min(seniority, 4);
    flags.push("Level cao (Principal/Staff/Head)");
  } else if (/\b(lead|leader|trưởng nhóm)\b/i.test(title)) {
    seniority = Math.min(seniority, 10);
    flags.push("Vị trí Lead");
  } else if (/\b(intern|internship|fresher)\b|thực tập/i.test(title)) {
    // (no \b around Vietnamese: JS \b only knows ASCII, so "_Thực tập" would not match)
    seniority = 5;
    flags.push("Level thấp hơn kinh nghiệm (Intern/Fresher)");
  } else if (/\bjunior\b/i.test(title) && !/middle|mid|senior/i.test(title)) {
    seniority = Math.min(seniority, 12);
  }

  // --- location ---
  let location = 0;
  const loc = `${job.location} ${job.workMode}`;
  if (job.vnEligible === false) {
    location = 0;
    flags.push("Không nhận ứng viên ở Việt Nam");
  } else if (area.home.test(loc) || area.home.test(job.description.slice(0, 600))) {
    location = 10;
  } else if (job.workMode === "remote") {
    location = job.vnEligible ? 10 : 7;
    if (!job.vnEligible) flags.push("Remote, chưa rõ có nhận ứng viên VN không");
  } else if (area.otherVn.test(loc)) {
    // On-site / hybrid in another city means relocating — push it well down the list.
    location = 0;
    penalty -= 20;
    flags.push(`Làm tại tỉnh/thành khác (không ở ${area.label})`);
  } else {
    location = 5;
  }

  // --- language ---
  if (/japanese|tiếng nhật|\bjlpt\b|\bn[1-3]\b(?=.*(japanese|nhật))/i.test(text)) {
    penalty -= 5;
    flags.push("Cần tiếng Nhật");
  }
  if (/\bkorean\b|tiếng hàn|\btopik\b/i.test(text)) {
    penalty -= 5;
    flags.push("Cần tiếng Hàn");
  }

  // --- contract type ---
  if (/freelance|contract(?:or)?|part[- ]time|\/hr|hourly|bán thời gian/i.test(`${title} ${job.tags.join(" ")}`)) {
    penalty -= 4;
    flags.push("Freelance / hợp đồng / part-time");
  }

  const raw = titleScore + skillsScore + seniority + location + penalty;
  let score = Math.max(0, Math.min(100, Math.round(raw)));
  // A posting the candidate cannot legally take is never a good match.
  if (job.vnEligible === false) score = Math.min(score, 20);
  return {
    score,
    breakdown: { title: titleScore, skills: skillsScore, seniority, location, penalty },
    matched,
    gaps,
    flags,
  };
}

/** Score a stored job for every region (HCM → `match`, Hanoi → `matchHn`). */
export function applyScores(job: Job): void {
  job.match = scoreJob(job, "hcm");
  job.matchHn = scoreJob(job, "hn");
}

/** Best score across regions: used to decide whether a fetched posting is worth keeping. */
export function bestScore(job: Scorable): number {
  return Math.max(scoreJob(job, "hcm").score, scoreJob(job, "hn").score);
}

/** Smallest plausible "N years" requirement found in the text, or null. */
export function requiredYears(text: string): number | null {
  const re = /(\d{1,2})(?:\s*(?:-|–|to|~)\s*\d{1,2})?\s*\+?\s*(?:years?|yrs?|năm)/gi;
  let best: number | null = null;
  for (const m of text.matchAll(re)) {
    const n = Number(m[1]);
    if (n >= 1 && n <= 15) best = best === null ? n : Math.min(best, n);
  }
  return best;
}

export function scoreTier(score: number): "high" | "mid" | "low" {
  if (score >= 70) return "high";
  if (score >= 50) return "mid";
  return "low";
}
