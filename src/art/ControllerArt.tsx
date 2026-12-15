/**
 * GP100 NS controller art, drawn as React SVG from the owner's photos:
 * black body with a clear top shell, yellow stick caps, grey-white buttons,
 * a glowing ring round Home, RGB strips on the grips, 3 small keys on the
 * bottom edge (Screenshot · Settings · Macro), and on the back 4 paddles with
 * the mode switch between M3 and M4.
 *
 * Every control is a `<g data-control="<profile id>">`, so any page can
 * highlight, pulse or press it by its profile id. Only controls that exist in
 * the profile are drawn, and labels come from the profile.
 *
 *   <ControllerFront profile={p} highlight={["macro", "m1"]} pulse={["m1"]}
 *     light={{ target: "home-ring", colors: ["red"], pattern: "flash" }} />
 *   <ControllerBack profile={p} pulse={["m1"]} modeSwitch="dongle" />
 */
import { createContext, useContext, useId, type CSSProperties, type ReactNode } from "react";
import type { Profile } from "../profiles";
import type { LightColor, LightState } from "../profiles/schema";
import { lightLook, lightsByTarget } from "./light";
import type { DpadDir } from "./padMap";
import "./art.css";

export interface StickTilt {
  /** -1..1, right = positive. */
  x: number;
  /** -1..1, up = positive. */
  y: number;
}

export interface ControllerArtProps {
  profile: Profile;
  /** Control ids to outline (steady glow). */
  highlight?: readonly string[];
  /** Control ids to outline with a pulsing glow ("press this"). */
  pulse?: readonly string[];
  /** Control ids drawn pressed down. */
  pressed?: readonly string[];
  /** Fade every control that isn't highlighted, pulsed or pressed. */
  dimOthers?: boolean;
  /**
   * Light state(s), e.g. a walkthrough step's `light`. target home-ring → the
   * ring round Home; grip-rgb → the grip strips; all → both. Omitted/null = ring off.
   */
  light?: LightState | readonly LightState[] | null;
  /** What "mode-color" means (default red, the dongle colour). */
  modeColor?: LightColor;
  /** Face-button letters: Xbox (default) or Switch labels from the profile. */
  labels?: "xbox" | "ns";
  /** Live stick positions (tilt the caps). */
  sticks?: { left?: StickTilt; right?: StickTilt };
  /** Live trigger travel 0..1 (fills the trigger). */
  triggers?: { left?: number; right?: number };
  /** D-pad directions held. */
  dpad?: readonly DpadDir[];
  onControlClick?: (id: string) => void;
  onControlHover?: (id: string | null) => void;
  className?: string;
  /** Accessible name. */
  title?: string;
  style?: CSSProperties;
}

export interface ControllerBackProps extends ControllerArtProps {
  /** Mode-switch knob position; null/undefined = not known (knob drawn hollow in the middle). */
  modeSwitch?: "ns" | "bt" | "dongle" | null;
}

// ---------- shared geometry (viewBox 480 × 330) ----------

const W = 480;
const H = 330;

const BODY =
  "M150 36 C200 28 280 28 330 36 C380 40 418 56 432 90 C450 140 462 210 462 268 " +
  "C462 306 440 322 412 322 C385 322 368 306 352 288 C338 272 318 262 290 260 L190 260 " +
  "C162 262 142 272 128 288 C112 306 95 322 68 322 C40 322 18 306 18 268 C18 210 30 140 48 90 " +
  "C62 56 100 40 150 36 Z";

const SHELL =
  "M150 47 C200 40 280 40 330 47 C372 51 404 66 416 96 C426 124 432 160 430 196 " +
  "C428 214 416 224 398 224 L82 224 C64 224 52 214 50 196 C48 160 54 124 64 96 C76 66 108 51 150 47 Z";

interface ArtCtx {
  exists: Set<string>;
  hl: Set<string>;
  pu: Set<string>;
  pr: Set<string>;
  labelOf: (id: string) => string;
  onClick?: (id: string) => void;
  onHover?: (id: string | null) => void;
}

const Ctx = createContext<ArtCtx | null>(null);

