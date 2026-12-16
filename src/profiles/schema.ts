/**
 * Controller profile schema.
 *
 * A profile (e.g. `gp100ns.json`) holds everything the app knows about one
 * controller model: its connection modes, physical controls, light codes,
 * battery facts and every on-controller combo as a step-by-step walkthrough.
 * Facts come from `docs/controller-spec-*.md` and carry the same confidence
 * marks (C = confirmed, L = likely, G = guess).
 *
 * The zod schema is the source of truth; the TypeScript types are inferred
 * from it. `validateProfile()` also checks cross-references (every control id
 * a walkthrough highlights must exist).
 */
import { z } from "zod";

// ---------- shared ----------

/** C = confirmed, L = likely, G = guess (owner must check). See the spec docs. */
export const Confidence = z.enum(["C", "L", "G"]);
export type Confidence = z.infer<typeof Confidence>;

/**
 * Has someone actually done this on a real controller?
 * hardware-verified = done on a real unit and it worked; untested = only played through on screen.
 * Separate from `Confidence`, which says how sure the facts are.
 */
export const Verified = z.enum(["hardware-verified", "untested"]);
export type Verified = z.infer<typeof Verified>;

/** Lowercase id: letters, digits, dashes. Used for controls, modes, walkthroughs. */
const Id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "ids are lowercase-kebab");

/** USB vendor/product id as 4 uppercase hex digits, e.g. "045E". */
const HexId = z.string().regex(/^[0-9A-F]{4}$/, "4 uppercase hex digits");

/** Source tags from the spec, e.g. "M-EN", "R-CUBIQ", "owner-probe". */
const Sources = z.array(z.string().min(1)).default([]);

/** A single sourced fact (used for battery/power and misc hardware facts). */
export const Fact = z.object({
  id: Id,
  label: z.string().min(1),
  value: z.string().min(1),
  confidence: Confidence,
  sources: Sources,
  note: z.string().optional(),
});
export type Fact = z.infer<typeof Fact>;

// ---------- lights ----------

export const LightColor = z.enum([
  "red", "green", "blue", "yellow", "white", "rainbow", "mode-color", "current-rgb",
]);
export type LightColor = z.infer<typeof LightColor>;

export const LightPattern = z.enum([
  "off", "solid", "flash", "fast-flash", "slow-flash", "flash-once",
  "alternate", "breathing", "cycling", "flow", "all-flash-then-off",
]);
export type LightPattern = z.infer<typeof LightPattern>;

/** Which light on the hardware. */
export const LightTarget = z.enum(["home-ring", "grip-rgb", "all", "dock", "dongle"]);
export type LightTarget = z.infer<typeof LightTarget>;

/** What a light looks like at one moment (used by light codes and walkthrough steps). */
export const LightState = z.object({
  target: LightTarget,
  colors: z.array(LightColor).min(1),
  pattern: LightPattern,
  /** Optional reference to a `lightCodes[].id`. */
  code: Id.optional(),
});
export type LightState = z.infer<typeof LightState>;

export const LightCode = z.object({
  id: Id,
  meaning: z.string().min(1),
  light: LightState,
  confidence: Confidence,
  sources: Sources,
  note: z.string().optional(),
});
export type LightCode = z.infer<typeof LightCode>;

// ---------- connection modes ----------

export const UsbId = z.object({ vid: HexId, pid: HexId });
export type UsbId = z.infer<typeof UsbId>;

