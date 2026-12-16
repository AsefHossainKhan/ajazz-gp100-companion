import { describe, expect, it } from "vitest";
import { rawProfiles } from "../profiles";
import { validateProfile, type Walkthrough } from "../profiles/schema";
import {
  defaultVars,
  fillParts,
  fillText,
  initialPlayer,
  playerReducer,
  playerSteps,
  progress,
  resolveRef,
  resolveSteps,
  viewFor,
  waitingOnCheck,
  type PlayerAction,
  type PlayerState,
  type PlayerSteps,
} from "./player";

const r = validateProfile(rawProfiles.gp100ns);
if (!r.ok) throw new Error(r.errors.join("\n"));
const profile = r.profile;
const wt = (id: string) => profile.walkthroughs.find((w) => w.id === id) as Walkthrough;

describe("placeholder filling", () => {
  it("fills {paddle} and {target} with friendly names", () => {
    const vars = { paddle: "m1", target: "rs" };
    expect(fillText("Hold Macro and {paddle} together.", vars, profile)).toBe("Hold Macro and M1 together.");
    expect(fillText("Press {target} once", vars, profile)).toMatch(/^Press R3 \(press the right stick/);
    expect(fillText("Press {target}", { target: "lb" }, profile)).toBe("Press LB");
  });

  it("leaves unknown tokens alone and marks filled parts", () => {
    expect(fillText("Press {nope}", {}, profile)).toBe("Press {nope}");
    const parts = fillParts("Hold {paddle} now", { paddle: "m2" }, profile);
    expect(parts).toEqual([{ text: "Hold " }, { variable: "paddle", id: "m2", text: "M2" }, { text: " now" }]);
  });

  it("resolves control refs", () => {
    expect(resolveRef("{paddle}", { paddle: "m3" })).toBe("m3");
    expect(resolveRef("macro", { paddle: "m3" })).toBe("macro");
    expect(resolveRef("any", {})).toBe("any");
  });

  it("defaults every variable to its first option", () => {
    expect(defaultVars(wt("paddle-map"))).toEqual({ paddle: "m1", target: "a" });
    expect(defaultVars(wt("sleep"))).toEqual({});
  });
});

describe("resolveSteps", () => {
  const steps = resolveSteps(wt("paddle-map"), { paddle: "m1", target: "rs" }, profile);

  it("fills highlights, text and verify controls", () => {
    expect(steps[1].highlight).toEqual(["macro", "m1"]);
    expect(steps[5].verifyControl).toBe("rs");
    expect(steps[5].text).toContain("press only M1");
    expect(steps[5].verify?.hint).toContain("Macro + M1");
  });

  it("picks the view holding the step's controls", () => {
    expect(steps[1].view).toBe("both"); // Macro (front) + M1 (back)
    expect(steps[4].view).toBe("back"); // M1
    expect(steps[3].view).toBe("front"); // R3
    expect(steps[2].view).toBe("front"); // RGB strips
  });

  it("shows the back for mode-switch steps", () => {
    expect(resolveSteps(wt("pair-bluetooth"), {}, profile)[0].view).toBe("back");
  });

  it("carries step warnings", () => {
    expect(steps[0].warning).toMatch(/Steam/);
  });

  it("viewFor falls back when nothing is highlighted", () => {
    expect(viewFor(profile, [], "back")).toBe("back");
    expect(viewFor(profile, ["m1", "m2"])).toBe("back");
  });
});

describe("player state machine", () => {
  const steps: PlayerSteps[] = [
    { durationMs: 1000, blocking: false },
    { durationMs: 1000, blocking: true },
    { durationMs: 500, blocking: false },
  ];
  const run = (s: PlayerState, ...actions: PlayerAction[]) => actions.reduce((st, a) => playerReducer(steps, st, a), s);

  it("does nothing on tick while paused", () => {
    expect(run(initialPlayer, { type: "tick", dt: 5000 })).toEqual(initialPlayer);
  });

  it("auto-advances after each step's duration", () => {
    const s = run(initialPlayer, { type: "play" }, { type: "tick", dt: 600 }, { type: "tick", dt: 600 });
    expect(s.index).toBe(1);
    expect(s.elapsed).toBe(0);
  });

  it("waits on a blocking step until its check passes", () => {
    let s = run(initialPlayer, { type: "goto", index: 1 }, { type: "play" }, { type: "tick", dt: 3000 });
    expect(s.index).toBe(1);
    expect(waitingOnCheck(steps, s)).toBe(true);
    s = run(s, { type: "check", index: 1, status: "failed" }, { type: "tick", dt: 100 });
    expect(s.index).toBe(1);
    s = run(s, { type: "check", index: 1, status: "passed" }, { type: "tick", dt: 100 });
    expect(s.index).toBe(2);
  });

  it("stops at the end, and Play starts over", () => {
    let s = run(initialPlayer, { type: "goto", index: 2 }, { type: "play" }, { type: "tick", dt: 600 });
    expect(s).toMatchObject({ index: 2, finished: true, playing: false });
    expect(progress(steps, s)).toBe(1);
    s = run(s, { type: "toggle" });
    expect(s).toMatchObject({ index: 0, playing: true, finished: false });
  });

  it("steps with next/prev and clamps", () => {
    let s = run(initialPlayer, { type: "prev" });
    expect(s.index).toBe(0);
    s = run(s, { type: "next" }, { type: "next" });
    expect(s.index).toBe(2);
    s = run(s, { type: "next" });
    expect(s.finished).toBe(true);
    s = run(s, { type: "prev" });
    expect(s).toMatchObject({ index: 1, finished: false });
  });

  it("reports progress through the whole walkthrough", () => {
    const s = run(initialPlayer, { type: "play" }, { type: "tick", dt: 500 });
    expect(progress(steps, s)).toBeCloseTo(0.5 / 3);
  });

  it("marks required live checks as blocking, optional ones and rumble not", () => {
    const t = playerSteps(resolveSteps(wt("paddle-map"), defaultVars(wt("paddle-map")), profile));
    expect(t.map((x) => x.blocking)).toEqual([true, false, false, false, false, true, true]);
    const v = playerSteps(resolveSteps(wt("vibration-level"), {}, profile));
    expect(v.every((x) => !x.blocking)).toBe(true);
  });
});

describe("GP100 walkthroughs in the player", () => {
  const g = validateProfile(rawProfiles.gp100);
  if (!g.ok) throw new Error(g.errors.join("\n"));
  const gp = g.profile;

  for (const w of gp.walkthroughs) {
    it(`${w.id} resolves and plays to the end`, () => {
      const resolved = resolveSteps(w, defaultVars(w), gp);
      const steps = playerSteps(resolved);
      expect(steps.length).toBe(w.steps.length);
      for (const st of resolved) {
        expect(st.text).not.toMatch(/\{\w+\}/);
        for (const h of st.highlight) expect(gp.controls.some((c) => c.id === h)).toBe(true);
      }
      let s: PlayerState = initialPlayer;
      for (let i = 0; i < steps.length; i++) s = playerReducer(steps, s, { type: "next" });
      expect(s.finished).toBe(true);
    });
  }

  it("says M and the GP100's own key names", () => {
    const w = gp.walkthroughs.find((x) => x.id === "paddle-map")!;
    const steps = resolveSteps(w, { paddle: "m2", target: "a" }, gp);
    expect(steps[1].text).toBe("Hold M and M2 together until the left grip lights flash white slowly.");
    expect(steps[1].highlight).toEqual(["m", "m2"]);
  });
});
