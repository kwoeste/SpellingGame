import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SEEDED_LEARNER_ID } from "@/lib/auth/users";
import { getChapter, listChapters } from "@/lib/content/catalog";
import { STATE_PATHS } from "@/lib/content/states-paths";
import {
  REGIONS,
  STATES,
  STATES_CHAPTER_ID,
  pointInPath,
  statesInRegion,
  statesPlayFrom,
  statesPlayIsGame,
  statesSpokenLines,
  statesStudioProps,
  type StateId,
} from "@/lib/content/states";
import { stateBlankIndexes, stateChoices, stateSpellEqual, stateTiles } from "@/lib/content/states-spell";
import { isStateMastered, unlockedRegionIds } from "@/lib/content/states-progress";
import { memoryEngineRepo, resetMemoryRepo } from "@/lib/engine/repo-memory";
import { recordEvents, type EngineActor } from "@/lib/engine/service";
import { todayPlan } from "@/lib/engine/plan";
import { buildAttempt, gradeQuestion, practiceBank } from "@/lib/practice/bank";
import { STATES_CHECK_SAMPLE, STATES_FACTS } from "@/lib/practice/bank-states";
import { coloniesFinishedPayload, payloadFits } from "@/lib/practice/colonies-log";
import { dueFacts, factReviews, reviewTestFor } from "@/lib/practice/review";
import { DEFAULT_UPCOMING } from "@/lib/practice/upcoming";

const mae: EngineActor = { role: "student", learnerId: SEEDED_LEARNER_ID };
const repo = memoryEngineRepo;
const noAi = { ai: async () => null };
const QUIET = Date.parse("2026-09-15T15:00:00Z");
const FINISH = Date.parse("2026-09-30T15:00:00Z");
const NEXT_DAY = Date.parse("2026-10-01T15:00:00Z");

const NAMES: Record<StateId, string> = {
  al: "Alabama", ak: "Alaska", az: "Arizona", ar: "Arkansas", ca: "California",
  co: "Colorado", ct: "Connecticut", de: "Delaware", fl: "Florida", ga: "Georgia",
  hi: "Hawaii", id: "Idaho", il: "Illinois", in: "Indiana", ia: "Iowa",
  ks: "Kansas", ky: "Kentucky", la: "Louisiana", me: "Maine", md: "Maryland",
  ma: "Massachusetts", mi: "Michigan", mn: "Minnesota", ms: "Mississippi", mo: "Missouri",
  mt: "Montana", ne: "Nebraska", nv: "Nevada", nh: "New Hampshire", nj: "New Jersey",
  nm: "New Mexico", ny: "New York", nc: "North Carolina", nd: "North Dakota", oh: "Ohio",
  ok: "Oklahoma", or: "Oregon", pa: "Pennsylvania", ri: "Rhode Island", sc: "South Carolina",
  sd: "South Dakota", tn: "Tennessee", tx: "Texas", ut: "Utah", vt: "Vermont",
  va: "Virginia", wa: "Washington", wv: "West Virginia", wi: "Wisconsin", wy: "Wyoming",
};

const REGIONS_OF: Record<StateId, string> = {
  ct: "northeast", me: "northeast", ma: "northeast", nh: "northeast", nj: "northeast", ny: "northeast", pa: "northeast", ri: "northeast", vt: "northeast",
  al: "southeast", ar: "southeast", de: "southeast", fl: "southeast", ga: "southeast", ky: "southeast", la: "southeast", md: "southeast", ms: "southeast", nc: "southeast", sc: "southeast", tn: "southeast", va: "southeast", wv: "southeast",
  il: "midwest", in: "midwest", ia: "midwest", ks: "midwest", mi: "midwest", mn: "midwest", mo: "midwest", ne: "midwest", nd: "midwest", oh: "midwest", sd: "midwest", wi: "midwest",
  az: "southwest", nm: "southwest", ok: "southwest", tx: "southwest",
  ak: "west", ca: "west", co: "west", hi: "west", id: "west", mt: "west", nv: "west", or: "west", ut: "west", wa: "west", wy: "west",
};

