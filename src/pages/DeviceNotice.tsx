/**
 * Controller messages shared by every page: the slot picker when several
 * XInput pads are connected, and one message per "not working" situation
 * (asleep, other mode, unknown pad, device layer failure, browser preview).
 */
import type { ReactNode } from "react";
import type { Profile } from "../profiles";
import { padSlots, situation, type Controller, type Situation } from "../device";

export function SlotPicker({ controller }: { controller: Controller }) {
  const { state, setSlot } = controller;
  const slots = padSlots(state);
  if (slots.length < 2) return null;
  return (
    <div className="notice notice-info" role="group" aria-labelledby="slot-picker-title">
      <h2 id="slot-picker-title" className="notice-title">
        {slots.length} controllers are connected
      </h2>
      <p>
        The app shows one at a time. Pick the GP100; if you're not sure which is which, press a button on it and see if
        the art lights up. Windows numbers controllers in the order they connected.
      </p>
      <div className="choice-row">
        {slots.map((s) => (
          <button
            key={s}
            type="button"
            className="choice"
            aria-pressed={state.slot === s}
            onClick={() => void setSlot(s).catch(() => {})}
          >
            Controller {s + 1}
            {state.slot === s ? " (shown)" : ""}
          </button>
        ))}
        {state.preferredSlot !== null && (
          <button type="button" className="btn btn-link" onClick={() => void setSlot(null).catch(() => {})}>
            Choose automatically
          </button>
        )}
      </div>
    </div>
  );
}

interface NoticeProps {
  profile: Profile;
  controller: Controller;
  /** Compact = guide pages: only what blocks the live checks; the pill covers asleep/none. */
  compact?: boolean;
}

/** The message for the current situation, or null when there's nothing to say. */
export function SituationNotice({ profile, controller, compact }: NoticeProps) {
  const s = situation(profile.connectionModes, controller.state, controller.detection, controller.health);
  const msg = messageFor(s, profile);
  if (!msg) return null;
  if (compact && !["failed", "other-mode", "unknown-gamepad", "browser"].includes(s.kind)) return null;
  return (
    <div className={`notice ${s.kind === "failed" ? "notice-error" : "notice-info"}${compact ? " notice-compact" : ""}`} role={s.kind === "failed" ? "alert" : "status"}>
      <h2 className="notice-title">{msg.title}</h2>
      <p>{msg.body}</p>
      {s.kind === "failed" && (
        <details>
          <summary>Details</summary>
          <code>{s.message}</code>
        </details>
      )}
      {(s.kind === "none" || s.kind === "asleep" || s.kind === "unknown-gamepad" || s.kind === "other-mode") && !compact && (
        <button type="button" className="btn" onClick={controller.refresh}>
          Look again
        </button>
      )}
    </div>
  );
}

function messageFor(s: Situation, profile: Profile): { title: string; body: ReactNode } | null {
  const name = profile.model.shortName;
  const xinput = profile.connectionModes.find((m) => m.id === "wired-xinput");
  switch (s.kind) {
    case "connected":
      if (s.mode) return null;
      if (profile.connectionModes.some((m) => m.detectable === false))
        return {
          title: "Connected as an XInput controller",
          body: (
            <>
              The app can't tell a {name} from other GP100-family pads by its connection, so it trusts the model you
              picked. If this isn't a {name}, use <strong>Change controller</strong>.
            </>
          ),
        };
      return {
            title: "Connected, mode not recognised",
            body: (
              <>
                A controller is connected, but its connection doesn't look like a {name} on the receiver, cable or
                Bluetooth. Everything still works if it is your {name}; if it isn't, pick the right one above or
                unplug the other pad.
              </>
            ),
      };
    case "browser":
      return {
        title: "Open the desktop app",
        body: <>This preview runs in a browser, which can't read controllers. Live checks work in the desktop app.</>,
      };
    case "failed":
      return {
        title: "The controller reader stopped",
        body: (
          <>
            Something went wrong inside the app, not with your controller. Close the app and open it again. If it keeps
            happening, use <strong>Report a problem</strong> on the About &amp; Help page.
          </>
        ),
      };
    case "starting":
      return { title: "Looking for your controller…", body: <>This takes a second.</> };
    case "asleep":
      return {
        title: "Your controller is asleep",
        body: (
          <>
            The receiver is plugged in but the controller isn't linked. <strong>Tap Home to wake it.</strong> (It sleeps
            by itself after {profile.battery.autoSleepMinutes ?? 5} minutes idle. Home also opens Steam, if Steam is
            running.)
          </>
        ),
      };
    case "other-mode":
      return {
        title: `Connected in ${s.mode.label}`,
        body:
          s.mode.api === "vendor-hid" ? (
            <>
              The receiver is in its update mode, which happens when the controller is on the cable. Unplug the cable,
              or use the cable on its own without the receiver.
            </>
          ) : (
            <>
              The app reads controllers through XInput, so it can't show this mode.{" "}
              {xinput?.connectedLight ? (
                <>Hold − and + together for 3 s until the {profile.model.statusLightName} turns red (X-INPUT).</>
              ) : (
                <>Switch the controller to X-INPUT.</>
              )}
            </>
          ),
      };
    case "unknown-gamepad":
      return {
        title: "A controller we don't recognise",
        body: (
          <>
            Windows sees {s.device.product ? <strong>{s.device.product}</strong> : "a gamepad"}
            {s.device.vid && s.device.pid && (
              <>
                {" "}
                (<code>
                  {s.device.vid}:{s.device.pid}
                </code>
                )
              </>
            )}
            , but not as an XInput controller. If it's your {name}, it may be in D-INPUT or Switch mode: hold − and +
            together for 3 s to change mode.
          </>
        ),
      };
    case "none":
      return {
        title: "No controller found",
        body: (
          <>
            Plug in the 2.4G receiver and tap <strong>Home</strong>, or connect the USB-C cable. Bluetooth works too,
            after pairing in Windows.
          </>
        ),
      };
  }
}