export const ConnectionMode = z.object({
  id: Id,
  label: z.string().min(1),
  transport: z.enum(["usb", "2.4g", "bluetooth"]),
  /** How the host sees the pad. */
  api: z.enum(["xinput", "dinput", "switch-pro", "ble-gamepad", "vendor-hid"]),
  /** How the user selects this mode on the controller. */
  howToSelect: z.string().min(1),
  /** Known USB id on the PC; null = unknown or not USB. */
  usb: UsbId.nullable(),
  /** What the host shows (BT name, device name). */
  hostName: z.string().optional(),
  pairingLight: LightState.nullable(),
  connectedLight: LightState.nullable(),
  batteryReadable: z.enum(["yes", "no", "unknown"]),
  /**
   * false = the app can't recognise this mode from the PC (e.g. an untested model that shares
   * VID/PIDs with another), so detection never claims it; the page shows a generic name instead.
   */
  detectable: z.boolean().default(true),
  /** True for interfaces the app must never send anything to. */
  neverWrite: z.boolean().default(false),
  /** Where the back mode switch sits for this mode (for the art); null = doesn't matter. */
  switchPosition: z.enum(["ns", "bt", "dongle"]).nullable().default(null),
  confidence: Confidence,
  sources: Sources,
  note: z.string().optional(),
});
export type ConnectionMode = z.infer<typeof ConnectionMode>;

// ---------- controls ----------

/** XInput button bit names (XINPUT_GAMEPAD_*), plus GUIDE (only via the hidden XInputGetStateEx). */
export const XInputButton = z.enum([
  "DPAD_UP", "DPAD_DOWN", "DPAD_LEFT", "DPAD_RIGHT",
  "START", "BACK", "LEFT_THUMB", "RIGHT_THUMB",
  "LEFT_SHOULDER", "RIGHT_SHOULDER", "GUIDE",
  "A", "B", "X", "Y",
]);
export type XInputButton = z.infer<typeof XInputButton>;

/** How a control shows up in XInput state. `null` on a control = controller-internal. */
export const XInputMapping = z.discriminatedUnion("type", [
  z.object({ type: z.literal("button"), button: XInputButton }),
  z.object({ type: z.literal("trigger"), side: z.enum(["left", "right"]) }),
  z.object({
    type: z.literal("stick"),
    side: z.enum(["left", "right"]),
    /** The stick's click button. */
    click: z.enum(["LEFT_THUMB", "RIGHT_THUMB"]),
  }),
  z.object({ type: z.literal("dpad") }),
  /** Paddles: send whatever button/macro the user programmed on the controller. */
  z.object({ type: z.literal("programmable") }),
]);
export type XInputMapping = z.infer<typeof XInputMapping>;

export const PositionGroup = z.enum(["face", "top", "underside"]);
export type PositionGroup = z.infer<typeof PositionGroup>;

export const ControlKind = z.enum([
  "button", "stick", "trigger", "dpad", "paddle", "switch", "hole", "light",
]);
export type ControlKind = z.infer<typeof ControlKind>;

export const Control = z.object({
  id: Id,
  label: z.string().min(1),
  /** Short label for art/badges, e.g. "LB", "M1". */
  short: z.string().min(1),
  kind: ControlKind,
  group: PositionGroup,
  /** Side from the player's point of view, face toward the player. */
  side: z.enum(["left", "center", "right"]),
  /** Plain-words position, from the spec. */
  position: z.string().min(1),
  xinput: XInputMapping.nullable(),
  /** How guides say it in a sentence, e.g. "R3 (press the right stick in)". Defaults to `short`/`label`. */
  say: z.string().optional(),
  /** Label in Switch (NS) mode, if different. */
  nsLabel: z.string().optional(),
  /** Only for paddles. */
  paddle: z
    .object({ hand: z.enum(["left", "right"]), placement: z.enum(["outer", "inner"]) })
    .optional(),
  confidence: Confidence,
  sources: Sources,
  note: z.string().optional(),
});
export type Control = z.infer<typeof Control>;

// ---------- walkthroughs ----------

export const WalkthroughCategory = z.enum([
  "paddles", "lighting", "vibration", "turbo", "modes", "calibration", "lock", "power",
]);
export type WalkthroughCategory = z.infer<typeof WalkthroughCategory>;

export const StepAction = z.enum([
  "press", "hold", "release", "tilt", "rotate", "wait", "observe", "prepare",
]);
export type StepAction = z.infer<typeof StepAction>;

