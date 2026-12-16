import { useEffect, useState } from "react";
import { checkForUpdate, dismissUpdate, updateToShow, type Release } from "./updates";
import { useSettings } from "./settings";
import { useAppVersion } from "./version";
import { openExternal } from "./open";

/** "A newer version is out" with a link to the release page. Never downloads anything. */
export function UpdateBanner() {
  const [settings] = useSettings();
  const version = useAppVersion();
  const [release, setRelease] = useState<Release | null>(null);

  useEffect(() => {
    if (!settings.updateCheck || !version) return;
    let live = true;
    checkForUpdate(version).then((c) => live && setRelease(updateToShow(c, version)));
    return () => {
      live = false;
    };
  }, [settings.updateCheck, version]);

  if (!release || !settings.updateCheck) return null;
  return (
    <div className="banner banner-update" role="status">
      <span>
        <strong>GP100 Companion {release.version}</strong> is out (you have {version}).
      </span>
      <button type="button" className="btn btn-small" onClick={() => openExternal(release.url)}>
        See what's new
      </button>
      <button
        type="button"
        className="btn btn-small btn-icon"
        aria-label="Dismiss update notice"
        title="Dismiss"
        onClick={() => {
          dismissUpdate(release.version);
          setRelease(null);
        }}
      >
        ×
      </button>
    </div>
  );
}
