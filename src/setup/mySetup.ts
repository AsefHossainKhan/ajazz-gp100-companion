/**
 * My Setup: a local record of what the owner set on the controller (it can't
 * be read back from the hardware). One record per profile, kept in the app's
 * localStorage (WebView2 stores it in the app's data folder). Validated on
 * load; a broken record is replaced by an empty one rather than crashing.
 */
import { useCallback, useSyncExternalStore } from "react";
import { z } from "zod";

const Stamp = z.string();

export const PaddleEntry = z.object({
  /** button = one button mapped; sequence = a recorded macro; empty = cleared. */
  kind: z.enum(["button", "sequence", "empty"]),
  /** Control id of the mapped button (kind button). */
  target: z.string().optional(),
  /** Free text describing the recorded sequence (kind sequence). */
  sequence: z.string().optional(),
  /** What the live check measured: hold mirrors the button, tap is a blip. */
  behaviour: z.enum(["hold", "tap", "repeat", "short"]).nullable().default(null),
  heldMs: z.number().nullable().default(null),
  /** The PC saw the paddle send the right thing. */
  verified: z.boolean().default(false),
  updatedAt: Stamp,
});
export type PaddleEntry = z.infer<typeof PaddleEntry>;

export const Finding = z.object({ answer: z.string(), at: Stamp });
export type Finding = z.infer<typeof Finding>;

export const SetupRecord = z.object({
  version: z.literal(1).default(1),
  paddles: z.record(z.string(), PaddleEntry).default({}),
  rgb: z
    .object({
      /** rgbModes[].index */
      mode: z.number().int().nullable().default(null),
      brightness: z.string().nullable().default(null),
      color: z.string().nullable().default(null),
      off: z.boolean().default(false),
    })
    .default({ mode: null, brightness: null, color: null, off: false }),
  /** One of the vibration walkthrough's levels. */
  vibration: z.string().nullable().default(null),
  turbo: z
    .object({
      /** Control id → type. */
      buttons: z.record(z.string(), z.enum(["manual", "auto"])).default({}),
      rate: z.string().nullable().default(null),
    })
    .default({ buttons: {}, rate: null }),
  /** connectionModes[].id the owner uses on the cable. */
  wiredMode: z.string().nullable().default(null),
  /** Answers to the profile's open questions, by question id. */
  findings: z.record(z.string(), Finding).default({}),
  notes: z.string().default(""),
  updatedAt: Stamp.nullable().default(null),
});
export type SetupRecord = z.infer<typeof SetupRecord>;

export const emptySetup = (): SetupRecord => SetupRecord.parse({});

export interface KeyValueStore {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

export const setupKey = (profileId: string) => `gp100companion.setup.${profileId}`;

export function loadSetup(profileId: string, store: KeyValueStore | null = safeStorage()): SetupRecord {
  try {
    const raw = store?.getItem(setupKey(profileId));
    if (!raw) return emptySetup();
    const r = SetupRecord.safeParse(JSON.parse(raw));
    return r.success ? r.data : emptySetup();
  } catch {
    return emptySetup();
  }
}

export function saveSetup(profileId: string, rec: SetupRecord, store: KeyValueStore | null = safeStorage()): void {
  try {
    store?.setItem(setupKey(profileId), JSON.stringify(rec));
  } catch {
    /* storage full or unavailable: keep it in memory for this session */
  }
}

function safeStorage(): KeyValueStore | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

/** Applies an edit and stamps the record. */
export function applyEdit(rec: SetupRecord, edit: (r: SetupRecord) => SetupRecord, now = new Date()): SetupRecord {
  return { ...edit(rec), updatedAt: now.toISOString() };
}

export const setPaddle = (paddle: string, e: Omit<PaddleEntry, "updatedAt">, now = new Date()) => (r: SetupRecord): SetupRecord => ({
  ...r,
  paddles: { ...r.paddles, [paddle]: { ...e, updatedAt: now.toISOString() } },
});

export const removePaddle = (paddle: string) => (r: SetupRecord): SetupRecord => {
  const paddles = { ...r.paddles };
  delete paddles[paddle];
  return { ...r, paddles };
};

export const setFinding = (questionId: string, answer: string, now = new Date()) => (r: SetupRecord): SetupRecord => ({
  ...r,
  findings: { ...r.findings, [questionId]: { answer, at: now.toISOString() } },
});

// ---------- React binding (all components on a profile share one record) ----------

const cache = new Map<string, SetupRecord>();
const listeners = new Map<string, Set<() => void>>();

function current(profileId: string): SetupRecord {
  let r = cache.get(profileId);
  if (!r) {
    r = loadSetup(profileId);
    cache.set(profileId, r);
  }
  return r;
}

export function updateSetup(profileId: string, edit: (r: SetupRecord) => SetupRecord): void {
  const next = applyEdit(current(profileId), edit);
  cache.set(profileId, next);
  saveSetup(profileId, next);
  listeners.get(profileId)?.forEach((l) => l());
}

export function resetSetup(profileId: string): void {
  updateSetup(profileId, () => ({ ...emptySetup() }));
}

export function useMySetup(profileId: string) {
  const subscribe = useCallback(
    (cb: () => void) => {
      const set = listeners.get(profileId) ?? new Set();
      set.add(cb);
      listeners.set(profileId, set);
      return () => set.delete(cb);
    },
    [profileId],
  );
  const setup = useSyncExternalStore(subscribe, () => current(profileId));
  const update = useCallback((edit: (r: SetupRecord) => SetupRecord) => updateSetup(profileId, edit), [profileId]);
  const reset = useCallback(() => resetSetup(profileId), [profileId]);
  return { setup, update, reset };
}
