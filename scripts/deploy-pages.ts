// Publish the static site to GitHub Pages: build out/ and force-push it to the `gh-pages` branch.
// Usage: npm run deploy:pages   (run `npm run export:public` first to refresh the job list)
// Pages serves the branch as-is, so no GitHub Actions workflow (or `workflow` token scope) is needed.
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import path from "node:path";

function run(cmd: string, args: string[], opts: { cwd?: string; env?: NodeJS.ProcessEnv } = {}): string {
  const r = spawnSync(cmd, args, { cwd: opts.cwd, env: opts.env ?? process.env, shell: true, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });
  if (r.status !== 0) throw new Error(`${cmd} ${args.join(" ")} failed`);
  return r.stdout.trim();
}

const remote = run("git", ["remote", "get-url", "origin"]);
const repo = path.basename(remote).replace(/\.git$/, "");

// Project sites live under /<repo>/
const build = spawnSync("npm", ["run", "build:pages"], { stdio: "inherit", shell: true, env: { ...process.env, PAGES_BASE_PATH: `/${repo}` } });
if (build.status !== 0) process.exit(build.status ?? 1);

const out = path.resolve("out");
writeFileSync(path.join(out, ".nojekyll"), ""); // Jekyll would drop the _next/ folder
run("git", ["init", "-q", "-b", "gh-pages"], { cwd: out });
run("git", ["add", "-A"], { cwd: out });
run("git", ["-c", "user.name=job-hunter-deploy", "-c", "user.email=deploy@localhost", "commit", "-q", "-m", `"Deploy ${new Date().toISOString()}"`], { cwd: out });
run("git", ["push", "-q", "-f", remote, "gh-pages"], { cwd: out });
console.log(`Đã đẩy out/ lên nhánh gh-pages của ${remote}`);
