// Generic UA: never send personal details to third-party job sites.
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36";

export async function getText(url: string, timeoutMs = 25000): Promise<string> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "*/*" }, signal: ctrl.signal, cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

export async function getJson<T>(url: string, timeoutMs = 25000): Promise<T> {
  return JSON.parse(await getText(url, timeoutMs)) as T;
}

/** Title keywords that make a posting worth scoring at all. */
export const RELEVANT_TITLE =
  /front[\s-]?end|\bfe\b|react(?!\s*native)|next\.?js|full[\s-]?stack|javascript|typescript|\bjs\b|\bui\b|web\s*(?:developer|engineer)|software\s*(?:engineer|developer)|product engineer|3d web|webgl|lập trình viên|kỹ sư phần mềm/i;

/** Remote postings: is someone living in Vietnam allowed to apply? */
export function vnEligibleFromText(loc: string): boolean | undefined {
  const l = loc.toLowerCase();
  if (!l.trim()) return undefined;
  if (/worldwide|anywhere|global|apac|asia|vietnam|viet nam|southeast asia|\bsea\b|utc\s*\+\s*[5-9]|gmt\s*\+\s*[5-9]/.test(l)) return true;
  if (/^(usa?|united states|us only|canada|uk|united kingdom|europe|eu|emea|latam|germany|brazil|mexico|india)\b/.test(l.trim())) return false;
  if (/(usa?|united states|europe|emea|latam|north america|canada|uk)\s*(only)?$/.test(l.trim())) return false;
  return undefined;
}
