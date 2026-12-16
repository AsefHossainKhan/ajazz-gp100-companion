import { describe, expect, it } from "vitest";
import { appKeys, parseSettings } from "./settings";
import { compareVersions, parseVersion, pickLatest, updateToShow } from "./updates";
import { guideCheckBody, guideCheckUrl, reportBody, reportUrl } from "./report";

describe("versions", () => {
  it("parses semver with v and pre-release", () => {
    expect(parseVersion("v0.1.0-alpha.1")).toEqual({ core: [0, 1, 0], pre: ["alpha", 1] });
    expect(parseVersion("nope")).toBeNull();
  });
  it("orders by semver precedence", () => {
    const sorted = ["1.0.0", "0.1.0", "0.1.0-alpha.2", "0.1.0-alpha.1", "0.1.0-beta", "0.1.0-alpha.10", "0.2.0-alpha.1"].sort(compareVersions);
    expect(sorted).toEqual(["0.1.0-alpha.1", "0.1.0-alpha.2", "0.1.0-alpha.10", "0.1.0-beta", "0.1.0", "0.2.0-alpha.1", "1.0.0"]);
    expect(compareVersions("v1.2.3", "1.2.3")).toBe(0);
  });
});

describe("pickLatest", () => {
  const list = [
    { tag_name: "v0.1.0-alpha.1", html_url: "https://github.com/x/y/releases/tag/v0.1.0-alpha.1", prerelease: true },
    { tag_name: "v0.1.0-alpha.2", html_url: "https://github.com/x/y/releases/tag/v0.1.0-alpha.2", prerelease: true },
    { tag_name: "v0.0.9", html_url: "https://github.com/x/y/releases/tag/v0.0.9" },
    { tag_name: "v9.9.9", draft: true },
    { tag_name: "junk" },
  ];
  it("includes pre-releases when running one", () => {
    expect(pickLatest(list, "0.1.0-alpha.1")?.version).toBe("0.1.0-alpha.2");
  });
  it("skips pre-releases when running a release", () => {
    expect(pickLatest(list, "0.0.9")?.version).toBe("0.0.9");
  });
  it("only shows newer, undismissed versions", () => {
    const latest = { version: "0.1.0-alpha.2", url: "u" };
    expect(updateToShow({ checkedAt: 0, latest }, "0.1.0-alpha.1")).toEqual(latest);
    expect(updateToShow({ checkedAt: 0, latest }, "0.1.0-alpha.2")).toBeNull();
    expect(updateToShow({ checkedAt: 0, latest, dismissed: "0.1.0-alpha.2" }, "0.1.0-alpha.1")).toBeNull();
    expect(updateToShow(null, "0.1.0")).toBeNull();
  });
});

describe("settings", () => {
  it("falls back to defaults on bad data", () => {
    expect(parseSettings(null)).toEqual({ theme: "system", updateCheck: true });
    expect(parseSettings("{bad")).toEqual({ theme: "system", updateCheck: true });
    expect(parseSettings('{"theme":"purple","updateCheck":false}')).toEqual({ theme: "system", updateCheck: false });
    expect(parseSettings('{"theme":"dark"}').theme).toBe("dark");
  });
  it("reset only touches the app's keys", () => {
    const keys = ["gp100companion.model", "other", "gp100companion.setup.gp100ns"];
    expect(appKeys({ length: keys.length, key: (i) => keys[i] ?? null })).toEqual(["gp100companion.model", "gp100companion.setup.gp100ns"]);
  });
});

describe("report", () => {
  const info = { appVersion: "0.1.0", model: "GP100 NS", connection: "2.4 GHz receiver", windows: "Windows 11 (build 26200)" };
  it("lists only the four facts", () => {
    const b = reportBody(info);
    expect(b).toContain("App version: 0.1.0");
    expect(b).toContain("Windows: Windows 11 (build 26200)");
    expect(b.split("\n").filter((l) => l.startsWith("- "))).toHaveLength(4);
  });
  it("builds a GitHub new-issue URL", () => {
    const u = new URL(reportUrl(info));
    expect(u.origin + u.pathname).toBe("https://github.com/AsefHossainKhan/ajazz-gp100-companion/issues/new");
    expect(u.searchParams.get("body")).toBe(reportBody(info));
  });
});

describe("guide check issue", () => {
  const info = { guide: "Change the RGB effect", guideId: "rgb-mode", model: "GP100", appVersion: "0.1.0" };
  it("carries only guide, model and app version", () => {
    const body = guideCheckBody(info);
    expect(body).toContain("Guide: Change the RGB effect (`rgb-mode`)");
    expect(body).toContain("Controller: GP100");
    expect(body).toContain("App version: 0.1.0");
    expect(body).not.toMatch(/Windows|Connection/);
  });
  it("prefills a GitHub new-issue link", () => {
    const url = new URL(guideCheckUrl(info));
    expect(url.pathname).toMatch(/\/issues\/new$/);
    expect(url.searchParams.get("title")).toBe("Guide check: Change the RGB effect (GP100)");
  });
});
