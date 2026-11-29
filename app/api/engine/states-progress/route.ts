import { STATES } from "@/lib/content/states";
import {
  FILL_PLACED_ID,
  FILL_SECONDS_ID,
  STATE_META_TARGET,
  STATE_SKILL_TARGET,
  emptyProgress,
  isStateSkill,
  mergeProgress,
  progressFromUnknown,
  type StateSkill,
  type StateSkillMap,
  type StatesProgress,
} from "@/lib/content/states-progress";
import { engineActor, engineJson, readJson } from "@/lib/engine/http";
import type { ReviewRow } from "@/lib/engine/repo";
import { engineRepo } from "@/lib/engine/repos";

const KNOWN = new Set<string>(STATES.map((state) => state.id));

function progressFromRows(skillRows: ReviewRow[], metaRows: ReviewRow[]): StatesProgress {
  const skills: StateSkillMap = {};
  for (const row of skillRows) {
    const [id, skill] = row.targetId.split(".");
    if (!id || !skill || !KNOWN.has(id) || !isStateSkill(skill)) continue;
    const list = skills[id] ?? [];
    if (!list.includes(skill)) list.push(skill);
    skills[id] = list;
  }
  const placed = metaRows.find((row) => row.targetId === FILL_PLACED_ID);
  const seconds = metaRows.find((row) => row.targetId === FILL_SECONDS_ID);
  return {
    skills,
    bestPlaced: placed && placed.lapses > 0 ? Math.min(50, placed.lapses) : 0,
    bestSeconds: seconds && seconds.lapses > 0 ? seconds.lapses : null,
  };
}

async function readStored(learnerId: string): Promise<StatesProgress> {
  return engineRepo().withLearner(learnerId, async (tx) => {
    const [skills, meta] = await Promise.all([tx.listReviews(STATE_SKILL_TARGET), tx.listReviews(STATE_META_TARGET)]);
    return progressFromRows(skills, meta);
  });
}

async function writeStored(learnerId: string, progress: StatesProgress): Promise<StatesProgress> {
  const now = Date.now();
  return engineRepo().withLearner(learnerId, async (tx) => {
    const [skillRows, metaRows] = await Promise.all([tx.listReviews(STATE_SKILL_TARGET), tx.listReviews(STATE_META_TARGET)]);
    const current = progressFromRows(skillRows, metaRows);
    const merged = mergeProgress(current, progress);
    for (const [id, skills] of Object.entries(merged.skills)) {
      if (!KNOWN.has(id)) continue;
      for (const skill of skills) {
        const targetId = `${id}.${skill}`;
        if (skillRows.some((row) => row.targetId === targetId)) continue;
        await tx.upsertReview({ targetType: STATE_SKILL_TARGET, targetId, box: 1, dueAt: now, lastResult: "pass", lapses: 0 });
      }
    }
    if (merged.bestPlaced > current.bestPlaced) {
      await tx.upsertReview({ targetType: STATE_META_TARGET, targetId: FILL_PLACED_ID, box: 0, dueAt: now, lastResult: "pass", lapses: merged.bestPlaced });
    }
    if (merged.bestSeconds && merged.bestSeconds !== current.bestSeconds) {
      await tx.upsertReview({ targetType: STATE_META_TARGET, targetId: FILL_SECONDS_ID, box: 0, dueAt: now, lastResult: "pass", lapses: merged.bestSeconds });
    }
    return merged;
  });
}

function postedProgress(body: Record<string, unknown>): StatesProgress {
  const snapshot = progressFromUnknown(body);
  const stateId = typeof body.stateId === "string" ? body.stateId : "";
  const skill = typeof body.skill === "string" && isStateSkill(body.skill) ? body.skill : null;
  if (KNOWN.has(stateId) && skill) {
    const skills: StateSkillMap = { ...snapshot.skills, [stateId]: [...new Set([...(snapshot.skills[stateId] ?? []), skill as StateSkill])] };
    return { ...snapshot, skills };
  }
  return snapshot;
}

export async function GET(req: Request) {
  const gate = await engineActor(req);
  if (!gate.ok) return gate.response;
  if (!gate.actor.learnerId) return engineJson(emptyProgress());
  return engineJson(await readStored(gate.actor.learnerId));
}

export async function POST(req: Request) {
  const gate = await engineActor(req);
  if (!gate.ok) return gate.response;
  if (!gate.actor.learnerId) return engineJson({ ...emptyProgress(), saved: 0 });
  const saved = await writeStored(gate.actor.learnerId, postedProgress(await readJson(req)));
  return engineJson({ ...saved, saved: 1 });
}