function useArtCtx(p: ControllerArtProps) {
  const ctx: ArtCtx = {
    exists: new Set(p.profile.controls.map((c) => c.id)),
    hl: new Set(p.highlight ?? []),
    pu: new Set(p.pulse ?? []),
    pr: new Set(p.pressed ?? []),
    labelOf: (id) => p.profile.controls.find((c) => c.id === id)?.label ?? id,
    onClick: p.onControlClick,
    onHover: p.onControlHover,
  };
  const text = (id: string) => {
    const c = p.profile.controls.find((x) => x.id === id);
    if (!c) return id;
    return p.labels === "ns" && c.nsLabel ? c.nsLabel : c.short;
  };
  return { ctx, text, exists: ctx.exists };
}

/** One drawn control: applies state classes and wires events. Not drawn if the profile lacks it. */
function Ctl({ id, children }: { id: string; children: ReactNode }) {
  const c = useContext(Ctx)!;
  if (!c.exists.has(id)) return null;
  const cls = ["ctl", c.pr.has(id) && "is-pressed", c.hl.has(id) && "is-hl", c.pu.has(id) && "is-pulse"]
    .filter(Boolean)
    .join(" ");
  return (
    <g
      data-control={id}
      className={cls}
      onClick={c.onClick ? () => c.onClick!(id) : undefined}
      onMouseEnter={c.onHover ? () => c.onHover!(id) : undefined}
      onMouseLeave={c.onHover ? () => c.onHover!(null) : undefined}
    >
      <title>{c.labelOf(id)}</title>
      {children}
    </g>
  );
}

function rootClass(p: ControllerArtProps, view: string) {
  return [
    "pad-art",
    `pad-${view}`,
    p.dimOthers && ((p.highlight?.length ?? 0) > 0 || (p.pulse?.length ?? 0) > 0) && "dim",
    p.onControlClick && "is-clickable",
    p.className,
  ]
    .filter(Boolean)
    .join(" ");
}

/** Trigger + bumper on one side, as they peek over the top edge. `x` = centre. */
function Shoulders({
  side,
  x,
  value,
  uid,
  flip,
}: {
  side: "left" | "right";
  x: number;
  value: number;
  uid: string;
  /** Outer edge direction: -1 = outer is to the left. */
  flip: number;
}) {
  const t = side === "left" ? "lt" : "rt";
  const b = side === "left" ? "lb" : "rb";
  const tx = x - 36 + flip * 6;
  const clip = `${uid}-${t}`;
  const fillH = Math.max(0, Math.min(1, value)) * 38;
  return (
    <>
      <Ctl id={t}>
        <clipPath id={clip}>
          <rect x={tx} y={10} width={72} height={38} rx={14} />
        </clipPath>
        <rect className="ctl-shape trig" x={tx} y={10} width={72} height={38} rx={14} />
        <rect className="trig-fill" x={tx} y={10} width={72} height={fillH} clipPath={`url(#${clip})`} />
      </Ctl>
      <Ctl id={b}>
        <path
          className="ctl-shape bumper"
          d={
            flip < 0
              ? `M${x - 64} 50 C${x - 58} 34 ${x - 30} 26 ${x + 52} 26 C${x + 60} 26 ${x + 62} 30 ${x + 60} 36 L${x + 56} 46 Z`
              : `M${x + 64} 50 C${x + 58} 34 ${x + 30} 26 ${x - 52} 26 C${x - 60} 26 ${x - 62} 30 ${x - 60} 36 L${x - 56} 46 Z`
          }
        />
      </Ctl>
    </>
  );
}

function Screw({ x, y }: { x: number; y: number }) {
  return (
    <g className="screw">
      <circle cx={x} cy={y} r={5} />
      <path d={`M${x - 2.5} ${y} h5 M${x} ${y - 2.5} v5`} />
    </g>
  );
}

function sector(cx: number, cy: number, r: number, a0: number, a1: number) {
  const rad = (a: number) => (a * Math.PI) / 180;
  const p = (a: number) => `${cx + r * Math.cos(rad(a))} ${cy + r * Math.sin(rad(a))}`;
  return `M${cx} ${cy} L${p(a0)} A${r} ${r} 0 0 1 ${p(a1)} Z`;
}

