/**
 * AJAZZ GP100 (plain) controller art: original SVG, drawn for layout only
 * from public product photos (no images or logos copied). It differs from the
 * GP100 NS: an inset face panel instead of a clear shell, a top row of three
 * pill keys (− · HOME · +) with no ring round HOME, a cross D-pad, a column of
 * small status lights and a round M key in the centre, and RGB stripes running
 * down the inner edge of each grip. On the back: two hexagonal back keys
 * (M1 under the left hand), two upright trigger switches and the mode switch
 * in the middle.
 *
 * Same API as the NS art (`highlight`, `pulse`, `pressed`, `dimOthers`,
 * `light`, `modeSwitch`, `labels`, live `sticks`/`triggers`/`dpad`). A
 * `home-ring` light state lights the status lights.
 */
import { useId } from "react";
import { lightsByTarget } from "./light";
import {
  Ctl, Ctx, H, Lit, Shoulders, Stick, W, rootClass, useArtCtx,
  type ControllerArtProps, type ControllerBackProps,
} from "./parts";

const BODY =
  "M140 38 C200 30 280 30 340 38 C392 44 424 60 438 96 C452 136 466 200 466 262 " +
  "C466 304 444 322 414 322 C390 322 374 310 360 292 L338 262 C326 250 312 244 292 244 L188 244 " +
  "C168 244 154 250 142 262 L120 292 C106 310 90 322 66 322 C36 322 14 304 14 262 " +
  "C14 200 28 136 42 96 C56 60 88 44 140 38 Z";

/** Inset face panel. */
const PANEL =
  "M128 52 C190 45 290 45 352 52 C386 56 402 70 406 96 L412 150 C414 178 404 194 382 204 " +
  "L344 226 C334 232 322 234 308 234 L172 234 C158 234 146 232 136 226 L98 204 " +
  "C76 194 66 178 68 150 L74 96 C78 70 94 56 128 52 Z";

const STRIP_L = "M88 112 C80 150 76 190 80 236";
const STRIP_R = "M392 112 C400 150 404 190 400 236";

const LED_YS = [146, 154, 162, 170];

export function GP100Front(p: ControllerArtProps) {
  const uid = useId().replace(/:/g, "");
  const { ctx, text, exists } = useArtCtx(p);
  const { ring, grip } = lightsByTarget(p.light);
  const dirs = new Set(p.dpad ?? []);

  const face = (id: string, cx: number, cy: number) => (
    <Ctl id={id} key={id}>
      <circle className="ctl-shape btn" cx={cx} cy={cy} r={11.5} />
      <text className="ctl-text" x={cx} y={cy + 0.5}>
        {text(id)}
      </text>
    </Ctl>
  );
  const pill = (id: string, cx: number, w: number, label: string) => (
    <Ctl id={id} key={id}>
      <rect className="ctl-shape btn" x={cx - w / 2} y={72} width={w} height={12} rx={6} />
      <text className="ctl-text small" x={cx} y={78.5}>
        {label}
      </text>
    </Ctl>
  );

  // Cross D-pad centred on (184, 170); each arm lights on its own.
  const dx = 184;
  const dy = 170;
  const arm = 11;
  const len = 26;
  const cross =
    `M${dx - arm} ${dy - len} h${arm * 2} v${len - arm} h${len - arm} v${arm * 2} h${-(len - arm)} ` +
    `v${len - arm} h${-arm * 2} v${-(len - arm)} h${-(len - arm)} v${-arm * 2} h${len - arm} Z`;
  const arms = {
    up: { x: dx - arm, y: dy - len, w: arm * 2, h: len - arm },
    down: { x: dx - arm, y: dy + arm, w: arm * 2, h: len - arm },
    left: { x: dx - len, y: dy - arm, w: len - arm, h: arm * 2 },
    right: { x: dx + arm, y: dy - arm, w: len - arm, h: arm * 2 },
  } as const;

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
        <path className="shell" d={PANEL} />

        {exists.has("rgb-strips") && (
          <Ctl id="rgb-strips">
            <path className="ctl-shape strip-hit" d={`${STRIP_L} ${STRIP_R}`} />
            <Lit d={STRIP_L} light={grip} modeColor={p.modeColor} width={5} fallback="strip-idle" />
            <Lit d={STRIP_R} light={grip} modeColor={p.modeColor} width={5} fallback="strip-idle" />
          </Ctl>
        )}

        <Stick id="ls" cx={128} cy={106} tilt={p.sticks?.left} />
        <Stick id="rs" cx={296} cy={170} tilt={p.sticks?.right} />

        <Ctl id="dpad">
          <path className="ctl-shape btn" d={cross} />
          {(Object.keys(arms) as (keyof typeof arms)[]).map((d) => {
            const a = arms[d];
            return <rect key={d} className={`dpad-dir${dirs.has(d) ? " is-on" : ""}`} x={a.x} y={a.y} width={a.w} height={a.h} />;
          })}
          <path
            className="dpad-arrow"
            d={`M${dx} ${dy - 21} l-4 6 h8 Z M${dx} ${dy + 21} l-4 -6 h8 Z M${dx - 21} ${dy} l6 -4 v8 Z M${dx + 21} ${dy} l-6 -4 v8 Z`}
          />
        </Ctl>

        {face("y", 362, 84)}
        {face("x", 338, 108)}
        {face("b", 386, 108)}
        {face("a", 362, 132)}

        {pill("view", 206, 22, text("view"))}
        {pill("home", 240, 34, "")}
        {pill("menu", 274, 22, text("menu"))}

        {exists.has("status-lights") ? (
          <Ctl id="status-lights">
            {LED_YS.map((y) => (
              <Lit key={y} d={`M235 ${y} H245`} light={ring} modeColor={p.modeColor} width={3} />
            ))}
          </Ctl>
        ) : (
          <g>
            {LED_YS.map((y) => (
              <Lit key={y} d={`M235 ${y} H245`} light={ring} modeColor={p.modeColor} width={3} />
            ))}
          </g>
        )}

        <Ctl id="m">
          <circle className="ctl-shape btn" cx={240} cy={194} r={9} />
          <text className="ctl-text small" x={240} y={194.5}>
            {text("m")}
          </text>
        </Ctl>
      </svg>
    </Ctx.Provider>
  );
}

