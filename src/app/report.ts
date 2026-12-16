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