function Stick({
  id,
  cx,
  cy,
  tilt,
}: {
  id: string;
  cx: number;
  cy: number;
  tilt?: StickTilt;
}) {
  const dx = (tilt?.x ?? 0) * 9;
  const dy = -(tilt?.y ?? 0) * 9;
  return (
    <Ctl id={id}>
      <circle className="well" cx={cx} cy={cy} r={35} />
      <circle className="well-ring" cx={cx} cy={cy} r={35} />
      <g transform={`translate(${dx.toFixed(2)} ${dy.toFixed(2)})`}>
        <circle className="ctl-shape stick-cap" cx={cx} cy={cy} r={24} />
        <circle className="stick-dish" cx={cx} cy={cy} r={16} />
      </g>
    </Ctl>
  );
}

/** A lit element: off-state stroke underneath, coloured animated stroke on top. */
function Lit({
  d,
  light,
  modeColor,
  width,
  fallback,
}: {
  d: string;
  light: LightState | null;
  modeColor?: LightColor;
  width: number;
  /** Class used when there's no light state (e.g. the default strip gradient). */
  fallback?: string;
}) {
  const look = lightLook(light, modeColor);
  return (
    <g className="lit">
      <path className="lit-off" d={d} strokeWidth={width} />
      {look.on ? (
        <g className={`lit-on ${look.className}`} style={look.style}>
          <path d={d} strokeWidth={width} />
        </g>
      ) : (
        fallback && <path className={fallback} d={d} strokeWidth={width} />
      )}
    </g>
  );
}

const ringPath = (cx: number, cy: number, r: number) =>
  `M${cx - r} ${cy} A${r} ${r} 0 1 0 ${cx + r} ${cy} A${r} ${r} 0 1 0 ${cx - r} ${cy}`;

// ---------- front ----------

