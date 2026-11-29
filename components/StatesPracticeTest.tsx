"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { StatesMap, type StatesMapFrame, type StatesMapShape } from "@/components/StatesMap";
import { ColonySpellBox } from "@/components/ColonySpell";
import { ReadFirst } from "@/components/ReadFirst";
import { StuckHelpPanel } from "@/components/ui/StuckHelpPanel";
import { useKidPrefs } from "@/components/ui/KidPrefs";
import { STATES_PROGRESS_KEY, mergeProgress, progressFromUnknown, type StateSkill } from "@/lib/content/states-progress";
import type { StuckHelp } from "@/lib/help/ladder";
import { coloniesFinishedPayload, coloniesItemFormat, payloadFits } from "@/lib/practice/colonies-log";
import type { GradeResult, StudentQuestion } from "@/lib/practice/types";
import { playSound } from "@/lib/ui/sounds";

type Lesson = { lesson: number; title: string; learn: { term: string; explain: string }[] };
type Outcome = { q: StudentQuestion; firstTry: boolean; exact: boolean; misses: number; revealed: boolean; expected: string[]; typed: string[] };
type Phase = "intro" | "learn" | "loading" | "test" | "results";
type QuizMap = StatesMapFrame & { shapes: StatesMapShape[] };

const missedKey = (chapterId: string) => `mae-practice-missed:${chapterId}`;
const learnedKey = (chapterId: string) => `mae-practice-learned:${chapterId}`;

function logPractice(chapterId: string, detail: string, extra: Record<string, unknown>) {
  void fetch("/api/engine/events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      entry: "practice-test",
      events: [{ id: crypto.randomUUID(), type: "game_event", activityId: chapterId, payload: { game_id: "practice-test", chapter_id: chapterId, detail, ...extra } }],
    }),
  }).catch(() => undefined);
}

function promptText(q: StudentQuestion): string {
  const base = q.text.replace(/___/g, "blank");
  if (q.spellFormat === "choice" && q.choices?.length) return `${base} ${q.choices.join(". ")}.`;
  if (q.activity === "map-name" && q.wordBank?.length) return `${base} ${q.wordBank.join(". ")}.`;
  return base;
}

function skillFor(q: StudentQuestion): { stateId: string; skill: StateSkill } | null {
  const match = /^(tap|map|spell)-([a-z]{2})$/.exec(q.factId);
  if (!match?.[1] || !match[2]) return null;
  if (match[1] === "tap") return { stateId: match[2], skill: "find" };
  if (match[1] === "map") return { stateId: match[2], skill: "name" };
  return { stateId: match[2], skill: "spell" };
}

function rememberSkill(stateId: string, skill: StateSkill) {
  try {
    const local = progressFromUnknown(JSON.parse(window.localStorage.getItem(STATES_PROGRESS_KEY) ?? "null"));
    const next = mergeProgress(local, { skills: { [stateId]: [skill] }, bestSeconds: null, bestPlaced: 0 });
    window.localStorage.setItem(STATES_PROGRESS_KEY, JSON.stringify(next));
  } catch {
    /* private mode */
  }
  void fetch("/api/engine/states-progress", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ stateId, skill }),
  }).catch(() => undefined);
}

function isQuizMap(value: unknown): value is QuizMap {
  if (!value || typeof value !== "object") return false;
  const map = value as QuizMap;
  return typeof map.viewBox === "string" && typeof map.width === "number" && Array.isArray(map.shapes);
}

async function gradeRemote(qid: string, response: string, misses: number): Promise<{ correct: boolean; exact: boolean; why: string; help: StuckHelp | null; expected: string }> {
  const res = await fetch("/api/engine/practice-test", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ check: { qid, responses: [response], misses } }),
  });
  if (!res.ok) throw new Error("check");
  const json = (await res.json()) as { result: GradeResult; help: StuckHelp | null; why?: string | null };
  return {
    correct: json.result.correct,
    exact: json.result.exact,
    why: json.why ?? "",
    help: json.help,
    expected: json.result.slots[0]?.expected ?? "",
  };
}

