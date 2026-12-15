/**
 * Bundled controller profiles. Each JSON file is validated against
 * `schema.ts` at load time; an invalid profile is reported, not used.
 */
import gp100nsJson from "./gp100ns.json";
import gp100Json from "./gp100.json";
import { validateProfile, type Profile } from "./schema";

export type { Profile } from "./schema";

/** Raw profile data in picker order. */
export const rawProfiles: Record<string, unknown> = {
  gp100ns: gp100nsJson,
  gp100: gp100Json,
};

export interface LoadedProfiles {
  profiles: Profile[];
  errors: { id: string; errors: string[] }[];
}

export function loadProfiles(): LoadedProfiles {
  const profiles: Profile[] = [];
  const errors: LoadedProfiles["errors"] = [];
  for (const [id, data] of Object.entries(rawProfiles)) {
    const r = validateProfile(data);
    if (r.ok) profiles.push(r.profile);
    else errors.push({ id, errors: r.errors });
  }
  return { profiles, errors };
}