/** A control id, a `{variable}` token, or "any" (any input the PC can see). */
const ControlRef = z.string().min(1);

/**
 * A live check on a step: the player waits on the controller (via XInput)
 * and ticks the step green, or times out with a hint.
 */
export const Verify = z.discriminatedUnion("type", [
  /** Wait for this input to be pressed. */
  z.object({
    type: z.literal("press"),
    control: ControlRef,
    timeoutMs: z.number().int().positive().default(20000),
    /** false = a nice-to-have tick that never blocks auto-advance. */
    required: z.boolean().default(true),
    hint: z.string().optional(),
    question: Id.optional(),
  }),
  /** Ask the user to hold something ~holdMs, and measure whether `control` stayed down (hold), blipped (tap) or repeated. */
  z.object({
    type: z.literal("hold"),
    control: ControlRef,
    holdMs: z.number().int().positive().default(2000),
    timeoutMs: z.number().int().positive().default(20000),
    hint: z.string().optional(),
    question: Id.optional(),
  }),
  /** Count presses per second while the user holds `control` (rapid fire). */
  z.object({
    type: z.literal("repeat"),
    control: ControlRef,
    windowMs: z.number().int().positive().default(2000),
    /** repeat = pass when it fires repeatedly; single = pass when it doesn't. */
    expect: z.enum(["repeat", "single"]).default("repeat"),
    timeoutMs: z.number().int().positive().default(20000),
    hint: z.string().optional(),
    question: Id.optional(),
  }),
  /** Pass when nothing at all arrives for windowMs while the user presses something (e.g. a cleared paddle). */
  z.object({
    type: z.literal("quiet"),
    windowMs: z.number().int().positive().default(5000),
    hint: z.string().optional(),
  }),
  /** Wait for the pad to connect or disconnect (wake, sleep, pairing). */
  z.object({
    type: z.literal("connection"),
    state: z.enum(["connected", "disconnected"]),
    timeoutMs: z.number().int().positive().default(30000),
    hint: z.string().optional(),
    question: Id.optional(),
  }),
  /** Wait for the app to detect this connection mode. */
  z.object({
    type: z.literal("mode"),
    mode: Id,
    timeoutMs: z.number().int().positive().default(30000),
    hint: z.string().optional(),
    question: Id.optional(),
  }),
  /** A PC rumble test button, to feel the controller's vibration level. Never blocks. */
  z.object({ type: z.literal("rumble"), hint: z.string().optional() }),
]);
export type Verify = z.infer<typeof Verify>;

export const WalkthroughStep = z.object({
  /** What the user does / sees. May contain `{variable}` tokens. */
  text: z.string().min(1),
  /** Control ids to highlight; may contain `{variable}` tokens. */
  highlight: z.array(z.string().min(1)),
  action: StepAction,
  /** Stick direction for tilt steps. */
  direction: z.enum(["up", "down", "left", "right"]).optional(),
  /** Light the user should see during/after this step; null = no change / not relevant. */
  light: LightState.nullable(),
  /** How long the player shows this step (and how long to hold, for `hold`). */
  durationMs: z.number().int().positive(),
  confidence: Confidence.optional(),
  /** Shown as a heads-up on this step (e.g. "Home also opens Steam"). */
  warning: z.string().optional(),
  /** Live check for this step. */
  verify: Verify.optional(),
  /** Show the back mode switch in this position. */
  switchTo: z.enum(["ns", "bt", "dongle"]).optional(),
  /** Force a view; by default the player picks the view that holds the highlighted controls. */
  view: z.enum(["front", "back", "both"]).optional(),
});
export type WalkthroughStep = z.infer<typeof WalkthroughStep>;

/** A value the user picks before the walkthrough runs (e.g. which paddle). */
export const WalkthroughVariable = z.object({
  label: z.string().min(1),
  /** Control ids (or plain values) to choose from. */
  options: z.array(z.string().min(1)).min(1),
});

