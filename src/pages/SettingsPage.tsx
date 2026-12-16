import { useRef, useState } from "react";
import type { Profile } from "../profiles";
import { resetAllData, useSettings, type Theme } from "../app/settings";
import { checkForUpdate, loadCache, updateToShow } from "../app/updates";
import { useAppVersion } from "../app/version";
import { openExternal } from "../app/open";

const THEMES: { id: Theme; label: string }[] = [
  { id: "system", label: "Same as Windows" },
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
];

export function SettingsPage({ profile, onChangeController }: { profile: Profile; onChangeController: () => void }) {
  const [settings, update] = useSettings();
  const version = useAppVersion();
  const [checkMsg, setCheckMsg] = useState<{ text: string; url?: string } | null>(null);
  const [checking, setChecking] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const last = loadCache()?.checkedAt;

  const checkNow = async () => {
    if (!version) return;
    setChecking(true);
    const c = await checkForUpdate(version, { force: true });
    setChecking(false);
    const r = updateToShow(c ? { ...c, dismissed: undefined } : null, version);
    if (!c || c.checkedAt < Date.now() - 60_000) setCheckMsg({ text: "Couldn't reach GitHub. Check your internet connection and try again." });
    else if (r) setCheckMsg({ text: `Version ${r.version} is out.`, url: r.url });
    else setCheckMsg({ text: `You have the latest version (${version}).` });
  };

  return (
    <>
      <section>
        <h2 id="theme-label">Appearance</h2>
        <div className="choice-row" role="radiogroup" aria-labelledby="theme-label">
          {THEMES.map((t) => (
            <label key={t.id} className="radio">
              <input type="radio" name="theme" value={t.id} checked={settings.theme === t.id} onChange={() => update({ theme: t.id })} />
              {t.label}
            </label>
          ))}
        </div>
      </section>

      <section>
        <h2>Updates</h2>
        <label className="check-label">
          <input type="checkbox" checked={settings.updateCheck} onChange={(e) => update({ updateCheck: e.target.checked })} />
          Check GitHub for a newer version when the app starts (at most once a day)
        </label>
        <p className="muted small">
          The app only asks GitHub which releases exist and shows a notice. It never downloads or installs anything by
          itself.
          {last ? ` Last checked ${new Date(last).toLocaleString()}.` : ""}
        </p>
        <div className="choice-row">
          <button type="button" className="btn" onClick={() => void checkNow()} disabled={checking || !version}>
            {checking ? "Checking…" : "Check now"}
          </button>
          {checkMsg && (
            <span role="status">
              {checkMsg.text}{" "}
              {checkMsg.url && (
                <button type="button" className="btn btn-link" onClick={() => openExternal(checkMsg.url!)}>
                  Open the release page
                </button>
              )}
            </span>
          )}
        </div>
      </section>

      <section>
        <h2>Controller</h2>
        <p>
          The app remembers that you use the <strong>{profile.model.name}</strong> and opens straight to it.
        </p>
        <button type="button" className="btn" onClick={onChangeController}>
          Change controller
        </button>
      </section>

      <section>
        <h2>Reset</h2>
        <p className="muted">
          Forget everything this app saved on this PC: your controller choice, My Setup notes and these settings. Your
          controller's own settings are not touched.
        </p>
        <button type="button" className="btn btn-danger" onClick={() => dialog.current?.showModal()}>
          Reset all data…
        </button>
        <dialog ref={dialog} className="dialog" aria-labelledby="reset-title">
          <h2 id="reset-title">Reset all data?</h2>
          <p>
            This deletes your My Setup notes, the remembered controller and all settings. It can't be undone.
          </p>
          <form method="dialog" className="dialog-actions">
            <button type="submit" className="btn" autoFocus>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                resetAllData();
                location.reload();
              }}
            >
              Reset everything
            </button>
          </form>
        </dialog>
      </section>
    </>
  );
}
