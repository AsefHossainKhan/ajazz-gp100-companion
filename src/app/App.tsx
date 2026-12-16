import { useMemo, useState } from "react";
import { loadProfiles } from "../profiles";
import { loadModelId, saveModelId } from "./storage";
import { Picker } from "./Picker";
import { Shell } from "./Shell";
import { UpdateBanner } from "./UpdateBanner";
import { ErrorBoundary } from "./ErrorBoundary";

export default function App() {
  const { profiles, errors } = useMemo(loadProfiles, []);
  const [modelId, setModelId] = useState<string | null>(() => {
    const saved = loadModelId();
    // Only restore a choice that still exists and is available.
    return profiles.some((p) => p.id === saved && p.available) ? saved : null;
  });

  const choose = (id: string | null) => {
    saveModelId(id);
    setModelId(id);
  };

  const profile = profiles.find((p) => p.id === modelId);

  return (
    <div className="app">
      <UpdateBanner />
      {errors.length > 0 && (
        <div className="banner banner-error" role="alert">
          {errors.map((e) => (
            <div key={e.id}>
              Profile <code>{e.id}</code> is invalid and was skipped: {e.errors.slice(0, 3).join("; ")}
              {e.errors.length > 3 && ` (+${e.errors.length - 3} more)`}
            </div>
          ))}
        </div>
      )}
      <div className="app-body">
        <ErrorBoundary onReset={() => choose(null)}>
          {profile ? (
            <Shell profile={profile} onChangeController={() => choose(null)} />
          ) : (
            <Picker profiles={profiles} onPick={choose} />
          )}
        </ErrorBoundary>
      </div>
    </div>
  );
}