export const Walkthrough = z.object({
  id: Id,
  title: z.string().min(1),
  category: WalkthroughCategory,
  summary: z.string().min(1),
  /** State the controller must be in first. */
  requires: z.enum(["connected", "asleep", "wired", "any"]),
  variables: z.record(z.string(), WalkthroughVariable).optional(),
  steps: z.array(WalkthroughStep).min(1),
  /** What the user ends up with. */
  result: z.string().min(1),
  /** Optional value scale (e.g. vibration levels). */
  levels: z.array(z.string()).optional(),
  defaultLevel: z.string().optional(),
  warning: z.string().optional(),
  /** Spec §8 open question this depends on, in plain words. */
  openQuestion: z.string().optional(),
  /** "This didn't work?" — things to try, in order. */
  troubleshoot: z.array(z.string().min(1)).default([]),
  confidence: Confidence,
  /** Done on a real controller? Untested guides show a "tell us if it works" badge. */
  verified: Verified.default("untested"),
  sources: Sources,
});
export type Walkthrough = z.infer<typeof Walkthrough>;

// ---------- profile ----------

export const Battery = z.object({
  capacityMah: z.number().positive().nullable(),
  useTimeHours: z.tuple([z.number(), z.number()]).nullable(),
  chargeTimeHours: z.number().positive().nullable(),
  autoSleepMinutes: z.number().positive().nullable(),
  pairingTimeoutSeconds: z.number().positive().nullable(),
  facts: z.array(Fact),
});
export type Battery = z.infer<typeof Battery>;

export const Profile = z.object({
  schemaVersion: z.literal(1),
  id: Id,
  /** False = shown as "coming soon" in the picker. */
  available: z.boolean(),
  model: z.object({
    name: z.string().min(1),
    brand: z.string().min(1),
    shortName: z.string().min(1),
    tagline: z.string(),
    specDoc: z.string().min(1),
    fccId: z.string().optional(),
    /** What guides call the status light that `home-ring` light states describe. */
    statusLightName: z.string().min(1).default("Home ring"),
    /** Which drawing the art components use. */
    art: z.enum(["gp100ns", "gp100"]).default("gp100ns"),
    /** One line under the picker card (e.g. why it's untested). */
    pickerNote: z.string().optional(),
    /** The maker's own app, if the manual mentions one. The companion doesn't use it. */
    officialApp: z.object({ name: z.string().min(1), note: z.string().min(1) }).optional(),
  }),
  /** Has the profile as a whole been used with a real controller? */
  verified: Verified.default("untested"),
  connectionModes: z.array(ConnectionMode),
  controls: z.array(Control),
  lightCodes: z.array(LightCode),
  rgbModes: z.array(
    z.object({
      index: z.number().int().positive(),
      label: z.string().min(1),
      colorSelectable: z.boolean(),
      isDefault: z.boolean().default(false),
      confidence: Confidence,
    }),
  ),
  battery: Battery,
  hardwareFacts: z.array(Fact).default([]),
  walkthroughs: z.array(Walkthrough),
  /** Combos the app must never trigger; shown only as warnings. */
  dangerousCombos: z
    .array(z.object({ id: Id, label: z.string(), input: z.string(), why: z.string(), confidence: Confidence }))
    .default([]),
  /** Spec §8 open questions; `answer` is filled once the owner has checked. */
  openQuestions: z
    .array(
      z.object({
        id: Id,
        text: z.string().min(1),
        /** Quick answers the app offers as buttons. */
        choices: z.array(z.string().min(1)).default([]),
        answer: z.string().optional(),
        answeredOn: z.string().optional(),
      }),
    )
    .default([]),
  sources: z.record(z.string(), z.string()).default({}),
});
export type Profile = z.infer<typeof Profile>;

// ---------- validation ----------

