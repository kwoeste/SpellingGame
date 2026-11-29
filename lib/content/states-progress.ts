/** Pure progress rules for the 50-states pack. No map data and no database. */

export const STATE_SKILLS = ["find", "name", "spell", "shape", "neighbors", "region"] as const;
export type StateSkill = (typeof STATE_SKILLS)[number];

export const STATE_SKILL_TARGET = "ss.states.skill";
export const STATE_META_TARGET = "ss.states.meta";
export const FILL_PLACED_ID = "fill-placed";
export const FILL_SECONDS_ID = "fill-seconds";
/** Browser copy of her map progress, merged with the server on the study page. */
export const STATES_PROGRESS_KEY = "mae-states-progress";

export type StateSkillMap = Record<string, StateSkill[]>;

export type StatesProgress = {
  skills: StateSkillMap;
  /** Best seconds for a finished 50-state map, or null if she has not filled all 50 yet. */
  bestSeconds: number | null;
  /** Most states she has placed correctly in one fill-the-map try. */
  bestPlaced: number;
};

export function isStateSkill(value: string): value is StateSkill {
  return (STATE_SKILLS as readonly string[]).includes(value);
}

/** She can find the shape on the map. */
export function hasPlaceSkill(skills: readonly string[] | undefined): boolean {
  return !!skills && (skills.includes("find") || skills.includes("shape"));
}

/** She can produce the state's name. */
export function hasWordSkill(skills: readonly string[] | undefined): boolean {
  return !!skills && (skills.includes("name") || skills.includes("spell"));
}

/** Mastered means she can find it and name it. The progress map fills that state in. */
export function isStateMastered(skills: readonly string[] | undefined): boolean {
  return hasPlaceSkill(skills) && hasWordSkill(skills);
}

export function masteredIds(skills: StateSkillMap): string[] {
  return Object.keys(skills).filter((id) => isStateMastered(skills[id])).sort();
}

/**
 * Regions open in order. The first is always open. The next opens when she has mastered
 * at least half of the current region (and at least two states).
 */
export function unlockedRegionIds(
  regions: readonly { id: string; stateIds: readonly string[] }[],
  skills: StateSkillMap,
): string[] {
  const first = regions[0];
  if (!first) return [];
  const unlocked = [first.id];
  for (let i = 0; i < regions.length - 1; i += 1) {
    const region = regions[i];
    const next = regions[i + 1];
    if (!region || !next || !unlocked.includes(region.id)) break;
    const mastered = region.stateIds.filter((id) => isStateMastered(skills[id])).length;
    const need = Math.max(2, Math.ceil(region.stateIds.length / 2));
    if (mastered >= need) unlocked.push(next.id);
    else break;
  }
  return unlocked;
}

export function emptyProgress(): StatesProgress {
  return { skills: {}, bestSeconds: null, bestPlaced: 0 };
}

function cleanSkills(value: unknown): StateSkillMap {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const out: StateSkillMap = {};
  for (const [id, skills] of Object.entries(value as Record<string, unknown>)) {
    if (!/^[a-z]{2}$/.test(id) || !Array.isArray(skills)) continue;
    const next = [...new Set(skills.filter((item): item is StateSkill => typeof item === "string" && isStateSkill(item)))];
    if (next.length) out[id] = next;
  }
  return out;
}

export function mergeProgress(base: StatesProgress, extra: StatesProgress): StatesProgress {
  const skills: StateSkillMap = {};
  for (const id of new Set([...Object.keys(base.skills), ...Object.keys(extra.skills)])) {
    const next = [...new Set([...(base.skills[id] ?? []), ...(extra.skills[id] ?? [])])];
    if (next.length) skills[id] = next;
  }
  const seconds = [base.bestSeconds, extra.bestSeconds].filter((n): n is number => typeof n === "number" && n > 0);
  return {
    skills,
    bestSeconds: seconds.length ? Math.min(...seconds) : null,
    bestPlaced: Math.max(base.bestPlaced, extra.bestPlaced, 0),
  };
}

export function progressFromUnknown(value: unknown): StatesProgress {
  if (!value || typeof value !== "object") return emptyProgress();
  const row = value as { skills?: unknown; bestSeconds?: unknown; bestPlaced?: unknown };
  const bestSeconds = typeof row.bestSeconds === "number" && row.bestSeconds > 0 ? Math.round(row.bestSeconds) : null;
  const bestPlaced = typeof row.bestPlaced === "number" && row.bestPlaced > 0 ? Math.min(50, Math.round(row.bestPlaced)) : 0;
  return { skills: cleanSkills(row.skills), bestSeconds, bestPlaced };
}