export function ControllerFront(p: ControllerArtProps) {
  const uid = useId().replace(/:/g, "");
  const { ctx, text, exists } = useArtCtx(p);
  const { ring, grip } = lightsByTarget(p.light);
  const dirs = new Set(p.dpad ?? []);
  const face = (id: string, cx: number, cy: number) => (
    <Ctl id={id} key={id}>
      <circle className="ctl-shape btn" cx={cx} cy={cy} r={12.5} />
      <text className="ctl-text" x={cx} y={cy + 0.5}>
        {text(id)}
      </text>
    </Ctl>
  );
  const smallKey = (id: string, cx: number, icon: ReactNode) => (
    <Ctl id={id} key={id}>
      <path
        className="ctl-shape btn"
        d={`M${cx - 13} 231 L${cx + 13} 231 Q${cx + 15} 231 ${cx + 14} 234 L${cx + 12} 243 Q${cx + 11} 246 ${cx + 8} 246 L${cx - 8} 246 Q${cx - 11} 246 ${cx - 12} 243 L${cx - 14} 234 Q${cx - 15} 231 ${cx - 13} 231 Z`}
      />
      <g className="icon">{icon}</g>
    </Ctl>
  );

  return (
    <Ctx.Provider value={ctx}>
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className={rootClass(p, "front")}
      role="img"
      aria-label={p.title ?? `${p.profile.model.name}, front`}
      style={p.style}
    >
      <Shoulders side="left" x={128} value={p.triggers?.left ?? 0} uid={uid} flip={-1} />
      <Shoulders side="right" x={352} value={p.triggers?.right ?? 0} uid={uid} flip={1} />

      <path className="body" d={BODY} />
      <path className="shell" d={SHELL} />

      {exists.has("rgb-strips") && (
        <Ctl id="rgb-strips">
          <path className="ctl-shape strip-hit" d="M55 100 C45 130 39 165 39 204 M425 100 C435 130 441 165 441 204" />
          <Lit d="M55 100 C45 130 39 165 39 204" light={grip} modeColor={p.modeColor} width={5} fallback="strip-idle" />
          <Lit d="M425 100 C435 130 441 165 441 204" light={grip} modeColor={p.modeColor} width={5} fallback="strip-idle" />
        </Ctl>
      )}

      <Screw x={176} y={70} />
      <Screw x={304} y={70} />
      <Screw x={82} y={172} />
      <Screw x={398} y={172} />
      <Screw x={243} y={200} />

      <Stick id="ls" cx={128} cy={110} tilt={p.sticks?.left} />
      <Stick id="rs" cx={298} cy={176} tilt={p.sticks?.right} />

      <Ctl id="dpad">
        <circle className="ctl-shape btn" cx={186} cy={176} r={30} />
        {(
          [
            ["up", -135, -45],
            ["right", -45, 45],
            ["down", 45, 135],
            ["left", 135, 225],
          ] as const
        ).map(([d, a0, a1]) => (
          <path key={d} className={`dpad-dir${dirs.has(d) ? " is-on" : ""}`} d={sector(186, 176, 29, a0, a1)} />
        ))}
        <path
          className="dpad-cross"
          d="M178 152 h16 v16 h16 v16 h-16 v16 h-16 v-16 h-16 v-16 h16 Z"
        />
        <path className="dpad-arrow" d="M186 156 l-4 6 h8 Z M186 196 l-4 -6 h8 Z M166 176 l6 -4 v8 Z M206 176 l-6 -4 v8 Z" />
      </Ctl>

      {face("y", 362, 84)}
      {face("x", 336, 110)}
      {face("b", 388, 110)}
      {face("a", 362, 136)}

      <Ctl id="view">
        <rect className="ctl-shape btn" x={193} y={110} width={24} height={12} rx={6} />
        <text className="ctl-text small" x={205} y={116.5}>
          {text("view")}
        </text>
      </Ctl>
      <Ctl id="menu">
        <rect className="ctl-shape btn" x={263} y={110} width={24} height={12} rx={6} />
        <text className="ctl-text small" x={275} y={116.5}>
          {text("menu")}
        </text>
      </Ctl>

      <Ctl id="home">
        <Lit d={ringPath(240, 82, 15)} light={ring} modeColor={p.modeColor} width={4} />
        <circle className="ctl-shape home-btn" cx={240} cy={82} r={10.5} />
        <path className="home-logo" d="M240 76 L246 87 H234 Z M240 80.5 L243 85.5 H237 Z" />
      </Ctl>

      {smallKey("screenshot", 210, <rect x={205.5} y={235} width={9} height={7} rx={2} />)}
      {smallKey("settings", 240, <circle cx={240} cy={238.5} r={3.6} strokeDasharray="1.6 1.2" strokeWidth={2.2} />)}
      {smallKey(
        "macro",
        270,
        <path d="M270 233.5 L275 238.5 L270 243.5 L265 238.5 Z M268 238.5 L270 236.5 L272 238.5" />,
      )}
    </svg>
    </Ctx.Provider>
  );
}

// ---------- back (seen from behind: the player's left is on the right) ----------

