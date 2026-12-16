import { describe, expect, it } from "vitest";
import { loadProfiles } from "../profiles";
import { emptyPadState, type Detection, type DetectedDevice } from "./types";
import { detectedMode, padSlots, situation } from "./situation";
import { healthFrom } from "./useController";

const modes = loadProfiles().profiles.find((p) => p.id === "gp100ns")!.connectionModes;
const ok = { status: "ok" } as const;
const det = (modeId: string | null, dongle: Detection["dongle"] = "absent", devices: DetectedDevice[] = []): Detection => ({ modeId, dongle, devices });
const dev = (modeId: string | null, neverWrite = false): DetectedDevice => ({
  modeId, confidence: "C", reason: "", vid: "1234", pid: "5678", product: "Pad", instanceId: "x", neverWrite,
});

describe("situation", () => {
  it("browser and failure win", () => {
    expect(situation(modes, emptyPadState, null, { status: "unavailable" }).kind).toBe("browser");
    expect(situation(modes, { ...emptyPadState, connected: true }, null, { status: "failed", message: "x" })).toEqual({ kind: "failed", message: "x" });
  });
  it("connected, with or without a known mode", () => {
    const s = { ...emptyPadState, connected: true };
    expect(situation(modes, s, det("dongle"), ok)).toMatchObject({ kind: "connected", mode: { id: "dongle" } });
    expect(situation(modes, s, det(null), ok)).toEqual({ kind: "connected", mode: null });
  });
  it("not connected: other mode, asleep, unknown pad, nothing", () => {
    expect(situation(modes, emptyPadState, det("wired-dinput"), ok)).toMatchObject({ kind: "other-mode", mode: { id: "wired-dinput" } });
    expect(situation(modes, emptyPadState, det(null, "waiting"), ok).kind).toBe("asleep");
    expect(situation(modes, emptyPadState, det(null, "absent", [dev(null)]), ok).kind).toBe("unknown-gamepad");
    expect(situation(modes, emptyPadState, det(null, "absent", [dev(null, true)]), ok).kind).toBe("none");
    expect(situation(modes, emptyPadState, det(null), ok).kind).toBe("none");
    expect(situation(modes, emptyPadState, null, { status: "starting" }).kind).toBe("starting");
  });
  it("lists pad slots", () => {
    expect(padSlots({ ...emptyPadState, slots: [true, false, true, false] })).toEqual([0, 2]);
  });
});

describe("an untested model that can't be detected (GP100)", () => {
  const gp = loadProfiles().profiles.find((p) => p.id === "gp100")!.connectionModes;
  it("never claims the NS's detected mode", () => {
    const s = { ...emptyPadState, connected: true };
    expect(detectedMode(gp, det("dongle"))).toBeNull();
    expect(situation(gp, s, det("dongle"), ok)).toEqual({ kind: "connected", mode: null });
  });
  it("shows a non-XInput device the NS layer recognised as an unknown pad", () => {
    expect(situation(gp, emptyPadState, det("wired-dinput", "absent", [dev("wired-dinput")]), ok).kind).toBe("unknown-gamepad");
  });
  it("still trusts modes for the GP100 NS", () => {
    expect(detectedMode(modes, det("dongle"))?.id).toBe("dongle");
  });
});

describe("healthFrom", () => {
  it("ok, starting, stale and error", () => {
    expect(healthFrom({ state: { ...emptyPadState, timestampMs: 1000 } }, 2000).status).toBe("ok");
    expect(healthFrom({ state: emptyPadState }, 2000).status).toBe("starting");
    expect(healthFrom({ state: { ...emptyPadState, timestampMs: 1000 } }, 9000)).toMatchObject({ status: "failed" });
    expect(healthFrom({ error: "boom" }, 0)).toEqual({ status: "failed", message: "boom" });
  });
});
