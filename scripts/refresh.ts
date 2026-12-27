// Usage: npm run refresh [-- itviec himalayas ...]
import { refreshAll } from "../src/lib/refresh.ts";
import type { JobSource } from "../src/lib/types.ts";

const only = process.argv.slice(2) as JobSource[];
const report = await refreshAll(only.length ? only : undefined, (s) => console.log(s));
console.log(`\nThêm mới: ${report.added} · Cập nhật: ${report.updated}`);
for (const s of report.sources) console.log(`  ${s.source}: ${s.fetched} tin, giữ ${s.kept}${s.error ? ` (lỗi: ${s.error})` : ""}`);