/** Borders checked by hand: land, rivers, and the Four Corners. Great Lakes are not borders. */
const BORDERS: Record<StateId, StateId[]> = {
  al: ["fl", "ga", "ms", "tn"], ak: [], az: ["ca", "co", "nm", "nv", "ut"], ar: ["la", "mo", "ms", "ok", "tn", "tx"],
  ca: ["az", "nv", "or"], co: ["az", "ks", "ne", "nm", "ok", "ut", "wy"], ct: ["ma", "ny", "ri"], de: ["md", "nj", "pa"],
  fl: ["al", "ga"], ga: ["al", "fl", "nc", "sc", "tn"], hi: [], id: ["mt", "nv", "or", "ut", "wa", "wy"],
  il: ["in", "ia", "ky", "mo", "wi"], in: ["il", "ky", "mi", "oh"], ia: ["il", "mn", "mo", "ne", "sd", "wi"],
  ks: ["co", "mo", "ne", "ok"], ky: ["il", "in", "mo", "oh", "tn", "va", "wv"], la: ["ar", "ms", "tx"], me: ["nh"],
  md: ["de", "pa", "va", "wv"], ma: ["ct", "nh", "ny", "ri", "vt"], mi: ["in", "oh", "wi"], mn: ["ia", "nd", "sd", "wi"],
  ms: ["al", "ar", "la", "tn"], mo: ["ar", "il", "ia", "ks", "ky", "ne", "ok", "tn"], mt: ["id", "nd", "sd", "wy"],
  ne: ["co", "ia", "ks", "mo", "sd", "wy"], nv: ["az", "ca", "id", "or", "ut"], nh: ["ma", "me", "vt"], nj: ["de", "ny", "pa"],
  nm: ["az", "co", "ok", "tx", "ut"], ny: ["ct", "ma", "nj", "pa", "vt"], nc: ["ga", "sc", "tn", "va"], nd: ["mn", "mt", "sd"],
  oh: ["in", "ky", "mi", "pa", "wv"], ok: ["ar", "co", "ks", "mo", "nm", "tx"], or: ["ca", "id", "nv", "wa"],
  pa: ["de", "md", "nj", "ny", "oh", "wv"], ri: ["ct", "ma"], sc: ["ga", "nc"], sd: ["ia", "mn", "mt", "ne", "nd", "wy"],
  tn: ["al", "ar", "ga", "ky", "mo", "ms", "nc", "va"], tx: ["ar", "la", "nm", "ok"], ut: ["az", "co", "id", "nm", "nv", "wy"],
  vt: ["ma", "nh", "ny"], va: ["ky", "md", "nc", "tn", "wv"], wa: ["id", "or"], wv: ["ky", "md", "oh", "pa", "va"],
  wi: ["ia", "il", "mi", "mn"], wy: ["co", "id", "mt", "ne", "sd", "ut"],
};

function bordersOf(id: StateId): string[] {
  return [...(STATES.find((state) => state.id === id)?.neighbors ?? [])].sort();
}

