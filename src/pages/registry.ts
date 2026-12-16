import type { WalkthroughCategory } from "../profiles/schema";

export type PageId =
  | "tester" | "paddles" | "lighting" | "vibration" | "turbo"
  | "modes" | "calibration" | "power" | "setup" | "settings" | "about";

export interface PageDef {
  id: PageId;
  label: string;
  /** One-line description shown in the page header. */
  blurb: string;
  /** Walkthrough categories this page will play (step 5). */
  categories: WalkthroughCategory[];
  /** PLAN.md step that builds this page out. */
  plannedStep: number;
}

export const pages: PageDef[] = [
  { id: "tester", label: "Tester", blurb: "Live buttons, sticks, triggers and rumble test.", categories: [], plannedStep: 4 },
  { id: "paddles", label: "Paddles & Macros", blurb: "Record a button or macro onto a back paddle.", categories: ["paddles"], plannedStep: 5 },
  { id: "lighting", label: "Lighting", blurb: "RGB effect, colour and brightness.", categories: ["lighting"], plannedStep: 5 },
  { id: "vibration", label: "Vibration", blurb: "Set rumble strength on the controller.", categories: ["vibration"], plannedStep: 5 },
  { id: "turbo", label: "Turbo", blurb: "Rapid fire per button, and its speed.", categories: ["turbo"], plannedStep: 5 },
  { id: "modes", label: "Modes & Pairing", blurb: "Dongle, Bluetooth, Switch and wired modes.", categories: ["modes"], plannedStep: 5 },
  { id: "calibration", label: "Calibration & Lock", blurb: "Calibrate sticks, triggers and motion; lock it for travel.", categories: ["calibration", "lock"], plannedStep: 5 },
  { id: "power", label: "Sleep & Reset", blurb: "Turn it off, wake it up, or reset it.", categories: ["power"], plannedStep: 5 },
  { id: "setup", label: "My Setup", blurb: "A local record of what you set on the controller.", categories: [], plannedStep: 5 },
  { id: "settings", label: "Settings", blurb: "Theme, update check and resetting the app.", categories: [], plannedStep: 6 },
  { id: "about", label: "About & Help", blurb: "Version, questions, reporting a problem and controller facts.", categories: [], plannedStep: 6 },
];
