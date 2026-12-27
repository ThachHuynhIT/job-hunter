// Gmail records whose title is unknown ("(không rõ vị trí…)") get the real title
// from a same-company posting imported later; the duplicate posting is removed.
// Only merges when exactly one such candidate exists for that company.
import { updateDb } from "../src/lib/store.ts";
import { sameCompany } from "../src/lib/text.ts";

const res = await updateDb((db) => {
  const merged: string[] = [];
  const drop = new Set<string>();
  for (const app of db.jobs.filter((j) => j.source === "gmail" && /^\(.*(không rõ|2 đơn)/i.test(j.title))) {
    // Only postings from an imported list that carries its own Gmail evidence (status already moved past "new").
    const cands = db.jobs.filter(
      (j) => j.id !== app.id && j.source === "external" && j.status !== "new" && j.status !== "skipped" && !drop.has(j.id) && sameCompany(j.company, app.company),
    );
    if (cands.length !== 1) continue;
    const c = cands[0];
    merged.push(`${app.company}: "${app.title}" → "${c.title}"`);
    app.title = c.title;
    app.url ??= c.url;
    app.location ||= c.location;
    if (app.workMode === "unknown") app.workMode = c.workMode;
    if (c.description.length > app.description.length) app.description = c.description;
    app.tags = Array.from(new Set([...app.tags, ...c.tags]));
    if (c.notes && !app.notes.includes(c.notes)) app.notes = app.notes ? `${app.notes}\n\n${c.notes}` : c.notes;
    app.match = c.match;
    app.matchHn = c.matchHn;
    drop.add(c.id);
  }
  db.jobs = db.jobs.filter((j) => !drop.has(j.id));
  return merged;
});
console.log(`Gộp ${res.length} đơn chưa rõ vị trí:`);
for (const m of res) console.log("  ", m);
