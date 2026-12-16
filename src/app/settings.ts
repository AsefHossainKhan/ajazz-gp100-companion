/**
 * App settings (theme, update check) in localStorage, plus "reset all data".
 * Anything that can't be read falls back to the defaults.
 */
import { useEffect, useState } from "react";
import { STORAGE_PREFIX } from "./meta";

export type Theme = "system" | "light" | "dark";

export interface Settings {
  theme: Theme;
  /** Look for a newer release on GitHub at start, at most once a day. */
  updateCheck: boolean;
}

export const defaultSettings: Settings = { theme: "system", updateCheck: true };

const KEY = `${STORAGE_PREFIX}settings`;
const EVENT = "gp100companion:settings";

function store(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

export function parseSettings(raw: string | null): Settings {
  if (!raw) return { ...defaultSettings };
  try {
    const v = JSON.parse(raw) as Partial<Settings>;
    return {
      theme: v.theme === "light" || v.theme === "dark" || v.theme === "system" ? v.theme : defaultSettings.theme,
      updateCheck: typeof v.updateCheck === "boolean" ? v.updateCheck : defaultSettings.updateCheck,
    };
  } catch {
    return { ...defaultSettings };
  }
}

export function loadSettings(): Settings {
  return parseSettings(store()?.getItem(KEY) ?? null);
}

export function saveSettings(patch: Partial<Settings>): Settings {
  const next = { ...loadSettings(), ...patch };
  try {
    store()?.setItem(KEY, JSON.stringify(next));
  } catch {
    /* not remembered, still applied for this run */
  }
  applyTheme(next.theme);
  window.dispatchEvent(new CustomEvent(EVENT));
  return next;
}

export function useSettings(): [Settings, (patch: Partial<Settings>) => void] {
  const [s, setS] = useState(loadSettings);
  useEffect(() => {
    const on = () => setS(loadSettings());
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);
  return [s, (patch) => setS(saveSettings(patch))];
}

// ----- theme -----

let media: MediaQueryList | null = null;
const onSystemChange = () => applyTheme(loadSettings().theme);

/** Sets `data-theme` on <html> to light or dark; "system" follows Windows and keeps following it. */
export function applyTheme(theme: Theme): void {
  if (typeof document === "undefined") return;
  if (!media && typeof matchMedia === "function") {
    media = matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener("change", onSystemChange);
  }
  const dark = theme === "dark" || (theme === "system" && !!media?.matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.documentElement.style.colorScheme = dark ? "dark" : "light";
}

// ----- reset -----

/** Every stored key of this app (settings, model, My Setup, update cache). */
export function appKeys(s: Pick<Storage, "length" | "key">): string[] {
  const keys: string[] = [];
  for (let i = 0; i < s.length; i++) {
    const k = s.key(i);
    if (k?.startsWith(STORAGE_PREFIX)) keys.push(k);
  }
  return keys;
}

/** Forgets everything the app stored. The caller reloads the page afterwards. */
export function resetAllData(): void {
  const s = store();
  if (!s) return;
  for (const k of appKeys(s)) s.removeItem(k);
}