describe("50 states facts", () => {
  it("has exactly 50 unique states, each in one region, with the real spelling", () => {
    expect(STATES).toHaveLength(50);
    expect(new Set(STATES.map((state) => state.id)).size).toBe(50);
    expect(new Set(STATES.map((state) => state.name)).size).toBe(50);
    expect(Object.keys(NAMES)).toHaveLength(50);
    for (const state of STATES) {
      expect(state.name).toBe(NAMES[state.id]);
      expect(state.regionId).toBe(REGIONS_OF[state.id]);
      expect(statesInRegion(state.regionId).filter((item) => item.id === state.id)).toHaveLength(1);
    }
    expect(REGIONS.map((region) => region.id)).toEqual(["northeast", "southeast", "midwest", "southwest", "west"]);
    expect(statesInRegion("northeast")).toHaveLength(9);
    expect(statesInRegion("southeast")).toHaveLength(14);
    expect(statesInRegion("midwest")).toHaveLength(12);
    expect(statesInRegion("southwest")).toHaveLength(4);
    expect(statesInRegion("west")).toHaveLength(11);
  });

  it("lists borders that match on both sides", () => {
    for (const state of STATES) {
      expect(bordersOf(state.id)).toEqual([...BORDERS[state.id]].sort());
      for (const neighbor of state.neighbors) {
        expect(bordersOf(neighbor), `${state.id} -> ${neighbor}`).toContain(state.id);
      }
    }
    expect(bordersOf("oh")).toEqual(["in", "ky", "mi", "pa", "wv"]);
    expect(bordersOf("mi")).toEqual(["in", "oh", "wi"]);
    expect(bordersOf("me")).toEqual(["nh"]);
    expect(bordersOf("ak")).toEqual([]);
    expect(bordersOf("hi")).toEqual([]);
    expect(bordersOf("mo")).toHaveLength(8);
    expect(bordersOf("tn")).toHaveLength(8);
    for (const pair of [["az", "co"], ["az", "nm"], ["az", "ut"], ["ut", "co"], ["ut", "nm"], ["co", "nm"]] as const) {
      expect(bordersOf(pair[0])).toContain(pair[1]);
    }
    expect(bordersOf("mi")).not.toContain("il");
    expect(bordersOf("mi")).not.toContain("mn");
    expect(bordersOf("ny")).not.toContain("ri");
    expect(bordersOf("ny")).not.toContain("nh");
  });

  it("teaches the states in the chapter she can open", () => {
    const chapter = getChapter(STATES_CHAPTER_ID)!;
    expect(chapter.subject).toBe("social");
    expect(chapter.titleKid).toBe("All 50 states");
    const text = chapter.sentences.map((sentence) => sentence.text).join(" ");
    for (const state of STATES) expect(text).toContain(state.name);
    expect(text).toMatch(/mitten/);
    expect(text).toMatch(/Ohio/);
    expect(text).toMatch(/Florida/);
    expect(text).toMatch(/Alaska/);
    expect(text).toMatch(/Hawaii/);
  });
});

describe("state map", () => {
  it("draws 50 public-domain outlines, labels inside only their own state, with Alaska and Hawaii inset", () => {
    expect(STATE_PATHS).toHaveLength(50);
    expect(readFileSync("lib/content/states-paths.ts", "utf8")).toMatch(/public domain/);
    for (const shape of STATE_PATHS) {
      const [x, y] = shape.label;
      const hits = STATE_PATHS.filter((other) => pointInPath(x, y, other.d));
      expect(hits.map((hit) => hit.id), shape.id).toEqual([shape.id]);
    }
    const box = Object.fromEntries(STATE_PATHS.map((shape) => [shape.id, shape.bounds]));
    const me = box.me!;
    const ak = box.ak!;
    const hi = box.hi!;
    expect(me.minY).toBeLessThan(ak.minY);
    expect(ak.minY).toBeGreaterThan(400);
    expect(hi.minY).toBeGreaterThan(400);
    expect(ak.maxX).toBeLessThan(hi.minX);
    const vertices = (d: string): [number, number][] => {
      const nums = d.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
      const points: [number, number][] = [];
      for (let i = 0; i + 1 < nums.length; i += 2) points.push([nums[i]!, nums[i + 1]!]);
      return points;
    };
    for (const id of ["ak", "hi"] as const) {
      const shape = STATE_PATHS.find((item) => item.id === id)!;
      for (const [x, y] of vertices(shape.d)) {
        const hits = STATE_PATHS.filter((other) => other.id !== id && pointInPath(x, y, other.d));
        expect(hits, `${id} at ${x},${y}`).toEqual([]);
      }
    }
    expect(box.ri!.maxX - box.ri!.minX).toBeLessThan(28);
    expect(statesStudioProps("overview").missingPaths).toEqual([]);
  });
});

