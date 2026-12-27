// Usage: npm run import:gmail -- data/seed/gmail-YYYY-MM-DD.json
// Merges application records reconstructed from Gmail into data/db.json.
import { readFileSync } from "node:fs";
import { importApplications, type ApplicationRecord } from "../src/lib/applications.ts";
import { updateDb } from "../src/lib/store.ts";

const file = process.argv[2];
if (!file) {
  console.error("Thiếu đường dẫn file JSON");
  process.exit(1);
}
const records = JSON.parse(readFileSync(file, "utf8")) as ApplicationRecord[];
const res = await updateDb((db) => {
  const r = importApplications(db, records);
  db.meta.lastGmailSync = new Date().toISOString();
  return r;
});
console.log(`Gmail import: ${records.length} bản ghi → thêm ${res.added}, gộp vào việc có sẵn ${res.updated}`);
