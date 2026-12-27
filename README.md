# Job Hunter

A local web app for a Frontend Engineer job search. It does four things:

1. **Collects job postings** from ITviec, Himalayas, Remotive, Remote OK, Jobicy, and company career sites. The career-site postings come from the public Greenhouse, Lever, Ashby and SmartRecruiters APIs.
2. **Scores each posting from 0 to 100** against the CV.
3. **Tracks application status**. Applications are rebuilt from Gmail confirmation, rejection and test-invite e-mails.
4. **Generates prompts** for Claude Code that tailor the CV and draft the application e-mail for one job.

All data stays on this machine in `data/db.json`, which git ignores. The app sends no personal information to job sites.

## Running the app

```bash
npm install
npm run build && npx next start -p 3123   # or: npm run dev
# open http://localhost:3123
```

| Command | Purpose |
|---|---|
| `npm run refresh` | Fetch new postings from every source. Takes 1–3 minutes because ITviec is read slowly on purpose. Run `npm run refresh -- itviec company` to fetch only some sources. |
| `npm run import:gmail -- data/seed/gmail-YYYY-MM-DD.json` | Merge applications rebuilt from Gmail into the database. |
| `npm run rescore` | Re-score everything after changing `profile.ts` or `scoring.ts`. It also merges listings that duplicate an application already in the database, and removes untouched postings that exclude candidates in Vietnam. |
| `npm run import:collected -- data/seed/hn` | Import postings Claude collected in a browser: one JSON file per board, with `{ board, title, company, url, location, salary?, postedAt?, tags?, description }`. |
| `npm run import:codex -- "<path>/viec-lam-phu-hop-YYYY-MM-DD.html"` | Merge the Codex job report (its embedded `const data=[...]`, parsed without running the page). New postings get the source "DS Codex", existing ones are merged, and the report's analysis (priority, fit, gaps, availability, Gmail evidence) goes into notes. Status only moves forward; expired postings that were never touched become "Bỏ qua". |
| `npm run export:public` | Write `public-data/jobs.json`, the public snapshot used by the GitHub Pages site (see below). |
| `npm run build:pages` | Static build of the Pages site into `out/`, for a local check. |
| `npm run deploy:pages` | Build the Pages site and force-push `out/` to the `gh-pages` branch, which GitHub Pages serves. |

In the app, the **"↻ Tìm việc mới"** button runs the same fetch as `npm run refresh`.

## How it works

```
sources/*  ──RawJob[]──▶  refresh.ts ──score≥35 & open to VN──▶ store.mergeRaw ──▶ data/db.json ◀── API routes ◀── UI
Gmail (Claude) ──ApplicationRecord[] (data/seed/*.json)──▶ applications.importApplications ──┘
```

| File | Responsibility |
|---|---|
| `src/lib/types.ts` | `Job`, `RawJob`, `JobStatus` (`new → saved → applied → assessment → interview → offer / rejected / skipped`) |
| `src/lib/profile.ts` | **The CV, in a form the scorer can use.** It holds the skills with their weights, the stacks the CV lacks (`GAPS`), the location rules and the start date of experience. Edit this file when the CV changes, then run `npm run rescore`. |
| `src/lib/scoring.ts` | Computes the score. See "Scoring" below. |
| `src/lib/store.ts` | Reads and writes the JSON database atomically, with writes serialised. `mergeRaw` removes duplicates by matching the source ID first, then company plus title, then a fuzzy match against Gmail applications. It never overwrites the user's own fields: status, notes, star, deadline. |
| `src/lib/applications.ts` | Merges Gmail application records. Status only moves forward through the pipeline. |
| `src/lib/sources/*.ts` | One adapter per source. Each fetcher returns a list of `RawJob`. |
| `src/app/api/*` | `GET/POST /api/jobs` (list jobs, add one by hand), `PATCH/DELETE /api/jobs/:id`, `POST /api/jobs/:id/jd` (re-download the job description from ITviec), `POST /api/refresh` |
| `src/components/*` | The UI: `Dashboard` (urgent items, stats, filters), `JobRow`, `JobDrawer` (details, score breakdown, notes, e-mails, prompt), `Pipeline` (Kanban board of applications) |

### Scoring (`scoring.ts`)

The score adds up four parts and then subtracts penalties:

| Part | Max points | How it is computed |
|---|---|---|
| Title | 30 | Frontend, React or Next.js titles get 30. 3D/WebGL titles get 26. Fullstack titles get 22. Generic software-engineer titles get 15. Mobile titles get 10. QA, backend, data, sales and similar get 0. |
| Skills | 40 | Sum of the weights of CV skills that appear in the title, tags or description, capped at 40. |
| Seniority | 20 | Compares the smallest "N years" requirement in the posting with the candidate's experience, counted from 03/2023. Principal, Staff, Head and Lead titles are capped. Intern and Fresher titles score low. |
| Location | 10 | Home city or remote-from-VN gets 10. On-site or hybrid in another Vietnamese city gets 0 and a further −20, because it means relocating. A posting that excludes VN candidates is capped at 20 overall. |
| Penalties | — | Main stack missing from the CV: −8 to −18 if in the title, −3 each if only in the body, at most −12. Japanese or Korean required: −5. Freelance or part-time: −4. |

The score is a filtering aid. It does not predict a hiring outcome.

### Three pages: TP.HCM, Remote, Hà Nội (`src/lib/views.ts`)