/** Back, seen from behind (the player's left is on the right). */
export function GP100Back(p: ControllerBackProps) {
  const uid = useId().replace(/:/g, "");
  const { ctx, text, exists } = useArtCtx(p);
  const clipId = `${uid}-body`;
  const patId = `${uid}-grip`;

  /** Hexagonal back key centred on (cx, cy). */
  const backKey = (id: string, cx: number, cy: number) => {
    const r = 19;
    const pts = Array.from({ length: 6 }, (_, i) => {
      const a = (Math.PI / 3) * i + Math.PI / 6;
      return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
    }).join(" ");
    return (
      <Ctl id={id} key={id}>
        <polygon className="ctl-shape btn paddle" points={pts} />
        <text className="ctl-text" x={cx} y={cy + 0.5}>
          {text(id)}
        </text>
      </Ctl>
    );
  };

  /** Upright trigger switch; seen from the back, the right-hand one is on the left. */
  const trigSwitch = (id: string, cx: number) => (
    <Ctl id={id} key={id}>
      <rect className="ctl-shape slot" x={cx - 6} y={112} width={12} height={26} rx={6} />
      <rect className="knob" x={cx - 4} y={114} width={8} height={10} rx={4} />
    </Ctl>
  );

  const knobX = { ns: 228, bt: 240, dongle: 252 } as const;
  const knob = p.modeSwitch ? knobX[p.modeSwitch] : null;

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

        <Shoulders side="right" x={128} value={p.triggers?.right ?? 0} uid={uid} flip={-1} />
        <Shoulders side="left" x={352} value={p.triggers?.left ?? 0} uid={uid} flip={1} />

        <path className="body" d={BODY} />
        <g clipPath={`url(#${clipId})`}>
          <ellipse className="grip" cx={66} cy={250} rx={66} ry={110} transform="rotate(14 66 250)" fill={`url(#${patId})`} />
          <ellipse className="grip" cx={414} cy={250} rx={66} ry={110} transform="rotate(-14 414 250)" fill={`url(#${patId})`} />
        </g>
        <rect className="back-plate" x={196} y={62} width={88} height={34} rx={4} />
        <text className="back-label" x={240} y={79}>
          {p.profile.model.name}
        </text>

        {trigSwitch("trigger-stop-right", 206)}
        {trigSwitch("trigger-stop-left", 274)}

        {backKey("m2", 150, 182)}
        {backKey("m1", 330, 182)}

        {exists.has("mode-switch") && (
          <Ctl id="mode-switch">
            <rect className="ctl-shape slot" x={220} y={176} width={40} height={14} rx={7} />
            {knob !== null ? (
              <rect className="knob" x={knob - 7} y={178} width={14} height={10} rx={5} />
            ) : (
              <rect className="knob unknown" x={233} y={178} width={14} height={10} rx={5} />
            )}
            <text className="back-label tiny" x={228} y={198}>
              NS
            </text>
            <text className="back-label tiny" x={240} y={198}>
              BT
            </text>
            <text className="back-label tiny" x={252} y={198}>
              2.4G
            </text>
          </Ctl>
        )}

        <Ctl id="reset-hole">
          <circle className="ctl-shape hole" cx={240} cy={212} r={3} />
        </Ctl>
      </svg>
    </Ctx.Provider>
  );
}
