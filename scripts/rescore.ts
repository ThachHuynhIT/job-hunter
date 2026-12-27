// Maintenance: re-score every job with the current rules, fold listings that
// duplicate an application known from Gmail into that application, and drop
// untouched postings that are not open to candidates in Vietnam.
// Usage: npm run rescore
import { applyScores } from "../src/lib/scoring.ts";
import { updateDb } from "../src/lib/store.ts";
import { sameCompany, titleSimilar } from "../src/lib/text.ts";

const res = await updateDb((db) => {
  // 1) fold duplicates into Gmail application records
  let folded = 0;
  const drop = new Set<string>();
  for (const app of db.jobs.filter((j) => j.source === "gmail")) {
    const dup = db.jobs.find(
      (j) => j.source !== "gmail" && !drop.has(j.id) && (j.status === "new" || j.status === "saved") && sameCompany(j.company, app.company) && titleSimilar(j.title, app.title),
    );
    if (!dup) continue;
    app.url ??= dup.url;
    if (dup.description.length > app.description.length) app.description = dup.description;
    app.tags = Array.from(new Set([...app.tags, ...dup.tags]));
    app.location ||= dup.location;
    if (app.workMode === "unknown") app.workMode = dup.workMode;
    app.salary ??= dup.salary;
    app.postedAt ??= dup.postedAt;
    app.vnEligible ??= dup.vnEligible;
    drop.add(dup.id);
    folded++;
  }
  db.jobs = db.jobs.filter((j) => !drop.has(j.id));

  // 2) re-score
  for (const j of db.jobs) {
    if (j.vnEligible === undefined) {
      if (j.match.flags.includes("Không nhận ứng viên ở Việt Nam")) j.vnEligible = false;
      else if (j.source === "itviec" || j.source === "himalayas" || j.source === "company") j.vnEligible = true;
    }
    applyScores(j);
  }

  // 3) drop untouched postings closed to Vietnam
  const before = db.jobs.length;
  db.jobs = db.jobs.filter((j) => !(j.status === "new" && j.vnEligible === false));
  return { total: db.jobs.length, folded, removed: before - db.jobs.length };
});
console.log(`Rescored ${res.total} jobs · gộp ${res.folded} tin trùng với đơn đã nộp · xoá ${res.removed} tin không nhận ứng viên VN`);