export type ValidationResult =
  | { ok: true; profile: Profile }
  | { ok: false; errors: string[] };

/** Parses a profile and checks cross-references. Never throws. */
export function validateProfile(data: unknown): ValidationResult {
  const parsed = Profile.safeParse(data);
  if (!parsed.success) {
    return {
      ok: false,
      errors: parsed.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`),
    };
  }
  const p = parsed.data;
  const errors: string[] = [];

  const dupes = (ids: string[], what: string) => {
    const seen = new Set<string>();
    for (const id of ids) {
      if (seen.has(id)) errors.push(`duplicate ${what} id "${id}"`);
      seen.add(id);
    }
  };
  dupes(p.controls.map((c) => c.id), "control");
  dupes(p.connectionModes.map((m) => m.id), "connection mode");
  dupes(p.lightCodes.map((l) => l.id), "light code");
  dupes(p.walkthroughs.map((w) => w.id), "walkthrough");

  dupes(p.openQuestions.map((q) => q.id), "open question");

  const controlIds = new Set(p.controls.map((c) => c.id));
  const questionIds = new Set(p.openQuestions.map((q) => q.id));
  const modeIds = new Set(p.connectionModes.map((m) => m.id));
  const lightIds = new Set(p.lightCodes.map((l) => l.id));

  for (const c of p.controls) {
    if (c.kind === "paddle" && !c.paddle) errors.push(`control "${c.id}": paddle needs a paddle position`);
    if (c.kind !== "paddle" && c.paddle) errors.push(`control "${c.id}": only paddles have a paddle position`);
  }

  const checkLight = (where: string, l: LightState | null) => {
    if (l?.code && !lightIds.has(l.code)) errors.push(`${where}: unknown light code "${l.code}"`);
  };
  for (const m of p.connectionModes) {
    checkLight(`mode "${m.id}" pairingLight`, m.pairingLight);
    checkLight(`mode "${m.id}" connectedLight`, m.connectedLight);
  }

  for (const w of p.walkthroughs) {
    const vars = w.variables ?? {};
    for (const [name, v] of Object.entries(vars)) {
      for (const opt of v.options) {
        if (!controlIds.has(opt)) errors.push(`walkthrough "${w.id}" variable "${name}": unknown control "${opt}"`);
      }
    }
    w.steps.forEach((s, i) => {
      for (const h of s.highlight) {
        const token = /^\{(\w+)\}$/.exec(h);
        if (token) {
          if (!(token[1] in vars)) errors.push(`walkthrough "${w.id}" step ${i + 1}: unknown variable "${h}"`);
        } else if (!controlIds.has(h)) {
          errors.push(`walkthrough "${w.id}" step ${i + 1}: unknown control "${h}"`);
        }
      }
      for (const m of s.text.matchAll(/\{(\w+)\}/g)) {
        if (!(m[1] in vars)) errors.push(`walkthrough "${w.id}" step ${i + 1}: text uses unknown variable "{${m[1]}}"`);
      }
      checkLight(`walkthrough "${w.id}" step ${i + 1}`, s.light);
      const v = s.verify;
      if (v) {
        const where = `walkthrough "${w.id}" step ${i + 1} verify`;
        if ("control" in v && v.control !== "any") {
          const token = /^\{(\w+)\}$/.exec(v.control);
          if (token ? !(token[1] in vars) : !controlIds.has(v.control)) errors.push(`${where}: unknown control "${v.control}"`);
        }
        if ("question" in v && v.question && !questionIds.has(v.question)) errors.push(`${where}: unknown question "${v.question}"`);
        if (v.type === "mode" && !modeIds.has(v.mode)) errors.push(`${where}: unknown mode "${v.mode}"`);
      }
      if (s.action === "tilt" && !s.direction) errors.push(`walkthrough "${w.id}" step ${i + 1}: tilt needs a direction`);
    });
  }

  return errors.length ? { ok: false, errors } : { ok: true, profile: p };
}