| Page | Shows | Score |
|---|---|---|
| `/` TP.HCM | On-site and hybrid jobs, plus every non-remote job without a Hanoi-only location (empty location, other cities), so applications known only from Gmail are never hidden. | `match` (HCMC is home) |
| `/remote` | Remote jobs: `workMode` is remote, or the location only says Remote / Worldwide. | `match` |
| `/hn` Hà Nội | On-site and hybrid jobs whose location mentions Hanoi. | `matchHn` (Hanoi is home) |

A posting listed for both HCMC and Hanoi appears on both city pages. Every job is scored twice by `applyScores` in `scoring.ts`, and the cities are defined in `REGIONS` in `profile.ts`. A fetched posting is kept if the better of its two scores is ≥ 35. The "already applied to this company" warning always checks every application, whichever page you are on. After changing location rules, run `npm run rescore`.

### Sources and their terms

- **ITviec**: `robots.txt` allows crawling. The app reads about 22 listing pages for React, TypeScript, JavaScript, Frontend, Fullstack, Next.js, Node, HTML and CSS (HCMC, Hanoi and remote). It waits about 1 second between requests, and only downloads the job description for new postings.
- **Himalayas**: `search?country=VN` returns only postings open to candidates in Vietnam. The terms require keeping the link to the original posting.
- **Remotive, Remote OK, Jobicy**: public APIs. Their terms require crediting the source and linking to the original posting; the UI does both.
- **Company career sites** (`sources/companies.ts` → `COMPANY_BOARDS`): Axon, OPSWAT, Agoda, Binance, Airwallex, Sky Mavis, Beyondsoft, Thoughtworks, Gradion, Grab, Bosch and Endava. Only postings located in Vietnam are kept. To add a company, find its board slug (for example `boards.greenhouse.io/<slug>`) and add it to the list.
- **LinkedIn, TopCV, VietnamWorks, Saramin (TopDev became Saramin in 12/2026), CareerViet and JobsGo are not crawled by the app**, because they require a login, block bots, or rate-limit. Instead, Claude collects them on request in a browser, which is how the Hanoi list was built on 27/12:
  - LinkedIn: the public guest search, no login.
  - VietnamWorks: the search API its own page calls (Hanoi is `cityId` 24).
  - TopCV, Saramin, CareerViet, JobsGo: listing pages plus job pages, fetched slowly because TopCV returns HTTP 429 when requests come too fast.
  - The postings, including JD text, are written straight to `data/seed/<batch>/<board>.json`. `npm run import:collected -- data/seed/<batch>` then merges the same job across boards, scores it, drops anything under 35 and adds it with the source "Tổng hợp web".
  - Hanoi company career sites (Rikkeisoft, Base, VNPay, Cốc Cốc, Sotatek, Amela, MISA) were checked. They had no frontend openings, or they post the same roles on the boards above.
  - The UI also links to saved searches on these sites, and the **"+ Thêm việc"** button adds a job by hand.

## GitHub Pages (online copy)

`npm run deploy:pages` builds a static copy of the app and force-pushes it to the `gh-pages` branch. GitHub Pages serves that branch (Settings → Pages → Deploy from a branch → `gh-pages`), so no Actions workflow is needed. **A Pages site is public even when the repository is private**, so the online copy:

- **Starts from `public-data/jobs.json`**, written by `npm run export:public`. This file holds only public postings the user has not acted on, with their scores. It contains no applications, Gmail records, jobs added by hand, notes, history, deadlines or JD text.
- **Keeps edits in the browser's localStorage** (`src/lib/local-store.ts`): status, star, notes, next step, deadline, pasted JD (re-scored in the browser), jobs added by hand, and deletions. Edits stay on that browser and device only. **⤓ Sao lưu** downloads them as a file, and **⤒ Khôi phục** loads that file on another device. For jobs in the snapshot, only the fields the user changed are stored, so a newer snapshot still updates salary, tags and other listing data.
- **Has no server.** `PAGES_EXPORT=1` (set by `scripts/build-pages.ts`) switches `next.config.ts` to `output: "export"` and turns off Cache Components, which static export does not support. The script moves `src/app/api` aside during the build. The "Tìm việc mới" and "Tải lại JD từ ITviec" buttons are hidden.

The local app (`npm run start`) is still the full version: Gmail data, refresh and the JSON database. The edit logic is shared by both versions in `src/lib/job-ops.ts`.

To update the online list: `npm run refresh`, then `npm run export:public`, then `npm run deploy:pages`. Commit `public-data/jobs.json` too, so `main` matches the site.

The CV path used in the "Copy prompt" text comes from `NEXT_PUBLIC_CV_PATH` in `.env.local`. Git ignores that file, so the path is never committed.

## Gmail sync (done by Claude, the app has no access to Gmail)

1. Search Gmail. Exclude job alerts: `-from:jobalerts-noreply@linkedin.com -from:itviec+ijm+1@itviec.com -subject:"Cơ hội việc làm"`.
   - **Confirmations**: `subject:("ứng tuyển thành công" OR "đã được gửi" OR "đã nhận hồ sơ" OR application OR applying)`, plus applications you sent yourself (`in:sent subject:application`).
   - **Results**: `("unfortunately" OR "not moving forward" OR "another candidate" OR "regret" OR "chưa phù hợp" OR "ideal fit")`. Also look for `assessment`, `interview` and `phỏng vấn`.
   - Search with `newer_than:` set to the time of the last sync (`meta.lastGmailSync`).
2. Write `data/seed/gmail-YYYY-MM-DD.json`. It must contain an array of `ApplicationRecord` objects as defined in `applications.ts`: `company, title, appliedAt, via, status, emails[], nextAction?, deadline?, notes?`.
3. Run `npm run import:gmail -- <file>`. The import matches existing jobs by fuzzy company and title and only moves their status forward.
