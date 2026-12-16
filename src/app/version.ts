import { useEffect, useState } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { getVersion } from "@tauri-apps/api/app";
import pkg from "../../package.json";

/** The running app's version from Tauri; package.json's in the browser preview. */
export function useAppVersion(): string | null {
  const [v, setV] = useState<string | null>(isTauri() ? null : pkg.version);
  useEffect(() => {
    if (isTauri()) getVersion().then(setV, () => setV(pkg.version));
  }, []);
  return v;
}
