/**
 * Candidate profile used for match scoring. Derived from the current CV
 * (PDF kept outside the repo). Only skills/experience live here,
 * no contact details. Edit this file when the CV changes.
 */

export const PROFILE = {
  title: "Frontend Software Engineer",
  // Professional experience started 03/2023 (ARIS Vietnam).
  experienceStart: "2023-03-01",
  homeCity: "Ho Chi Minh City",
};

export function yearsOfExperience(now = new Date()): number {
  const start = new Date(PROFILE.experienceStart);
  return (now.getTime() - start.getTime()) / (365.25 * 24 * 3600 * 1000);
}

export interface SkillDef {
  name: string;
  pattern: RegExp;
  weight: number;
}

/** Skills on the CV, weighted by how strongly they are evidenced. */
export const SKILLS: SkillDef[] = [
  { name: "React", pattern: /\breact(?:\.?js)?\b(?!\s*native)/i, weight: 10 },
  { name: "TypeScript", pattern: /\btypescript\b/i, weight: 8 },
  { name: "Next.js", pattern: /\bnext\.?js\b|\bnextjs\b/i, weight: 6 },
  { name: "JavaScript", pattern: /\bjavascript\b|\bes6\b|\becmascript\b/i, weight: 4 },
  { name: "WebSocket / Real-time", pattern: /websocket|socket\.io|real[- ]?time/i, weight: 5 },
  { name: "Material UI", pattern: /material[- ]?ui|\bmui\b/i, weight: 4 },
  { name: "Tailwind CSS", pattern: /tailwind/i, weight: 3 },
  { name: "HTML/CSS", pattern: /\bhtml5?\b|\bcss3?\b|\bscss\b|\bsass\b/i, weight: 3 },
  { name: "Responsive UI", pattern: /responsive|mobile[- ]first|cross[- ]browser/i, weight: 2 },
  { name: "Hooks / Context API", pattern: /\bhooks?\b|context api|state management/i, weight: 2 },
  { name: "REST API", pattern: /\brest(?:ful)?\b|\bapi integration|\bapis?\b/i, weight: 2 },
  { name: "Testing (Cypress/Vitest)", pattern: /cypress|vitest|\bjest\b|testing library|unit test|e2e|end-to-end/i, weight: 3 },
  { name: "Node.js", pattern: /\bnode(?:\.?js)?\b/i, weight: 4 },
  { name: "PostgreSQL", pattern: /postgres/i, weight: 2 },
  { name: "Redis", pattern: /\bredis\b/i, weight: 2 },
  { name: "Prisma", pattern: /\bprisma\b/i, weight: 1 },
  { name: "Docker", pattern: /\bdocker\b/i, weight: 2 },
  { name: "Git / CI", pattern: /\bgit\b|github|gitlab|\bci\/?cd\b|\bci\b/i, weight: 1 },
  { name: "Agile / Scrum", pattern: /agile|scrum/i, weight: 1 },
  { name: "Three.js / WebGL", pattern: /three\.?js|webgl|react three fiber|\br3f\b|webgpu/i, weight: 4 },
  { name: "Dashboards / Data viz", pattern: /dashboard|data visuali[sz]|charts?\b|monitoring/i, weight: 2 },
  { name: "Reusable components / Design system", pattern: /design system|component librar|reusable component|ui kit|storybook/i, weight: 2 },
  { name: "AI coding tools", pattern: /\bai[- ](?:assisted|native|tools?|coding)|copilot|claude|cursor\b|llm/i, weight: 2 },
  { name: "English", pattern: /\benglish\b|tiếng anh/i, weight: 1 },
];

/** Max skill points counted toward the score (sum is capped). */
export const SKILL_CAP = 40;

export interface GapDef {
  name: string;
  pattern: RegExp;
  /** hard = core stack the CV does not have; soft = learnable add-on */
  kind: "hard" | "soft";
}

/** Stacks commonly required that are NOT on the CV. */
export const GAPS: GapDef[] = [
  { name: "Angular", pattern: /\bangular(?:js)?\b/i, kind: "hard" },
  { name: "Vue", pattern: /\bvue(?:\.?js)?\b|\bnuxt/i, kind: "hard" },
  { name: "Svelte", pattern: /\bsvelte/i, kind: "hard" },
  { name: "Ruby on Rails", pattern: /\bruby\b|\brails\b/i, kind: "hard" },
  { name: "Java / Spring", pattern: /\bjava\b(?!\s*script)|\bspring(?:\s*boot)?\b|\bkotlin\b/i, kind: "hard" },
  { name: "Go", pattern: /\bgolang\b|[,/(]\s*go\s*[,/)]|\bgo\s+(?:developer|engineer|backend)/i, kind: "hard" },
  { name: "PHP / Laravel", pattern: /\bphp\b|laravel|magento/i, kind: "hard" },
  { name: ".NET / C#", pattern: /\.net\b|\bc#|\basp\.net/i, kind: "hard" },
  { name: "Python", pattern: /\bpython\b|django|fastapi|flask/i, kind: "hard" },
  { name: "Flutter / Dart", pattern: /\bflutter\b|\bdart\b/i, kind: "hard" },
  { name: "iOS / Swift", pattern: /\bswift\b|\bios\b/i, kind: "hard" },
  { name: "React Native", pattern: /react[- ]native/i, kind: "soft" },
  { name: "Redux", pattern: /\bredux\b/i, kind: "soft" },
  { name: "React Query / Zustand", pattern: /react[- ]query|tanstack|zustand|\bswr\b|mobx|recoil|jotai/i, kind: "soft" },
  { name: "GraphQL", pattern: /graphql|apollo/i, kind: "soft" },
  { name: "AWS / Cloud", pattern: /\baws\b|\bgcp\b|\bazure\b|lambda/i, kind: "soft" },
  { name: "NestJS", pattern: /nestjs|nest\.js/i, kind: "soft" },
  { name: "Micro-frontend", pattern: /micro[- ]?frontend|module federation/i, kind: "soft" },
];

export type Region = "hcm" | "hn";

const HCM = /h[oồ]\s*ch[ií]\s*minh|\bhcm\b|hcmc|s[aà]i\s*g[oò]n|tp\.?\s*hcm/i;
const HN = /h[aà]\s*n[oộ]i|\bhanoi\b/i;
/** Any Vietnamese city we see in postings; a match outside the home city means relocating. */
const VN_CITIES = /h[oồ]\s*ch[ií]\s*minh|\bhcm\b|hcmc|s[aà]i\s*g[oò]n|h[aà]\s*n[oộ]i|\bhanoi\b|đ[aà]\s*n[aẵ]ng|da\s*nang|c[aầ]n\s*th[oơ]|h[aả]i\s*ph[oò]ng|b[iì]nh\s*d[uư][oơ]ng/i;

/**
 * Work locations. The main dashboard scores for HCM (home city); /hn scores the
 * same jobs as if the candidate worked in Hanoi. `home` = no relocation needed.
 */
export const REGIONS: Record<Region, { label: string; home: RegExp; otherVn: RegExp }> = {
  hcm: { label: "TP.HCM", home: HCM, otherVn: VN_CITIES },
  hn: { label: "Hà Nội", home: HN, otherVn: VN_CITIES },
};

/** Job is located in the region's city (multi-city postings count for each city). */
export function inRegion(job: { location: string }, region: Region): boolean {
  return REGIONS[region].home.test(job.location);
}
