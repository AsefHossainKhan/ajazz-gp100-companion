import { describe, expect, it } from "vitest";
import { applyEdit, emptySetup, loadSetup, removePaddle, saveSetup, setFinding, setPaddle, setupKey, type KeyValueStore } from "./mySetup";

function memStore(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

const now = new Date("2026-12-16T12:00:00Z");

describe("My Setup record", () => {
  it("starts empty", () => {
    const e = emptySetup();
    expect(e.paddles).toEqual({});
    expect(e.rgb).toEqual({ mode: null, brightness: null, color: null, off: false });
    expect(e.vibration).toBeNull();
  });

  it("saves and loads per profile", () => {
    const store = memStore();
    let rec = applyEdit(emptySetup(), setPaddle("m1", { kind: "button", target: "rs", behaviour: "hold", heldMs: 2010, verified: true }, now), now);
    rec = applyEdit(rec, setFinding("q-paddle-hold", "Holds (mirrors the button)", now), now);
    saveSetup("gp100ns", rec, store);
    expect(store.data.has(setupKey("gp100ns"))).toBe(true);
    const back = loadSetup("gp100ns", store);
    expect(back.paddles.m1).toMatchObject({ kind: "button", target: "rs", behaviour: "hold", verified: true });
    expect(back.findings["q-paddle-hold"].answer).toMatch(/Holds/);
    expect(back.updatedAt).toBe(now.toISOString());
    expect(loadSetup("gp100", store)).toEqual(emptySetup());
  });

  it("removes a paddle", () => {
    const rec = removePaddle("m1")(setPaddle("m1", { kind: "empty", behaviour: null, heldMs: null, verified: false })(emptySetup()));
    expect(rec.paddles).toEqual({});
  });

  it("survives broken or old data", () => {
    const store = memStore();
    store.setItem(setupKey("gp100ns"), "{not json");
    expect(loadSetup("gp100ns", store)).toEqual(emptySetup());
    store.setItem(setupKey("gp100ns"), JSON.stringify({ paddles: { m1: { kind: "weird" } } }));
    expect(loadSetup("gp100ns", store)).toEqual(emptySetup());
    store.setItem(setupKey("gp100ns"), JSON.stringify({ vibration: "30%" }));
    expect(loadSetup("gp100ns", store).vibration).toBe("30%");
  });
});

describe("one record per model", () => {
  it("keeps the GP100 NS and GP100 setups apart", () => {
    const store = memStore();
    saveSetup("gp100ns", applyEdit(emptySetup(), setPaddle("m3", { kind: "empty", behaviour: null, heldMs: null, verified: false }), now), store);
    saveSetup("gp100", applyEdit(emptySetup(), setPaddle("m1", { kind: "button", target: "a", behaviour: null, heldMs: null, verified: false }), now), store);
    expect(setupKey("gp100")).not.toBe(setupKey("gp100ns"));
    expect(Object.keys(loadSetup("gp100ns", store).paddles)).toEqual(["m3"]);
    expect(loadSetup("gp100", store).paddles.m1?.target).toBe("a");
  });
});
