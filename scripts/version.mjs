#!/usr/bin/env node
// Keeps the app version in step across package.json, src-tauri/Cargo.toml,
// src-tauri/Cargo.lock and src-tauri/tauri.conf.json.
//
//   node scripts/version.mjs set 0.2.0-alpha.1   write the version everywhere
//   node scripts/version.mjs check v0.2.0-alpha.1  fail unless all three equal it
//   node scripts/version.mjs check               fail unless all three agree
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const SEMVER = /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/;
const files = {
  "package.json": {
    get: (s) => JSON.parse(s).version,
    set: (s, v) => s.replace(/("version":\s*")[^"]+(")/, `$1${v}$2`),
  },
  "src-tauri/tauri.conf.json": {
    get: (s) => JSON.parse(s).version,
    set: (s, v) => s.replace(/("version":\s*")[^"]+(")/, `$1${v}$2`),
  },
  "src-tauri/Cargo.toml": {
    // The [package] version: the first `version = "..."` line at the start of a line.
    get: (s) => /^version\s*=\s*"([^"]+)"/m.exec(s)?.[1],
    set: (s, v) => s.replace(/^(version\s*=\s*")[^"]+(")/m, `$1${v}$2`),
  },
  "src-tauri/Cargo.lock": {
    // Our own package's entry, so `cargo test --locked` still passes after a bump.
    get: (s) => /name = "gp100-companion"\r?\nversion = "([^"]+)"/.exec(s)?.[1],
    set: (s, v) => s.replace(/(name = "gp100-companion"\r?\nversion = ")[^"]+(")/, `$1${v}$2`),
  },
};

const read = (f) => readFileSync(join(root, f), "utf8");
const [cmd, arg] = process.argv.slice(2);

if (cmd === "set") {
  if (!arg || !SEMVER.test(arg)) {
    console.error(`Give a version like 0.2.0 or 0.2.0-alpha.1 (got ${arg ?? "nothing"})`);
    process.exit(1);
  }
  for (const [f, h] of Object.entries(files)) {
    const before = read(f);
    const after = h.set(before, arg);
    if (h.get(after) !== arg) throw new Error(`Couldn't set the version in ${f}`);
    writeFileSync(join(root, f), after);
    console.log(`${f}: ${h.get(before)} -> ${arg}`);
  }
} else if (cmd === "check") {
  const want = arg?.replace(/^refs\/tags\//, "").replace(/^v/, "");
  const found = Object.entries(files).map(([f, h]) => [f, h.get(read(f))]);
  const versions = new Set(found.map(([, v]) => v));
  for (const [f, v] of found) console.log(`${f}: ${v}`);
  if (versions.size !== 1) {
    console.error("The versions don't match. Run: node scripts/version.mjs set <version>");
    process.exit(1);
  }
  if (want && !versions.has(want)) {
    console.error(`The tag says ${want}, the app says ${[...versions][0]}. Bump the version first, then tag.`);
    process.exit(1);
  }
  console.log("OK");
} else {
  console.error("Usage: node scripts/version.mjs set <version> | check [tag]");
  process.exit(1);
}
