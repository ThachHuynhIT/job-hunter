import Link from "next/link";

export const metadata = { title: "Tài nguyên tìm việc · Job Hunter" };

// Researched 2026-12-25 (web only, nothing installed). Star counts are from GitHub
// page snapshots; "chưa kiểm chứng" = not verified by opening the repo.
const GROUPS: { title: string; intro: string; items: { name: string; url: string; what: string; verdict: string; risk?: string }[] }[] = [
  {
    title: "1 · Viết văn tự nhiên (bỏ giọng AI)",
    intro: "Dùng cho email ứng tuyển, cover letter, tin nhắn cho HR. Luôn đọc lại: công cụ có thể tự thêm chi tiết không có thật.",
    items: [
      {
        name: "blader/humanizer",
        url: "https://github.com/blader/humanizer",
        what: "Skill Claude Code xoá 26 dấu hiệu văn AI, dựa trên trang “Signs of AI writing” của Wikipedia. ~84k★, MIT.",
        verdict: "Nên dùng nhất. Cài: /plugin marketplace add blader/humanizer",
        risk: "Dặn nó chỉ dùng dữ kiện bạn đưa — README cảnh báo có thể thêm thông tin.",
      },
      {
        name: "Aparnabuilds/humanizer",
        url: "https://github.com/Aparnabuilds/humanizer",
        what: "63 mẫu + kiểm tra tính trung thực của nội dung (hợp với CV).",
        verdict: "Phương án thay thế tốt (chưa kiểm chứng số sao).",
      },
    ],
  },
  {
    title: "2 · Sửa CV theo JD, cover letter, phỏng vấn (Claude skills)",
    intro: "Đọc SKILL.md trước khi cài. Tránh các phần tự nộp đơn / tự điều khiển trình duyệt.",
    items: [
      {
        name: "Faizee-Asad/job-seeker-claude-skills",
        url: "https://github.com/Faizee-Asad/job-seeker-claude-skills",
        what: "Tối ưu CV, kiểm tra từ khoá ATS, cover letter, luyện phỏng vấn, nhắn recruiter, tracker.",
        verdict: "Hữu ích — SKILL.md thuần, dễ đọc.",
      },
      {
        name: "paramchoudhary/resumeskills",
        url: "https://github.com/paramchoudhary/resumeskills",
        what: "resume-tailor, cover-letter-generator, quản lý nhiều phiên bản CV, ATS, phỏng vấn.",
        verdict: "Hữu ích.",
      },
      {
        name: "amanattar/resume-tailoring-skill",
        url: "https://github.com/amanattar/resume-tailoring-skill",
        what: "Sửa CV từ thư viện CV markdown, nghiên cứu công ty, chấm độ phù hợp, nhấn mạnh trung thực.",
        verdict: "Hữu ích.",
      },
      {
        name: "proficientlyjobs/proficiently-claude-skills",
        url: "https://github.com/proficientlyjobs/proficiently-claude-skills",
        what: "Bộ lệnh tìm việc, sửa CV, cover letter, tự nộp đơn, bot Telegram. ~500★.",
        verdict: "Chỉ dùng phần tailor-resume / cover-letter.",
        risk: "Lệnh apply tự điền form Greenhouse/Lever/Workday; lưu CV dạng file thường.",
      },
    ],
  },
  {
    title: "3 · Công cụ chạy trên máy",
    intro: "",
    items: [
      {
        name: "srbhr/Resume-Matcher",
        url: "https://github.com/srbhr/Resume-Matcher",
        what: "Chấm từ khoá CV so với JD (0–100), kiểm tra ATS đọc được không, gợi ý sửa. ~30k★, Apache-2.0.",
        verdict: "Nên dùng — chạy với Ollama để CV không rời máy.",
      },
      {
        name: "speedyapply/JobSpy",
        url: "https://github.com/speedyapply/JobSpy",
        what: "Scraper Python cho LinkedIn, Indeed, Glassdoor…",
        verdict: "Không khuyến nghị cho LinkedIn.",
        risk: "Hay bị chặn, có thể vi phạm điều khoản LinkedIn; không có trang VN.",
      },
    ],
  },
  {
    title: "4 · Nguồn việc trong web này",
    intro: "Các API công khai, không cần đăng nhập. Điều khoản yêu cầu ghi nguồn + link về tin gốc (web này luôn giữ link gốc).",
    items: [
      { name: "ITviec", url: "https://itviec.com", what: "Trang công khai; robots.txt cho phép bot. Quét chậm vài trang React/TS/Frontend/Fullstack HCM + remote.", verdict: "Đang dùng." },
      { name: "Himalayas", url: "https://himalayas.app/api", what: "API search có lọc country=VN → chỉ việc remote nhận ứng viên ở Việt Nam.", verdict: "Đang dùng — nguồn remote tốt nhất." },
      { name: "Remotive", url: "https://github.com/remotive-com/remote-jobs-api", what: "API việc remote (trễ ~24h).", verdict: "Đang dùng." },
      { name: "Remote OK", url: "https://remoteok.com/api", what: "100 việc remote mới nhất theo tag.", verdict: "Đang dùng." },
      { name: "Jobicy", url: "https://jobicy.com", what: "API việc remote, lọc theo tag.", verdict: "Đang dùng." },
      {
        name: "LinkedIn · TopCV · Saramin (TopDev cũ) · VietnamWorks",
        url: "https://www.linkedin.com/jobs/",
        what: "Không quét tự động (cần đăng nhập / chặn bot / không có API công khai).",
        verdict: "Dùng job alert qua email + nút “+ Thêm việc”.",
        risk: "Không dùng tool đăng nhập LinkedIn hộ — dễ bị khoá tài khoản.",
      },
    ],
  },
];

