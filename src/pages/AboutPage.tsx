import { useEffect, useState } from "react";
import { invoke, isTauri } from "@tauri-apps/api/core";
import type { Profile } from "../profiles";
import { ConfidenceBadge, ControlList } from "./PageView";

export function AboutPage({ profile }: { profile: Profile }) {
  const [version, setVersion] = useState<string>("");
  useEffect(() => {
    if (!isTauri()) {
      setVersion("web preview");
      return;
    }
    invoke<string>("app_version").then(setVersion, () => setVersion("unknown"));
  }, []);

  return (
    <>
      <section>
        <h2>{profile.model.name}</h2>
        <table className="table">
          <tbody>
            {[...profile.battery.facts, ...profile.hardwareFacts].map((f) => (
              <tr key={f.id}>
                <th scope="row">{f.label}</th>
                <td>{f.value}</td>
                <td>
                  <ConfidenceBadge c={f.confidence} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <ControlList profile={profile} />
      <section>
        <h2>About the app</h2>
        <p>GP100 Companion {version && <code>{version}</code>}</p>
        <p className="muted">
          The controller has no settings channel to the PC, so everything is set on the controller with button
          combos. This app tests the pad and guides you through them. It never sends anything to the controller
          except a rumble test.
        </p>
      </section>
    </>
  );
}
