// Static build for GitHub Pages → out/. Usage: npm run build:pages
// (CI sets PAGES_BASE_PATH=/<repo>; locally it defaults to "" so out/ can be served from the root.)
//
// Static export cannot include route handlers that need a server, so src/app/api is moved aside
// for the build and always moved back. The static site saves edits in localStorage instead.
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, readdirSync, renameSync, statSync } from "node:fs";
import path from "node:path";

const API = "src/app/api";
const STASH = ".pages-build-api";

if (existsSync(STASH)) throw new Error(`${STASH} còn sót từ lần build trước: chuyển nó về ${API} rồi chạy lại`);
if (!existsSync("public-data/jobs.json")) throw new Error("Thiếu public-data/jobs.json: chạy npm run export:public trước");

renameSync(API, STASH);
let status = 1;
try {
  const r = spawnSync("npx", ["next", "build"], { stdio: "inherit", shell: true, env: { ...process.env, PAGES_EXPORT: "1" } });
  status = r.status ?? 1;
} finally {
  renameSync(STASH, API);
  // The export build regenerated route types without the API routes: restore them for tsc / dev.
  spawnSync("npx", ["next", "typegen"], { stdio: "ignore", shell: true });
}
if (status === 0) console.log(`Prefetch files flattened: ${flattenSegmentFiles("out")}`);
process.exit(status);

/**
 * The client prefetches `/hn/__next.hn.__PAGE__.txt`, but the export writes `/hn/__next.hn/__PAGE__.txt`.
 * Static hosts (GitHub Pages) can't rewrite, so copy each nested segment file to the dotted name.
 */
function flattenSegmentFiles(dir: string): number {
  let n = 0;
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (!statSync(full).isDirectory()) continue;
    if (name.startsWith("__next.")) {
      const walk = (d: string, prefix: string) => {
        for (const f of readdirSync(d)) {
          const p = path.join(d, f);
          if (statSync(p).isDirectory()) walk(p, `${prefix}.${f}`);
          else {
            copyFileSync(p, path.join(dir, `${prefix}.${f}`));
            n++;
          }
        }
      };
      walk(full, name);
    } else n += flattenSegmentFiles(full);
  }
  return n;
}
