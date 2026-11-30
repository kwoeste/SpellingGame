import { createElement } from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it } from "vitest";
import { SpellingD2 } from "@/components/SpellingD2";
import { decideRequest } from "@/lib/auth/decide";
import { SEEDED_LEARNER_ID } from "@/lib/auth/users";
import { memoryEngineRepo, resetMemoryRepo } from "@/lib/engine/repo-memory";
import { todayPlan } from "@/lib/engine/plan";
import { D2_WORDS } from "@/lib/spelling/list-d2";
import { SPELLING_U2L15_START_DATE, SPELLING_U2L15_TEST_DATE, activeUpcomingTests, pastSpellingLists } from "@/lib/practice/upcoming";
import { U2L15_LIST } from "@/lib/spelling/catalog";
import { prewarmSpellingClips } from "@/lib/spelling/clips";
import { REVEAL_WORD_AT, spellingHelp } from "@/lib/spelling/engine";
import { praiseFor } from "@/lib/spelling/feedback";
import { revealClip, trickClip, wordClip } from "@/lib/spelling/list-d2";
import { LIST_START_DATE, LIST_TEST_DATE, U2L15_WORDS } from "@/lib/spelling/list-u2l15";
import { SPELLING_EVENT, checkSpelling, spellingSummary } from "@/lib/spelling/service";

const mae = { role: "student" as const, learnerId: SEEDED_LEARNER_ID };
const at = (iso: string) => Date.parse(iso);
const noAi = { ai: async () => null };
const NOV30 = at("2026-11-30T15:00:00Z");
const DEC8 = at("2026-12-08T15:00:00Z");
const DEC9 = at("2026-12-09T15:00:00Z");
const word = (name: string) => U2L15_WORDS.find((item) => item.word === name)!;

const SPOKEN = [
  ...U2L15_WORDS.flatMap((item) => [wordClip(item), trickClip(item), revealClip(item), item.cue ?? ""]),
  ...U2L15_LIST.sortChoices.map((choice) => praiseFor("sort", true, 0, null, choice.label)),
  U2L15_LIST.sortNextUp ?? "",
  U2L15_LIST.lesson?.spoken ?? "",
];

beforeEach(() => resetMemoryRepo());

