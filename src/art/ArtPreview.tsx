/**
 * Dev-only gallery for the controller art (open the app with `#art-preview`).
 * Shows every light pattern and highlight/pulse/press state, so step 5 can
 * check the art without a controller.
 */
import { useState } from "react";
import { loadProfiles } from "../profiles";
import type { LightState } from "../profiles/schema";
import { ControllerBack, ControllerFront } from "./ControllerArt";

export function ArtPreview() {
  const all = loadProfiles().profiles;
  const [modelId, setModelId] = useState("gp100ns");
  const profile = all.find((p) => p.id === modelId) ?? all[0];
  const [labels, setLabels] = useState<"xbox" | "ns">("xbox");
  const lights: [string, LightState | LightState[] | null][] = [
    ["off", null],
    ...profile.lightCodes.map((c) => [c.id, c.light] as [string, LightState]),
  ];
  return (
    <div style={{ padding: 20, display: "grid", gap: 16 }}>
      <div>
        <button className="btn" onClick={() => setLabels(labels === "xbox" ? "ns" : "xbox")}>
          Labels: {labels}
        </button>{" "}
        {all.map((p) => (
          <button key={p.id} className="btn" aria-pressed={p.id === profile.id} onClick={() => setModelId(p.id)}>
            {p.model.shortName}
          </button>
        ))}
      </div>
      <div className="pad-art-pair">
        <ControllerFront profile={profile} labels={labels} highlight={["macro", "m"]} pulse={["home"]} pressed={["a", "lt"]}
          triggers={{ left: 0.6 }} dpad={["up"]} sticks={{ left: { x: 0.7, y: 0.7 } }} dimOthers
          light={{ target: "home-ring", colors: ["red"], pattern: "flash" }} />
        <ControllerBack profile={profile} labels={labels} highlight={["macro", "m"]} pulse={["m1"]} pressed={["m3", "m2"]} modeSwitch="dongle" dimOthers />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12 }}>
        {lights.map(([name, l]) => (
          <figure key={name} style={{ margin: 0 }}>
            <ControllerFront profile={profile} light={l} labels={labels} />
            <figcaption className="small muted" style={{ textAlign: "center" }}>{name}</figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
