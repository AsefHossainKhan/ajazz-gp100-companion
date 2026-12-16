/**
 * Update check: asks GitHub for the newest release, at most once a day, and
 * only says so (a banner linking to the release page). Never downloads anything.
 */
import { RELEASES_URL, REPO, STORAGE_PREFIX } from "./meta";

export interface Release {
  version: string;
  url: string;
}

export interface UpdateCache {
  checkedAt: number;
  latest: Release | null;
  /** A version the user closed the banner for. */
  dismissed?: string;
}

export const CHECK_EVERY_MS = 24 * 60 * 60 * 1000;
const KEY = `${STORAGE_PREFIX}updates`;
const API = `https://api.github.com/repos/${REPO}/releases?per_page=20`;

interface Parsed {
  core: [number, number, number];
  pre: (string | number)[];
}

/** Parses "v1.2.3-alpha.1" (leading v and build metadata allowed); null if it isn't semver. */
export function parseVersion(v: string): Parsed | null {
  const m = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/.exec(v.trim());
  if (!m) return null;
  const pre = m[4] ? m[4].split(".").map((p) => (/^\d+$/.test(p) ? Number(p) : p)) : [];
  return { core: [Number(m[1]), Number(m[2]), Number(m[3])], pre };
}

/** Semver precedence: <0 if a is older than b, 0 if equal, >0 if newer. Unparseable sorts lowest. */
export function compareVersions(a: string, b: string): number {
  const x = parseVersion(a);
  const y = parseVersion(b);
  if (!x || !y) return x ? 1 : y ? -1 : 0;
  for (let i = 0; i < 3; i++) if (x.core[i] !== y.core[i]) return x.core[i] - y.core[i];
  if (!x.pre.length || !y.pre.length) return y.pre.length - x.pre.length; // a release beats its pre-releases
  for (let i = 0; i < Math.max(x.pre.length, y.pre.length); i++) {
    const p = x.pre[i];
    const q = y.pre[i];
    if (p === undefined) return -1;
    if (q === undefined) return 1;
    if (p === q) continue;
    if (typeof p === "number" && typeof q === "number") return p - q;
    if (typeof p === "number") return -1;
    if (typeof q === "number") return 1;
    return p < q ? -1 : 1;
  }
  return 0;
}

interface GhRelease {
  tag_name?: string;
  html_url?: string;
  draft?: boolean;
  prerelease?: boolean;
}

/**
 * Newest published release from the GitHub API list. Pre-releases count only
 * when the running version is itself a pre-release.
 */
export function pickLatest(list: GhRelease[], current: string): Release | null {
  const wantPre = (parseVersion(current)?.pre.length ?? 0) > 0;
  let best: Release | null = null;
  for (const r of list) {
    if (r.draft || !r.tag_name || !parseVersion(r.tag_name)) continue;
    if (r.prerelease && !wantPre) continue;
    const version = r.tag_name.replace(/^v/, "");
    if (!best || compareVersions(version, best.version) > 0) {
      best = { version, url: r.html_url?.startsWith("https://github.com/") ? r.html_url : `${RELEASES_URL}/tag/${r.tag_name}` };
    }
  }
  return best;
}

export function loadCache(): UpdateCache | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as UpdateCache | null;
    return v && typeof v.checkedAt === "number" ? v : null;
  } catch {
    return null;
  }
}

function saveCache(c: UpdateCache): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(c));
  } catch {
    /* checks again next start */
  }
}

/** The release to tell the user about, or null. */
export function updateToShow(cache: UpdateCache | null, current: string): Release | null {
  const l = cache?.latest;
  if (!l || l.version === cache?.dismissed) return null;
  return compareVersions(l.version, current) > 0 ? l : null;
}

/**
 * Asks GitHub unless it already did in the last day. Errors (offline, rate
 * limit) are quiet: the app just tries again on a later start.
 */
export async function checkForUpdate(current: string, opts: { force?: boolean; now?: number; fetchFn?: typeof fetch } = {}): Promise<UpdateCache | null> {
  const now = opts.now ?? Date.now();
  const cache = loadCache();
  if (!opts.force && cache && now - cache.checkedAt < CHECK_EVERY_MS && now >= cache.checkedAt) return cache;
  try {
    const res = await (opts.fetchFn ?? fetch)(API, { headers: { Accept: "application/vnd.github+json" } });
    if (!res.ok) throw new Error(`GitHub said ${res.status}`);
    const latest = pickLatest((await res.json()) as GhRelease[], current);
    const next: UpdateCache = { checkedAt: now, latest, dismissed: cache?.dismissed };
    saveCache(next);
    return next;
  } catch {
    return cache;
  }
}

export function dismissUpdate(version: string): void {
  const c = loadCache();
  if (c) saveCache({ ...c, dismissed: version });
}