describe("prefix spelling list", () => {
  it("has the fifteen content words, syllable breaks, a definition, a sentence, and a prefix", () => {
    expect(U2L15_LIST.id).toBe("spelling-u2l15");
    expect(U2L15_LIST.title).toBe("Spelling: Prefix words (Unit 2, Lesson 15)");
    expect(U2L15_LIST.href).toBe("/study/spelling-u2l15");
    expect(LIST_START_DATE).toBe(SPELLING_U2L15_START_DATE);
    expect(LIST_TEST_DATE).toBe(SPELLING_U2L15_TEST_DATE);
    expect(U2L15_WORDS.map((item) => item.word)).toEqual([
      "enclose", "entrust", "enjoy", "ensure", "nonfiction", "nonissue", "nonsense", "nonstop", "nonverbal",
      "unable", "unlikely", "unrest", "unsettle", "unsuccessful", "unusual",
    ]);
    for (const item of U2L15_WORDS) {
      expect(item.syllables?.replace(/·/g, ""), item.word).toBe(item.word);
      expect(item.prefix && item.root && `${item.prefix}${item.root}`, item.word).toBe(item.word);
      expect(U2L15_LIST.sortKey(item), item.word).toBe(item.prefix);
      expect(item.definition && item.definition.length > 10, item.word).toBeTruthy();
      expect(item.sentence.toLowerCase(), item.word).toContain(item.word);
      expect(item.hint, item.word).toContain(item.syllables?.replace(/·/g, "-"));
      expect(item.hint?.toLowerCase().includes(item.word), item.word).toBe(false);
      expect(item.trick.length, item.word).toBeGreaterThan(10);
      expect(item.oops, item.word).not.toBe(item.word);
      expect(item.at + item.len, item.word).toBeLessThanOrEqual(item.word.length);
      expect(item.sentence, item.word).not.toMatch(/\b(blood|kill|killed|dead|death|stab|sword|wound|gore)\b/i);
      expect(blanked(item.sentence, item.word).toLowerCase(), item.word).not.toMatch(new RegExp(`\\b${item.word}\\b`));
      expect(item.cue, item.word).toBe(`Which prefix turns ${item.root} into a spelling word?`);
    }
    expect(U2L15_WORDS.map((item) => item.syllables?.split("·").length ?? 0).sort((a, b) => a - b)).toEqual([2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4]);
    expect(word("unsuccessful").hint).toContain("un-suc-cess-ful");
    expect(word("enclose").prefix).toBe("en");
    expect(word("nonstop").prefix).toBe("non");
    expect(word("unable").prefix).toBe("un");
    const lesson = U2L15_LIST.lesson;
    expect(lesson?.items.map((item) => item.label)).toEqual(["en-", "non-", "un-"]);
    expect(lesson?.items.map((item) => item.meaning)).toEqual(["to put into, or to make", "not", "not, or the opposite of"]);
    expect(lesson?.items.map((item) => item.example)).toEqual(["close becomes enclose", "stop becomes nonstop", "able becomes unable"]);
    expect(lesson?.spoken).toContain("Spell one syllable at a time");
    expect(lesson?.tip.toLowerCase()).toContain("syllable");
  });

  it("keeps the help ladder from spelling the word until the last step", () => {
    for (const item of U2L15_WORDS) {
      for (let misses = 1; misses < REVEAL_WORD_AT; misses += 1) {
        const help = spellingHelp(item, misses);
        expect(help.answer, `${item.word} miss ${misses}`).toBeUndefined();
        expect(help.hint?.toLowerCase().includes(item.word), `${item.word} miss ${misses}`).toBe(false);
        expect(help.hint, `${item.word} miss ${misses}`).toContain(item.syllables?.replace(/·/g, "-"));
      }
      expect(spellingHelp(item, REVEAL_WORD_AT)).toMatchObject({ level: "reveal", answer: item.word });
    }
  });

  it("puts every spoken line on the spelling prewarm list", () => {
    const clips = prewarmSpellingClips();
    expect(new Set(SPOKEN).size).toBe(SPOKEN.length);
    expect(SPOKEN).toHaveLength(65);
    for (const line of SPOKEN) {
      expect(line.length, line.slice(0, 40)).toBeGreaterThan(0);
      expect(line.length).toBeLessThanOrEqual(400);
      expect(clips).toContain(line);
    }
    expect(wordClip(word("unsuccessful"))).toMatch(/^unsuccessful\. un-suc-cess-ful\. .+ unsuccessful\.$/);
    const script = readFileSync("scripts/tts-prewarm.ts", "utf8");
    expect(script).toContain("npx -y tsx scripts/tts-prewarm.ts --area=spelling --voice=luna --rates=0.85,0.7,1");
    expect(script).toContain("prewarmSpellingClips");
  });

  it("study page passes a list id into the client and renders the lesson", () => {
    const source = readFileSync("app/study/spelling-u2l15/page.tsx", "utf8");
    expect(source).toContain("listId={study.list.id}");
    expect(source).not.toContain("list={study.list}");
    expect(source).not.toContain("sortKey");
    expect(source).not.toContain("use client");
    const html = renderToStaticMarkup(createElement(SpellingD2, { listId: U2L15_LIST.id, testDate: "2026-12-08", daysLeft: 8 }));
    expect(html).toContain(U2L15_LIST.title);
    expect(html).toContain("8 days until the test");
    expect(html).toContain("Tuesday, December 8");
    expect(html).toContain("Prefixes: en-, non-, and un-");
    expect(html).toContain("close becomes enclose");
    expect(html).toContain("Prefix game");
    expect(html).toContain("Which prefix turns this root into the spelling word?");
    expect(html).toContain("Listen &amp; spell");
    expect(html).toContain("Flashcards");
    expect(html).toContain("Letter tiles");
    expect(html).toContain("Fix the misspelling");
    expect(html).toContain("Mock test");
    expect(html).toContain("Syllables: un, suc, cess, ful");
    expect(html).toContain("en- + close");
    expect(html).toContain("a try that does not work out");
  });
});

describe("prefix list on the Today plan", () => {
  it("outranks the undated Middle Ages list until the test date", async () => {
    expect(activeUpcomingTests(at("2026-11-29T15:00:00Z")).map((item) => item.id)).not.toContain("spelling-u2l15");
    expect(activeUpcomingTests(NOV30).map((item) => item.id)).toEqual(["spelling-u2l15", "spelling-u2l10"]);
    const plan = await todayPlan(memoryEngineRepo, mae, null, NOV30, noAi);
    const ids = plan?.blocks.map((block) => block.id) ?? [];
    expect(ids[0]).toBe("upcoming:spelling-u2l15");
    expect(ids.indexOf("upcoming:spelling-u2l15")).toBeLessThan(ids.indexOf("upcoming:spelling-u2l10"));
    expect(plan?.blocks[0]).toMatchObject({
      href: "/study/spelling-u2l15",
      locked: true,
      detail: "8 days left · 0 of 15 mastered",
    });
    const testDay = await todayPlan(memoryEngineRepo, mae, null, DEC8, noAi);
    expect(testDay?.blocks[0]).toMatchObject({
      id: "upcoming:spelling-u2l15",
      detail: "Test today! · 0 of 15 mastered",
    });
    expect(activeUpcomingTests(DEC8).find((item) => item.id === "spelling-u2l15")?.isTestDay).toBe(true);
  });

  it("moves into spaced review after the test and leaves the Middle Ages list pinned", async () => {
    expect(activeUpcomingTests(DEC9).map((item) => item.id)).toEqual(["spelling-u2l10"]);
    expect(pastSpellingLists(DEC9).map((item) => item.refId)).toEqual(["spelling-u2l15", "spelling-d2"]);
    const earlier = DEC8;
    const nextOccasion = earlier + 31 * 60_000;
    for (const item of D2_WORDS) {
      await checkSpelling(memoryEngineRepo, mae, { word: item.word, typed: item.word, mode: "listen", misses: 0, list: "spelling-d2" }, earlier);
      await checkSpelling(memoryEngineRepo, mae, { word: item.word, typed: item.word, mode: "listen", misses: 0, list: "spelling-d2" }, earlier + 1000);
      await checkSpelling(memoryEngineRepo, mae, { word: item.word, typed: item.word, mode: "listen", misses: 0, list: "spelling-d2" }, nextOccasion);
    }
    const plan = await todayPlan(memoryEngineRepo, mae, null, DEC9, noAi);
    expect(plan?.blocks[0]?.id).toBe("upcoming:spelling-u2l10");
    expect(plan?.blocks.some((block) => block.id === "upcoming:spelling-u2l15")).toBe(false);
    expect(plan?.blocks.find((block) => block.id === "spelling-review:spelling-u2l15")).toMatchObject({
      href: "/study/spelling-u2l15",
      locked: false,
      minutes: 3,
      detail: "10 words to keep them fresh",
    });
  });
});