export function ControllerBack(p: ControllerBackProps) {
  const uid = useId().replace(/:/g, "");
  const { ctx, text, exists } = useArtCtx(p);
  const clipId = `${uid}-body`;
  const patId = `${uid}-grip`;

  /** Paddle at (cx, cy), rotated by `rot`. Outer paddles are taller, inner ones pentagons. */
  const paddle = (id: string, cx: number, cy: number, rot: number, outer: boolean) => {
    const d = outer
      ? `M${cx - 15} ${cy - 17} H${cx + 15} Q${cx + 18} ${cy - 17} ${cx + 18} ${cy - 13} V${cy + 13} Q${cx + 18} ${cy + 18} ${cx + 13} ${cy + 18} H${cx - 13} Q${cx - 18} ${cy + 18} ${cx - 18} ${cy + 13} V${cy - 13} Q${cx - 18} ${cy - 17} ${cx - 15} ${cy - 17} Z`
      : `M${cx - 12} ${cy - 16} H${cx + 12} Q${cx + 16} ${cy - 16} ${cx + 16} ${cy - 12} V${cy + 8} L${cx + 6} ${cy + 17} H${cx - 6} L${cx - 16} ${cy + 8} V${cy - 12} Q${cx - 16} ${cy - 16} ${cx - 12} ${cy - 16} Z`;
    return (
      <Ctl id={id} key={id}>
        <g transform={`rotate(${rot} ${cx} ${cy}) translate(${cx} ${cy}) scale(1.25) translate(${-cx} ${-cy})`}>
          <path className="ctl-shape btn paddle" d={d} />
          <text className="ctl-text" x={cx} y={cy + 0.5}>
            {text(id)}
          </text>
        </g>
      </Ctl>
    );
  };

  const knobX = { ns: 226, bt: 240, dongle: 254 } as const;
  const knob = p.modeSwitch ? knobX[p.modeSwitch] : null;

  /** Trigger-stop slider; seen from the back, the right-hand one is on the left. */
  const stopSwitch = (id: string, cx: number) => (
    <Ctl id={id} key={id}>
      <rect className="ctl-shape slot" x={cx - 17} y={78} width={34} height={13} rx={6.5} />
      <rect className="knob" x={cx - 15} y={80} width={13} height={9} rx={4.5} />
    </Ctl>
  );

  return (
    <Ctx.Provider value={ctx}>
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className={rootClass(p, "back")}
      role="img"
      aria-label={p.title ?? `${p.profile.model.name}, back (seen from behind)`}
      style={p.style}
    >
      <defs>
        <clipPath id={clipId}>
          <path d={BODY} />
        </clipPath>
        <pattern id={patId} width={5} height={5} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <circle className="grip-dot" cx={2.5} cy={2.5} r={1} />
        </pattern>
      </defs>

      {/* Seen from behind, the right-hand shoulders are on the left. */}
      <Shoulders side="right" x={128} value={p.triggers?.right ?? 0} uid={uid} flip={-1} />
      <Shoulders side="left" x={352} value={p.triggers?.left ?? 0} uid={uid} flip={1} />

      <path className="body" d={BODY} />
      <g clipPath={`url(#${clipId})`}>
        <ellipse className="grip" cx={70} cy={235} rx={70} ry={120} transform="rotate(14 70 235)" fill={`url(#${patId})`} />
        <ellipse className="grip" cx={410} cy={235} rx={70} ry={120} transform="rotate(-14 410 235)" fill={`url(#${patId})`} />
      </g>
      <path className="back-plate" d="M150 58 C200 52 280 52 330 58 C352 64 360 80 360 100 V122 H120 V100 C120 80 128 64 150 58 Z" />
      <text className="back-label" x={240} y={72}>
        {p.profile.model.name}
      </text>
      <text className="back-label tiny" x={240} y={84}>
        FCC ID {p.profile.model.fccId ?? ""}
      </text>

      {stopSwitch("trigger-stop-right", 176)}
      {stopSwitch("trigger-stop-left", 304)}

      {paddle("m2", 130, 170, -14, true)}
      {paddle("m4", 186, 174, 0, false)}
      {paddle("m3", 294, 174, 0, false)}
      {paddle("m1", 350, 170, 14, true)}

      {exists.has("mode-switch") && (
        <Ctl id="mode-switch">
          <rect className="ctl-shape slot" x={218} y={158} width={44} height={14} rx={7} />
          {knob !== null ? (
            <rect className="knob" x={knob - 7} y={160} width={14} height={10} rx={5} />
          ) : (
            <rect className="knob unknown" x={233} y={160} width={14} height={10} rx={5} />
          )}
          <text className="back-label tiny" x={226} y={181}>
            NS
          </text>
          <text className="back-label tiny" x={240} y={181}>
            BT
          </text>
          <text className="back-label tiny" x={254} y={181}>
            2.4G
          </text>
        </Ctl>
      )}

      <g className="pogo">
        {[231, 237, 243, 249].map((x) => (
          <circle key={x} cx={x} cy={204} r={2.2} />
        ))}
      </g>
      <Ctl id="reset-hole">
        <circle className="ctl-shape hole" cx={266} cy={204} r={3} />
      </Ctl>
      <circle className="screw-hole" cx={46} cy={290} r={3.5} />
      <circle className="screw-hole" cx={434} cy={290} r={3.5} />
    </svg>
    </Ctx.Provider>
  );
}

/** Front and back side by side. */
export function ControllerArt(p: ControllerBackProps & { showBack?: boolean }) {
  return (
    <div className="pad-art-pair">
      <ControllerFront {...p} />
      {p.showBack !== false && <ControllerBack {...p} />}
    </div>
  );
}
