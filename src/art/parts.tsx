/**
 * Shared pieces of the controller art: props, the state context, one drawn
 * control (`Ctl`), sticks, shoulders, lit strips. The model drawings
 * (`ControllerArt.tsx` for the GP100 NS, `GP100Art.tsx` for the GP100) use them.
 */
import { createContext, useContext, type CSSProperties, type ReactNode } from "react";
import type { Profile } from "../profiles";
import type { LightColor, LightState } from "../profiles/schema";
import { lightLook } from "./light";
import type { DpadDir } from "./padMap";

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

export const W = 480;
export const H = 330;

export const BODY =
  "M150 36 C200 28 280 28 330 36 C380 40 418 56 432 90 C450 140 462 210 462 268 " +
  "C462 306 440 322 412 322 C385 322 368 306 352 288 C338 272 318 262 290 260 L190 260 " +
  "C162 262 142 272 128 288 C112 306 95 322 68 322 C40 322 18 306 18 268 C18 210 30 140 48 90 " +
  "C62 56 100 40 150 36 Z";

export const SHELL =
  "M150 47 C200 40 280 40 330 47 C372 51 404 66 416 96 C426 124 432 160 430 196 " +
  "C428 214 416 224 398 224 L82 224 C64 224 52 214 50 196 C48 160 54 124 64 96 C76 66 108 51 150 47 Z";

export interface ArtCtx {
  exists: Set<string>;
  hl: Set<string>;
  pu: Set<string>;
  pr: Set<string>;
  labelOf: (id: string) => string;
  onClick?: (id: string) => void;
  onHover?: (id: string | null) => void;
}

export const Ctx = createContext<ArtCtx | null>(null);

export function useArtCtx(p: ControllerArtProps) {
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
export function Ctl({ id, children }: { id: string; children: ReactNode }) {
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

export function rootClass(p: ControllerArtProps, view: string) {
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
export function Shoulders({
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

export function Screw({ x, y }: { x: number; y: number }) {
  return (
    <g className="screw">
      <circle cx={x} cy={y} r={5} />
      <path d={`M${x - 2.5} ${y} h5 M${x} ${y - 2.5} v5`} />
    </g>
  );
}

export function sector(cx: number, cy: number, r: number, a0: number, a1: number) {
  const rad = (a: number) => (a * Math.PI) / 180;
  const p = (a: number) => `${cx + r * Math.cos(rad(a))} ${cy + r * Math.sin(rad(a))}`;
  return `M${cx} ${cy} L${p(a0)} A${r} ${r} 0 0 1 ${p(a1)} Z`;
}

export function Stick({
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
export function Lit({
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

export const ringPath = (cx: number, cy: number, r: number) =>
  `M${cx - r} ${cy} A${r} ${r} 0 1 0 ${cx + r} ${cy} A${r} ${r} 0 1 0 ${cx - r} ${cy}`;

