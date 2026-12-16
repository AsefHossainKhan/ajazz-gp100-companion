import { isTauri } from "@tauri-apps/api/core";
import { openUrl } from "@tauri-apps/plugin-opener";

/** Opens a web page in the user's browser (desktop app) or a new tab (browser preview). */
export function openExternal(url: string): void {
  if (!/^https:\/\//.test(url)) return;
  if (isTauri()) void openUrl(url).catch(() => window.open(url, "_blank", "noopener"));
  else window.open(url, "_blank", "noopener");
}