export default function Resources() {
  return (
    <div className="mx-auto max-w-4xl px-4 pb-24 sm:px-6">
      <header className="border-b border-line py-6">
        <Link href="/" className="text-sm text-muted hover:text-ink">
          ← Quay lại danh sách việc
        </Link>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">
          Tài nguyên tìm việc<span className="text-signal">.</span>
        </h1>
        <p className="mt-1 text-sm text-muted">Tổng hợp ngày 25/12/2026 từ tìm kiếm web — chưa cài đặt hay chạy thử repo nào. Đọc code/SKILL.md trước khi cài.</p>
      </header>

      <section className="mt-6 rounded-xl border border-ink bg-ink p-5 text-paper">
        <h2 className="font-semibold">Quy trình đề xuất cho mỗi việc</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-[#e6e1d6]">
          <li>Lọc việc điểm ≥ 70, ưu tiên chưa nộp công ty đó.</li>
          <li>Mở việc → “Copy prompt sửa CV & thư” → dán vào Claude Code (skill viet-thu-ung-tuyen đã có sẵn).</li>
          <li>Chạy email qua humanizer, tự đọc lại, kiểm tra không có số liệu bịa.</li>
          <li>Tự bấm nộp trên trang gốc → đổi trạng thái “Đã nộp”.</li>
          <li>Định kỳ nhờ Claude “sync Gmail” để cập nhật test / phỏng vấn / từ chối.</li>
        </ol>
      </section>

      {GROUPS.map((g) => (
        <section key={g.title} className="mt-8">
          <h2 className="text-lg font-semibold">{g.title}</h2>
          {g.intro && <p className="mt-1 text-sm text-muted">{g.intro}</p>}
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {g.items.map((it) => (
              <a key={it.name} href={it.url} target="_blank" rel="noreferrer" className="rounded-xl border border-line bg-card p-4 transition hover:border-ink">
                <p className="font-mono text-sm font-semibold">{it.name} ↗</p>
                <p className="mt-1 text-sm">{it.what}</p>
                <p className="mt-2 text-sm font-medium text-good">{it.verdict}</p>
                {it.risk && <p className="mt-1 text-xs text-signal">⚠ {it.risk}</p>}
              </a>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
