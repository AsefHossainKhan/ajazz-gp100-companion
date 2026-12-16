/**
 * "Report a problem": a prefilled GitHub new-issue link. It carries only the
 * app version, controller model, connection mode and Windows version, and the
 * user sees the exact text before anything opens.
 */
import { REPO_URL } from "./meta";

export interface ReportInfo {
  appVersion: string;
  model: string;
  connection: string;
  windows: string;
}

export function reportBody(i: ReportInfo): string {
  return [
    "**What happened?**",
    "",
    "",
    "**What did you expect?**",
    "",
    "",
    "**Steps to reproduce**",
    "1. ",
    "",
    "---",
    `- App version: ${i.appVersion}`,
    `- Controller: ${i.model}`,
    `- Connection: ${i.connection}`,
    `- Windows: ${i.windows}`,
  ].join("\n");
}

export function reportUrl(i: ReportInfo, title = ""): string {
  const q = new URLSearchParams({ title, body: reportBody(i) });
  return `${REPO_URL}/issues/new?${q.toString()}`;
}

export interface GuideCheckInfo {
  /** Guide title as shown in the app. */
  guide: string;
  guideId: string;
  /** Controller model, e.g. "GP100 NS". */
  model: string;
  appVersion: string;
}

/** Body of a "did this guide work on your controller?" issue. No personal data: guide, model, app version only. */
export function guideCheckBody(i: GuideCheckInfo): string {
  return [
    "**Did the guide work on your controller?** (yes / no / partly)",
    "",
    "",
    "**Anything different from what the guide says?** (lights, timings, buttons)",
    "",
    "",
    "---",
    `- Guide: ${i.guide} (\`${i.guideId}\`)`,
    `- Controller: ${i.model}`,
    `- App version: ${i.appVersion}`,
  ].join("\n");
}

export function guideCheckUrl(i: GuideCheckInfo): string {
  const q = new URLSearchParams({ title: `Guide check: ${i.guide} (${i.model})`, body: guideCheckBody(i) });
  return `${REPO_URL}/issues/new?${q.toString()}`;
}