describe("state spelling and progress", () => {
  it("uses the same miss, blank, and scramble rules, and unlocks the next region at half mastered", () => {
    for (const state of STATES) {
      expect(state.sentence).toContain("___");
      expect(state.sentence.includes(state.name)).toBe(false);
      expect(state.name[state.trickyAt]).not.toBe(" ");
      expect(state.trickyAt + state.trickyLen).toBeLessThanOrEqual(state.name.length);
      const blanks = stateBlankIndexes(state.name, state.trickyAt, state.trickyLen);
      const tricky = Array.from({ length: state.trickyLen }, (_, offset) => state.trickyAt + offset);
      expect(tricky.some((index) => blanks.includes(index)), state.id).toBe(true);
      expect(blanks.some((index) => state.name[index] === " ")).toBe(false);
      const choices = stateChoices(state.name, state.oops, state.id);
      expect(choices).toContain(state.name);
      expect(stateSpellEqual(state.oops, state.name)).toBe(false);
      expect(stateSpellEqual(state.name.toLowerCase(), state.name)).toBe(true);
      const tiles = stateTiles(state.name, state.id);
      expect([...tiles].sort().join("")).toBe([...state.name.toLowerCase()].sort().join(""));
    }
    expect(stateSpellEqual("Pensylvania", "Pennsylvania")).toBe(false);
    expect(isStateMastered(["find"])).toBe(false);
    expect(isStateMastered(["find", "spell"])).toBe(true);
    const regions = [
      { id: "northeast", stateIds: ["a", "b", "c", "d"] },
      { id: "southeast", stateIds: ["e"] },
    ];
    expect(unlockedRegionIds(regions, {})).toEqual(["northeast"]);
    expect(unlockedRegionIds(regions, { a: ["find", "name"], b: ["shape", "spell"] })).toEqual(["northeast", "southeast"]);
  });
});