export function StatesPracticeTest({
  chapterId,
  lessons,
  startMode,
  bankSize,
  intro,
}: {
  chapterId: string;
  lessons: Lesson[];
  startMode: "full" | "retry" | "review";
  bankSize: number;
  intro?: { heading: string; body: string };
}) {
  const prefs = useKidPrefs();
  const [phase, setPhase] = useState<Phase>("intro");
  const [lessonIdx, setLessonIdx] = useState(0);
  const [learnedBefore, setLearnedBefore] = useState(false);
  const [savedMissed, setSavedMissed] = useState<string[]>([]);
  const [mode, setMode] = useState<"full" | "retry" | "review">(startMode);
  const [queue, setQueue] = useState<StudentQuestion[]>([]);
  const [map, setMap] = useState<QuizMap | null>(null);
  const [idx, setIdx] = useState(0);
  const [outcomes, setOutcomes] = useState<Record<string, Outcome>>({});
  const [error, setError] = useState("");
  const [caughtUp, setCaughtUp] = useState(false);
  const startedAt = useRef(Date.now());
  const requeued = useRef<Set<string>>(new Set());
  const seenIds = useRef<string[]>([]);

  useEffect(() => {
    try {
      setLearnedBefore(window.localStorage.getItem(learnedKey(chapterId)) === "1");
      setSavedMissed(JSON.parse(window.localStorage.getItem(missedKey(chapterId)) ?? "[]") as string[]);
    } catch {
      /* private mode */
    }
  }, [chapterId]);

  const finish = useCallback((all: Record<string, Outcome>, modeNow: "full" | "retry" | "review") => {
    const list = Object.values(all);
    const byLesson = lessons.map((lesson) => {
      const rows = list.filter((row) => row.q.lesson === lesson.lesson);
      return { lesson: lesson.lesson, right: rows.filter((row) => row.firstTry).length, total: rows.length };
    });
    const missed = list.filter((row) => !row.firstTry).map((row) => row.q.factId);
    const misspelled = list.filter((row) => row.firstTry && !row.exact).map((row) => row.q.factId);
    if (modeNow === "review") {
      void fetch("/api/engine/practice-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ review: { chapterId, results: list.map((row) => ({ factId: row.q.factId, correct: row.firstTry })) } }),
      }).catch(() => undefined);
    } else {
      try {
        window.localStorage.setItem(missedKey(chapterId), JSON.stringify([...new Set([...missed, ...misspelled])]));
      } catch {
        /* ignore */
      }
    }
    setSavedMissed([...new Set([...missed, ...misspelled])]);
    const formats = list.map((row) => `${row.q.factId}:${coloniesItemFormat(row.q)}`);
    const score = list.filter((row) => row.firstTry).length;
    const minutes = Math.round((Date.now() - startedAt.current) / 60000);
    const payload = coloniesFinishedPayload({
      chapterId,
      mode: modeNow,
      score,
      total: list.length,
      exactSpelling: list.filter((row) => row.firstTry && row.exact).length,
      byLesson,
      missed,
      misspelled,
      formats,
      minutes,
      seen: modeNow === "full" ? seenIds.current : undefined,
    });
    logPractice(chapterId, "finished", payloadFits(payload) ? payload : { ...payload, formats: undefined });
    setPhase("results");
  }, [chapterId, lessons]);

  const start = useCallback(async (nextMode: "full" | "retry" | "review", factIds?: string[]) => {
    setPhase("loading");
    setError("");
    setMode(nextMode);
    try {
      const res = await fetch("/api/engine/practice-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ attempt: { chapterId, factIds: nextMode === "retry" ? factIds : undefined, review: nextMode === "review" ? true : undefined } }),
      });
      const json = (await res.json()) as { questions?: StudentQuestion[]; none?: boolean; map?: unknown };
      if (res.ok && json.none) {
        setCaughtUp(true);
        setPhase("intro");
        return;
      }
      if (!res.ok || !json.questions?.length) throw new Error("load");
      setQueue(json.questions);
      seenIds.current = [...new Set(json.questions.map((q) => q.factId))];
      setMap(isQuizMap(json.map) ? json.map : null);
      setIdx(0);
      setOutcomes({});
      requeued.current = new Set();
      startedAt.current = Date.now();
      setPhase("test");
      logPractice(chapterId, "started", { mode: nextMode, questions: json.questions.length });
    } catch {
      setError("Hmm, the check didn't load. Tap to try again.");
      setPhase("intro");
    }
  }, [chapterId]);

  function finishLearn() {
    try {
      window.localStorage.setItem(learnedKey(chapterId), "1");
    } catch {
      /* ignore */
    }
    logPractice(chapterId, "learn_done", {});
    void start("full");
  }

  function commit(row: Outcome, nextIndex: number, queueNow: StudentQuestion[]) {
    const next = { ...outcomes };
    const prior = next[row.q.factId];
    if (prior) next[row.q.factId] = { ...prior, misses: prior.misses + row.misses };
    else {
      next[row.q.factId] = row;
      logPractice(chapterId, "answered", { item: row.q.factId, format: coloniesItemFormat(row.q), correct: row.firstTry });
      if (row.firstTry) {
        const award = skillFor(row.q);
        if (award) rememberSkill(award.stateId, award.skill);
      }
    }
    setOutcomes(next);
    if (nextIndex < queueNow.length) setIdx(nextIndex);
    else finish(next, mode);
  }

  function onOne(row: Outcome, again: boolean, nextIndex: number) {
    let queueNow = queue;
    if (again && !requeued.current.has(row.q.factId)) {
      requeued.current.add(row.q.factId);
      queueNow = [...queue, row.q];
      setQueue(queueNow);
    }
    commit(row, nextIndex, queueNow);
  }

  if (phase === "intro" && startMode === "review") {
    return (
      <div className="card">
        <h2>Quick review</h2>
        {caughtUp ? (
          <>
            <p>You&apos;re all caught up on the states. Nice work! These will come back in a few days.</p>
            <p><a className="btn" href="/study">Back to Today</a></p>
          </>
        ) : (
          <>
            <p>A few states from your practice check are ready to practice again.</p>
            {error ? <p role="alert">{error}</p> : null}
            <p><button type="button" className="btn" onClick={() => void start("review")}>🧠 Start the quick review</button></p>
          </>
        )}
      </div>
    );
  }

  if (phase === "intro") {
    return (
      <div className="card">
        <h2>{intro?.heading ?? "Practice check: all 50 states"}</h2>
        <p>{intro?.body}</p>
        <p className="kid-kicker">{bankSize} questions in the bank. Each check picks 15 and mixes them up.</p>
        {error ? <p role="alert">{error}</p> : null}
        <p>
          <button type="button" className="btn" onClick={() => setPhase("learn")}>📖 Learn it first</button>{" "}
          {learnedBefore ? <button type="button" className="btn secondary" onClick={() => void start("full")}>📝 Take the practice check</button> : null}{" "}
          {savedMissed.length ? <button type="button" className="btn secondary" onClick={() => void start("retry", savedMissed)}>🔁 Retry the ones I missed ({savedMissed.length})</button> : null}
        </p>
      </div>
    );
  }

  if (phase === "learn") {
    const lesson = lessons[lessonIdx];
    if (!lesson) return null;
    return (
      <div className="card">
        <p className="kid-kicker">Learn it · Lesson {lesson.lesson} of {lessons.length}</p>
        <h2>{lesson.title}</h2>
        <ul>
          {lesson.learn.map((item) => <li key={item.term}><strong>{item.term}</strong></li>)}
        </ul>
        <ReadFirst text={lesson.learn.map((item) => item.explain).join(" ")}>
          {(ready) => (
            <p>
              <button
                type="button"
                className="btn"
                disabled={!ready}
                onClick={() => {
                  if (lessonIdx + 1 < lessons.length) setLessonIdx(lessonIdx + 1);
                  else finishLearn();
                }}
              >
                {lessonIdx + 1 < lessons.length ? "Next lesson →" : "Start the practice check →"}
              </button>
            </p>
          )}
        </ReadFirst>
      </div>
    );
  }

  if (phase === "loading") return <div className="card"><p>Getting your check ready…</p></div>;

  if (phase === "test") {
    const q = queue[idx];
    if (!q) return <div className="card"><p>Getting your check ready…</p></div>;
    const lessonTitle = lessons.find((lesson) => lesson.lesson === q.lesson)?.title ?? "";
    return (
      <div>
        <p className="kid-kicker">Lesson {q.lesson}: {lessonTitle} · Question {idx + 1} of {queue.length}</p>
        <OneQuestion
          key={`${q.qid}:${idx}`}
          q={q}
          map={map}
          onDone={(row, again) => onOne(row, again, idx + 1)}
          speak={prefs.speak}
          soundOn={prefs.soundOn}
        />
      </div>
    );
  }

  const list = Object.values(outcomes);
  const right = list.filter((row) => row.firstTry).length;
  const missedCount = list.filter((row) => !row.firstTry).length;
  return (
    <div className="card" role="status">
      <h2>{mode === "review" ? "Review done!" : "Practice check done!"}</h2>
      <p><strong>{right} of {list.length}</strong> right on the first try.</p>
      <table className="pt-table">
        <tbody>
          {lessons.map((lesson) => {
            const rows = list.filter((row) => row.q.lesson === lesson.lesson);
            if (!rows.length) return null;
            return (
              <tr key={lesson.lesson}>
                <td>Lesson {lesson.lesson}: {lesson.title}</td>
                <td>{rows.filter((row) => row.firstTry).length} / {rows.length}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {missedCount ? <p>The ones you missed come back in quick review. No peeking at the answers here.</p> : <p>You got every one on the first try.</p>}
      <p>
        {savedMissed.length ? <button type="button" className="btn" onClick={() => void start("retry", savedMissed)}>🔁 Retry missed</button> : null}{" "}
        <button type="button" className="btn secondary" onClick={() => void start("full")}>📝 New practice check</button>{" "}
        <a className="btn secondary" href="/study/ss.states">Back to the map</a>
      </p>
    </div>
  );
}

function OneQuestion({
  q,
  map,
  onDone,
  speak,
  soundOn,
}: {
  q: StudentQuestion;
  map: QuizMap | null;
  onDone: (row: Outcome, again: boolean) => void;
  speak: (text: string, opts?: { rate?: number }) => void;
  soundOn: boolean;
}) {
  const [value, setValue] = useState("");
  const [misses, setMisses] = useState(0);
  const [help, setHelp] = useState<StuckHelp | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [message, setMessage] = useState("");
  const [why, setWhy] = useState("");
  const [correct, setCorrect] = useState(false);
  const [exact, setExact] = useState(false);
  const [expected, setExpected] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const heard = useRef(false);
  const onSpell = useCallback((next: string) => setValue(next), []);
  const text = promptText(q);
  const showMap = q.activity === "map-name" || q.activity === "map-tap";

  useEffect(() => {
    if (q.clip && !heard.current) {
      heard.current = true;
      speak(q.clip);
    }
  }, [q.clip, speak]);

  useEffect(() => {
    const spoken = help && "speak" in help && typeof help.speak === "string" ? help.speak : "";
    if (spoken) speak(spoken, { rate: 0.7 });
  }, [help, speak]);

  async function check() {
    setSending(true);
    try {
      const result = await gradeRemote(q.qid, value, misses);
      if (result.correct) {
        setCorrect(true);
        setExact(result.exact);
        setExpected(result.expected ? [result.expected] : []);
        setWhy(result.why);
        const note = q.activity === "spell" ? "Yes! Spelled just right." : "Yes! That's right.";
        setMessage(note);
        speak(result.why ? `${note} ${result.why}` : note);
        playSound("pair", soundOn);
        return;
      }
      const nextMisses = misses + 1;
      setMisses(nextMisses);
      setHelp(result.help);
      setMessage(result.help ? "" : "Not yet. Read every word again, slowly.");
      playSound("wrong", soundOn);
    } catch {
      setMessage("Hmm, that didn't send. Try again.");
    } finally {
      setSending(false);
    }
  }

  function showMe() {
    if (!help?.reveal) return;
    setRevealed(true);
    const response = Array.isArray(help.reveal.response) ? help.reveal.response.map(String) : [];
    setExpected(response);
    if (q.activity === "map-tap" && response[0]) setValue(response[0]);
    speak(`${help.reveal.answer}. ${help.reveal.why}`);
  }

  function done(wasRevealed: boolean) {
    const firstTry = misses === 0 && !wasRevealed && correct;
    onDone({
      q,
      firstTry,
      exact: firstTry && exact,
      misses,
      revealed: wasRevealed,
      expected: expected.length ? expected : [value],
      typed: [value],
    }, wasRevealed || misses >= 4);
  }

  return (
    <div className="card">
      <ReadFirst text={text}>
        {(ready) => (
          <>
            {showMap && map ? (
              <StatesMap
                frame={{ viewBox: map.viewBox, width: map.width, height: map.height }}
                shapes={map.shapes}
                highlightId={q.activity === "map-name" ? q.highlightId : value}
                selectedIds={q.activity === "map-tap" && value ? [value] : []}
                interactive={q.activity === "map-tap" && ready && !correct && !revealed}
                onSelect={setValue}
              />
            ) : null}
            {showMap && !map ? <p role="alert">The map didn&apos;t load. Tap to try the check again.</p> : null}
            {q.activity === "map-name" ? (
              <>
                <p>
                  <input aria-label="State name" className="pt-blank" value={value} disabled={!ready || correct || revealed} onChange={(event) => setValue(event.target.value)} style={{ minWidth: 180 }} />
                </p>
                {q.wordBank ? (
                  <p>
                    <span className="kid-kicker">Word bank: </span>
                    {q.wordBank.map((word) => (
                      <button key={word} type="button" className="btn secondary" style={{ margin: 3 }} disabled={!ready || correct || revealed} onClick={() => setValue(word)}>{word}</button>
                    ))}
                  </p>
                ) : null}
              </>
            ) : null}
            {q.activity === "map-tap" ? <p className="kid-kicker">{value ? "Shape picked." : "Tap the state on the map."}</p> : null}
            {q.activity === "spell" && q.spellFormat ? (
              <ColonySpellBox
                format={q.spellFormat}
                shown={q.shown}
                tiles={q.tiles}
                choices={q.choices}
                disabled={!ready || correct || revealed}
                hearLabel="Hear the state"
                typeLabel="Type the state"
                onValue={onSpell}
                onHear={q.clip ? () => speak(q.clip ?? "") : undefined}
              />
            ) : null}
            <p>
              {!correct && !revealed ? (
                <button type="button" className="btn" disabled={!ready || sending || !value.trim()} onClick={() => void check()}>{sending ? "Checking…" : "Check"}</button>
              ) : (
                <button type="button" className="btn" onClick={() => done(revealed)}>Next →</button>
              )}
            </p>
          </>
        )}
      </ReadFirst>
      {message ? <p role="status">{message}</p> : null}
      {why ? <p className="story-hook">💡 {why}</p> : null}
      {!correct && !revealed ? <StuckHelpPanel help={help} revealed={revealed} onShowMe={showMe} onSkip={() => done(true)} /> : null}
    </div>
  );
}