describe("grading the prefix list", () => {
  it("grades on the server, sorts by prefix, and logs each practice-test format", async () => {
    const miss = await checkSpelling(memoryEngineRepo, mae, { word: "ensure", typed: "insure", mode: "listen", misses: 0, list: "spelling-u2l15" }, NOV30);
    expect(miss).toMatchObject({ correct: false, help: { level: "hint" } });
    expect(miss?.help.hint).not.toContain("ensure");
    expect(miss?.help.hint).toContain("en-sure");
    const ok = await checkSpelling(memoryEngineRepo, mae, { word: "enclose", typed: "enclose", mode: "listen", misses: 0, list: "spelling-u2l15" }, NOV30 + 1000);
    expect(ok?.correct).toBe(true);
    const sort = await checkSpelling(memoryEngineRepo, mae, { word: "nonstop", mode: "sort", sort: "non", misses: 0, list: "spelling-u2l15" }, NOV30 + 2000);
    expect(sort?.correct).toBe(true);
    expect(sort?.sort).toMatchObject({ answer: "non", label: "non-" });
    const wrongSort = await checkSpelling(memoryEngineRepo, mae, { word: "unable", mode: "sort", sort: "en", misses: 0, list: "spelling-u2l15" }, NOV30 + 3000);
    expect(wrongSort?.correct).toBe(false);
    expect(wrongSort?.sort).toMatchObject({ answer: "un", label: "un-" });
    await checkSpelling(memoryEngineRepo, mae, { word: "entrust", typed: "entrust", mode: "blanks", misses: 0, list: "spelling-u2l15" }, NOV30 + 4000);
    await checkSpelling(memoryEngineRepo, mae, { word: "enjoy", typed: "injoy", mode: "choice", misses: 0, list: "spelling-u2l15" }, NOV30 + 5000);
    await checkSpelling(memoryEngineRepo, mae, { word: "nonsense", typed: "nonsense", mode: "sentence", misses: 0, list: "spelling-u2l15" }, NOV30 + 6000);
    await checkSpelling(memoryEngineRepo, mae, { word: "unusual", typed: "unusual", mode: "scramble", misses: 0, list: "spelling-u2l15" }, NOV30 + 7000);
    expect(await checkSpelling(memoryEngineRepo, mae, { word: "cotton", typed: "cotton", mode: "listen", misses: 0, list: "spelling-u2l15" }, NOV30)).toBeNull();
    const summary = await spellingSummary(memoryEngineRepo, mae, NOV30 + 8000, "spelling-u2l15");
    expect(summary?.total).toBe(15);
    const events = await memoryEngineRepo.withLearner(SEEDED_LEARNER_ID, (tx) => tx.eventsSince(0, [SPELLING_EVENT]));
    expect(events.every((event) => event.activityId === "spelling-u2l15")).toBe(true);
    expect(events.map((event) => event.payload?.mode).sort()).toEqual(["blanks", "choice", "listen", "listen", "scramble", "sentence", "sort", "sort"]);
    const sql = readFileSync("db/migrations/015_spelling_u2l15.sql", "utf8");
    expect(sql).toContain("('spelling-u2l15', 'spelling', 'spelling-u2l15', 'Spelling: Prefix words (Unit 2, Lesson 15)', '2026-11-30', '2026-12-08', 'migration')");
    expect(sql).toContain("ON CONFLICT (id) DO NOTHING");
  });

  it("sends signed-out visitors to sign-in", () => {
    expect(decideRequest({ pathname: "/study/spelling-u2l15", hasSession: false, role: null }).kind).toBe("redirect-signin");
  });
});

function blanked(sentence: string, target: string): string {
  return sentence.replace(new RegExp(target, "gi"), "_____");
}