describe("states practice check", () => {
  const bank = practiceBank(STATES_CHAPTER_ID)!;

  it("samples 15 questions across regions and does not ship tap answers", () => {
    expect(bank.facts).toHaveLength(STATES_FACTS.length);
    expect(STATES_FACTS).toHaveLength(150);
    const questions = buildAttempt(STATES_CHAPTER_ID, "states-seed");
    expect(questions).toHaveLength(15);
    expect(questions.filter((q) => q.activity === "map-tap")).toHaveLength(STATES_CHECK_SAMPLE["map-tap"]);
    expect(questions.filter((q) => q.activity === "map-name")).toHaveLength(5);
    expect(questions.filter((q) => q.activity === "spell")).toHaveLength(5);
    const formats = questions.filter((q) => q.activity === "spell").map((q) => q.spellFormat);
    expect(new Set(formats).size).toBe(5);
    const tapRegions = new Set(questions.filter((q) => q.activity === "map-tap").map((q) => STATES_FACTS.find((fact) => fact.id === q.factId)?.group));
    expect(tapRegions.size).toBe(5);
    for (const q of questions) {
      expect(JSON.stringify(q)).not.toContain('"answers"');
      expect("group" in q).toBe(false);
      const fact = bank.facts.find((item) => item.id === q.factId)!;
      if (q.activity === "map-tap") {
        expect(q.highlightId).toBeUndefined();
        for (const value of Object.values(q)) expect(value).not.toBe(fact.answers[0]?.[0]);
      }
      if (q.activity === "map-name") expect(q.wordBank).toContain(fact.answers[0]?.[0]);
      if (q.activity === "spell" && (q.spellFormat === "blanks" || q.spellFormat === "scramble" || q.spellFormat === "sentence")) {
        expect(JSON.stringify(q).includes(fact.answers[0]?.[0] ?? "___missing")).toBe(false);
      }
    }
    expect(gradeQuestion("tap-oh~0~b", ["oh"])?.correct).toBe(true);
    expect(gradeQuestion("tap-oh~0~b", ["Ohio"])?.correct).toBe(false);
    expect(gradeQuestion("map-oh~0~w", ["ohio"])?.correct).toBe(true);
    expect(gradeQuestion("map-oh~0~w", ["Oho"])?.correct).toBe(false);
  });

  it("brings missed check items back the next day, and only the ones she saw", () => {
    expect(DEFAULT_UPCOMING.some((test) => test.refId === STATES_CHAPTER_ID)).toBe(false);
    expect(readdirSync("db/migrations").some((name) => name.includes("states"))).toBe(false);
    const seen = ["tap-oh", "map-me", "spell-ak"];
    const finish = { serverTs: FINISH, mode: "full", score: 2, total: 3, missed: ["tap-oh"], misspelled: [], seen };
    expect(reviewTestFor(STATES_CHAPTER_ID, DEFAULT_UPCOMING, [finish], NEXT_DAY)?.testDate).toBe("2026-09-30");
    const reviews = factReviews(STATES_CHAPTER_ID, "2026-09-30", finish, []);
    expect(reviews.map((row) => row.targetId).sort()).toEqual([...seen].sort());
    expect(dueFacts(reviews, NEXT_DAY).map((row) => row.targetId)).toEqual(["tap-oh"]);
    const payload = coloniesFinishedPayload({
      chapterId: STATES_CHAPTER_ID,
      mode: "full",
      score: 12,
      total: 15,
      exactSpelling: 4,
      byLesson: [],
      missed: ["tap-oh"],
      misspelled: [],
      formats: seen.map((id) => `${id}:listen`),
      minutes: 8,
      seen,
    });
    expect(payload.seen).toEqual(seen);
    expect(payloadFits(payload)).toBe(true);
  });

  it("is a normal social-studies chapter, and the planner reaches it after the earlier ones", async () => {
    expect(statesPlayFrom(undefined)).toBe("overview");
    expect(statesPlayFrom("find")).toBe("find");
    expect(statesPlayIsGame("progress")).toBe(false);
    expect(statesPlayIsGame("fill")).toBe(true);
    expect(JSON.stringify(statesStudioProps("find"))).not.toContain("function");

    resetMemoryRepo();
    const subjects = ["ela", "science", "religion", "math"] as const;
    const worked = subjects.map((subject) => listChapters().find((chapter) => chapter.subject === subject)?.id).filter((id): id is string => !!id);
    await recordEvents(repo, mae, { now: QUIET - 60_000, events: worked.map((activityId) => ({ type: "read_done" as const, activityId })) });
    const before = (await todayPlan(repo, mae, null, QUIET, { ...noAi, upcoming: [] }))!;
    expect(before.blocks.some((block) => block.href === "/study/ss.states")).toBe(false);
    expect(before.blocks.some((block) => block.href === "/study/ss.ohio-tribes")).toBe(true);

    await repo.withLearner(SEEDED_LEARNER_ID, async (tx) => {
      for (const scopeId of ["ss.ohio-tribes", "ss.colonies"]) {
        await tx.insertGateAttempt({ scope: "chapter", scopeId, itemIds: [], score: 1, passed: true, startedAt: QUIET, finishedAt: QUIET });
      }
    });
    const after = (await todayPlan(repo, mae, null, QUIET, { ...noAi, upcoming: [] }))!;
    expect(after.blocks.some((block) => block.href === "/study/ss.states")).toBe(true);
    expect(after.blocks.find((block) => block.href === "/study/ss.states")?.kind).toBe("chapter");
  });

  it("keeps answer data off the client components and lists every state for read-aloud", () => {
    const spoken = statesSpokenLines().join(" ");
    for (const state of STATES) expect(spoken).toContain(state.name);
    for (const file of [
      "components/StatesStudio.tsx",
      "components/StatesGames.tsx",
      "components/StatesPracticeTest.tsx",
      "components/StatesMap.tsx",
      "components/states-shared.ts",
    ]) {
      const source = readFileSync(file, "utf8");
      expect(source, file).not.toMatch(/from "@\/lib\/content\/states"/);
    }
    expect(readFileSync("scripts/tts-prewarm.ts", "utf8")).toContain('name: "ss.states"');
    expect(readFileSync("app/study/[chapterId]/page.tsx", "utf8")).toContain("statesStudioProps");
  });
});
