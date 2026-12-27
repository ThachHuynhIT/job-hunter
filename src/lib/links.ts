import type { Job } from "./types.ts";

/** Search the same role on other boards (opens in the user's own browser session). */
export function searchLinks(job: Pick<Job, "title" | "company">) {
  const q = `${job.title} ${job.company}`;
  const e = encodeURIComponent;
  const role = job.title.replace(/\(.*?\)|\[.*?\]/g, "").trim();
  return [
    { label: "LinkedIn", href: `https://www.linkedin.com/jobs/search/?keywords=${e(q)}&location=Vietnam` },
    { label: "Google", href: `https://www.google.com/search?q=${e(`"${job.company}" ${role} tuyển dụng`)}` },
    { label: "ITviec", href: `https://itviec.com/it-jobs?query=${e(job.company)}` },
    { label: "TopCV", href: `https://www.topcv.vn/tim-viec-lam-${e(role.toLowerCase().replace(/\s+/g, "-"))}` },
    { label: "VietnamWorks", href: `https://www.vietnamworks.com/viec-lam?q=${e(role)}` },
    { label: "Trang công ty", href: `https://www.google.com/search?q=${e(`${job.company} careers`)}` },
  ];
}

/** Saved searches for boards the app does not crawl itself (LinkedIn, TopCV, Saramin — formerly TopDev, VietnamWorks). */
export const BOARD_SEARCHES = [
  { label: "LinkedIn · React HCM (24h)", href: "https://www.linkedin.com/jobs/search/?keywords=React%20Frontend&location=Ho%20Chi%20Minh%20City&f_TPR=r86400" },
  { label: "Saramin (TopDev cũ) · React", href: "https://saramin.vn/tim-kiem?keyword=react" },
  { label: "TopCV · ReactJS", href: "https://www.topcv.vn/tim-viec-lam-reactjs" },
  { label: "VietnamWorks · Frontend", href: "https://www.vietnamworks.com/viec-lam?q=frontend%20react" },
  { label: "CareerViet · ReactJS", href: "https://careerviet.vn/viec-lam/reactjs-k-vi.html" },
  { label: "ITviec · React HCM", href: "https://itviec.com/it-jobs/reactjs/ho-chi-minh-hcm" },
];

/** Same boards, Hanoi searches (for /hn). */
export const BOARD_SEARCHES_HN = [
  { label: "LinkedIn · React Hà Nội (24h)", href: "https://www.linkedin.com/jobs/search/?keywords=React%20Frontend&location=Hanoi&f_TPR=r86400" },
  { label: "LinkedIn · Frontend Hà Nội", href: "https://www.linkedin.com/jobs/search/?keywords=Frontend%20Engineer&location=Hanoi" },
  { label: "ITviec · React Hà Nội", href: "https://itviec.com/it-jobs/reactjs/ha-noi" },
  { label: "ITviec · Frontend Hà Nội", href: "https://itviec.com/it-jobs/frontend-developer/ha-noi" },
  { label: "TopCV · Frontend Hà Nội", href: "https://www.topcv.vn/tim-viec-lam-frontend-developer-tai-ha-noi-kl1" },
  { label: "VietnamWorks · Frontend Hà Nội", href: "https://www.vietnamworks.com/viec-lam?q=frontend&l=24" },
  { label: "Saramin (TopDev cũ) · React", href: "https://saramin.vn/tim-kiem?keyword=react" },
];

/** Remote boards (for /remote). The app already reads Himalayas, Remotive, Remote OK and Jobicy. */
export const BOARD_SEARCHES_REMOTE = [
  { label: "LinkedIn · Frontend Remote VN", href: "https://www.linkedin.com/jobs/search/?keywords=Frontend%20Engineer&location=Vietnam&f_WT=2" },
  { label: "LinkedIn · React Remote (24h)", href: "https://www.linkedin.com/jobs/search/?keywords=React&location=Vietnam&f_WT=2&f_TPR=r86400" },
  { label: "ITviec · React Remote", href: "https://itviec.com/it-jobs/reactjs?work_type=remote" },
  { label: "We Work Remotely · Frontend", href: "https://weworkremotely.com/remote-jobs/search?term=frontend" },
];

export const BOARD_SEARCHES_BY_VIEW = { hcm: BOARD_SEARCHES, remote: BOARD_SEARCHES_REMOTE, hn: BOARD_SEARCHES_HN } as const;

/** Prompt to paste into Claude Code to tailor CV + write an application e-mail for this job. */
export function tailorPrompt(job: Job): string {
  return [
    // The CV path is personal: it comes from NEXT_PUBLIC_CV_PATH in .env.local (git-ignored).
    `Dùng skill viet-thu-ung-tuyen. CV hiện tại: ${process.env.NEXT_PUBLIC_CV_PATH ?? "(đường dẫn file CV của bạn)"}`,
    `Hãy (1) liệt kê thay đổi nên làm trên CV cho đúng JD này (chỉ dựa trên kinh nghiệm thật, không bịa số liệu),`,
    `(2) viết email ứng tuyển ngắn, tự nhiên, không giọng AI (tiếng Anh nếu JD tiếng Anh).`,
    ``,
    `Vị trí: ${job.title}`,
    `Công ty: ${job.company}`,
    job.url ? `Link: ${job.url}` : "",
    `Điểm phù hợp tool chấm: ${job.match.score}/100 — khớp: ${job.match.matched.join(", ") || "—"}; thiếu: ${job.match.gaps.join(", ") || "—"}`,
    ``,
    `JD:`,
    job.description || "(chưa có JD — hãy mở link và đọc)",
  ]
    .filter((l) => l !== null)
    .join("\n");
}
