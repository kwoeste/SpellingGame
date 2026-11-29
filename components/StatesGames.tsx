"use client";

import { useEffect, useMemo, useState } from "react";
import { ColonySpellBox } from "@/components/ColonySpell";
import { StatesMap } from "@/components/StatesMap";
import { ReadFirst } from "@/components/ReadFirst";
import { ConfettiLayer } from "@/components/ui/ConfettiBurst";
import { StuckHelpPanel } from "@/components/ui/StuckHelpPanel";
import { useKidPrefs } from "@/components/ui/KidPrefs";
import { gradeStateSpell, stateBlankIndexes, stateChoices, stateShown, stateSpellEqual, stateTiles, STATE_SPELL_CUE } from "@/lib/content/states-spell";
import { seededRandom, seededShuffle } from "@/lib/content/shuffle";
import { binGameHelp, spellingHelp } from "@/lib/help/games";
import type { StuckHelp } from "@/lib/help/ladder";
import { assignTestFormats, type TestFormat } from "@/lib/spelling/formats";
import { playSound } from "@/lib/ui/sounds";
import { formatClock, logStates, regionClass, shapePaint, type PlayFrame, type PlayRegion, type PlayShape, type PlayState } from "@/components/states-shared";

type Award = (id: string, skill: "find" | "name" | "spell" | "shape" | "neighbors" | "region") => void;

function useRound(seedKey: string) {
  const [seed, setSeed] = useState(1);
  return { seed, remix: () => setSeed((n) => n + 1), key: `${seedKey}:${seed}` };
}

function RegionBar({
  regions,
  unlocked,
  value,
  onChange,
}: {
  regions: PlayRegion[];
  unlocked: string[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <p>
      {regions.map((region) => {
        const open = unlocked.includes(region.id);
        return (
          <button key={region.id} type="button" className={value === region.id ? "btn" : "btn secondary"} disabled={!open} style={{ margin: 4 }} onClick={() => onChange(region.id)}>
            {open ? region.name : `${region.name} locked`}
          </button>
        );
      })}
      {unlocked.length > 1 ? (
        <button type="button" className={value === "all" ? "btn" : "btn secondary"} style={{ margin: 4 }} onClick={() => onChange("all")}>
          All open
        </button>
      ) : null}
    </p>
  );
}

function poolFor(states: PlayState[], unlocked: string[], regionId: string): PlayState[] {
  return states.filter((state) => unlocked.includes(state.regionId) && (regionId === "all" || state.regionId === regionId));
}

export function FindGame({
  states,
  regions,
  shapes,
  frame,
  unlocked,
  prompt,
  onAward,
}: {
  states: PlayState[];
  regions: PlayRegion[];
  shapes: PlayShape[];
  frame: PlayFrame;
  unlocked: string[];
  prompt: string;
  onAward: Award;
}) {
  const prefs = useKidPrefs();
  const { seed, remix, key } = useRound("find");
  const [regionId, setRegionId] = useState(unlocked[0] ?? "northeast");
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState("");
  const [score, setScore] = useState(0);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  const order = useMemo(() => seededShuffle(poolFor(states, unlocked, regionId), key), [states, unlocked, regionId, key]);
  const state = order[index];
  const paint = shapePaint(shapes);
  const text = state ? `${prompt} ${state.name}.` : prompt;

  function advance(correct: boolean) {
    if (!state) return;
    const next = score + (correct ? 1 : 0);
    setScore(next);
    setMessage(correct ? "Yes! That's right." : `Not yet. That shape is ${state.name}.`);
    prefs.speak(correct ? "Yes! That's right." : `That shape is ${state.name}.`);
    playSound(correct ? "pair" : "wrong", prefs.soundOn);
    if (correct) onAward(state.id, "find");
    logStates("find", "answered", { stateId: state.id, correct });
    if (index + 1 >= order.length) {
      setDone(true);
      logStates("find", "finished", { score: next, total: order.length });
      return;
    }
    setIndex(index + 1);
    setPicked("");
  }

  if (!state && !done) return <p>This region is still locked.</p>;
  return (
    <section className="card">
      {done ? <ConfettiLayer fire /> : null}
      <h2>Find it</h2>
      <RegionBar regions={regions} unlocked={unlocked} value={regionId} onChange={(id) => { setRegionId(id); setIndex(0); setDone(false); setScore(0); setPicked(""); remix(); }} />
      <p className="kid-kicker">State {Math.min(index + 1, order.length)} of {order.length}</p>
      <StatesMap frame={frame} shapes={shapes} fills={paint.fills} strokes={paint.strokes} highlightId={picked} selectedIds={picked ? [picked] : []} interactive={!done} onSelect={setPicked} />
      {done ? <p role="status">You found {score} of {order.length}.</p> : (
        <ReadFirst text={text}>
          {(ready) => (
            <>
              <p>
                <button type="button" className="btn secondary" onClick={() => prefs.speak(state.name)}>🔊 Hear the state</button>
              </p>
              <p className="kid-kicker">{picked ? "Shape picked. Tap Check." : "Tap the state on the map."}</p>
              <button type="button" className="btn" disabled={!ready || !picked} onClick={() => advance(picked === state.id)}>Check</button>
            </>
          )}
        </ReadFirst>
      )}
      {message ? <p role="status">{message}</p> : null}
      <p><button type="button" className="btn secondary" onClick={() => { setIndex(0); setDone(false); setScore(0); setMessage(""); setPicked(""); remix(); }}>Mix them up</button></p>
    </section>
  );
}

export function NameGame({
  states,
  regions,
  shapes,
  frame,
  unlocked,
  prompt,
  onAward,
}: {
  states: PlayState[];
  regions: PlayRegion[];
  shapes: PlayShape[];
  frame: PlayFrame;
  unlocked: string[];
  prompt: string;
  onAward: Award;
}) {
  const prefs = useKidPrefs();
  const { seed, remix, key } = useRound("name");
  const [regionId, setRegionId] = useState(unlocked[0] ?? "northeast");
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState("");
  const [typed, setTyped] = useState("");
  const [score, setScore] = useState(0);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  const order = useMemo(() => seededShuffle(poolFor(states, unlocked, regionId), key), [states, unlocked, regionId, key]);
  const state = order[index];
  const choices = useMemo(() => {
    if (!state) return [];
    const others = seededShuffle(states.filter((item) => item.id !== state.id), `${key}:${state.id}`).slice(0, 3);
    return seededShuffle([state, ...others], `${key}:bank:${state.id}`).map((item) => item.name);
  }, [state, states, key]);
  const paint = shapePaint(shapes);

  function advance(correct: boolean) {
    if (!state) return;
    const next = score + (correct ? 1 : 0);
    setScore(next);
    setMessage(correct ? "Yes! That's right." : `Not yet. That shape is ${state.name}.`);
    prefs.speak(correct ? "Yes! That's right." : `That shape is ${state.name}.`);
    playSound(correct ? "pair" : "wrong", prefs.soundOn);
    if (correct) onAward(state.id, "name");
    logStates("name", "answered", { stateId: state.id, correct });
    if (index + 1 >= order.length) {
      setDone(true);
      logStates("name", "finished", { score: next, total: order.length });
      return;
    }
    setIndex(index + 1);
    setPicked("");
    setTyped("");
  }

  if (!state && !done) return <p>This region is still locked.</p>;
  return (
    <section className="card">
      {done ? <ConfettiLayer fire /> : null}
      <h2>Name it</h2>
      <RegionBar regions={regions} unlocked={unlocked} value={regionId} onChange={(id) => { setRegionId(id); setIndex(0); setDone(false); setScore(0); remix(); }} />
      <p className="kid-kicker">State {Math.min(index + 1, order.length)} of {order.length}</p>
      {state ? <StatesMap frame={frame} shapes={shapes} fills={paint.fills} strokes={paint.strokes} highlightId={state.id} /> : null}
      {done ? <p role="status">You named {score} of {order.length}.</p> : state ? (
        <ReadFirst text={prompt}>
          {(ready) => (
            <>
              <p>
                {choices.map((name) => (
                  <button key={name} type="button" className={picked === name ? "btn" : "btn secondary"} disabled={!ready} style={{ margin: 4 }} onClick={() => setPicked(name)}>{name}</button>
                ))}
              </p>
              <p><input aria-label="Type the state name" className="pt-blank" value={typed} disabled={!ready} onChange={(event) => setTyped(event.target.value)} /></p>
              <button type="button" className="btn" disabled={!ready || (!picked && !typed.trim())} onClick={() => advance(stateSpellEqual(typed.trim() || picked, state.name))}>Check</button>
            </>
          )}
        </ReadFirst>
      ) : null}
      {message ? <p role="status">{message}</p> : null}
    </section>
  );
}

export function SortGame({
  states,
  regions,
  unlocked,
  prompt,
  onAward,
}: {
  states: PlayState[];
  regions: PlayRegion[];
  unlocked: string[];
  prompt: string;
  onAward: Award;
}) {
  const prefs = useKidPrefs();
  const { seed, remix } = useRound("sort");
  const [placed, setPlaced] = useState<Record<string, string>>({});
  const [picked, setPicked] = useState("");
  const [wrong, setWrong] = useState<Set<string>>(new Set());
  const [misses, setMisses] = useState(0);
  const [help, setHelp] = useState<(StuckHelp & { place?: Record<string, string> }) | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [message, setMessage] = useState("");
  const [won, setWon] = useState(false);
  const order = useMemo(() => {
    const pickedStates: PlayState[] = [];
    for (const regionId of unlocked) {
      pickedStates.push(...seededShuffle(states.filter((state) => state.regionId === regionId), `sort:${seed}:${regionId}`).slice(0, 3));
    }
    return seededShuffle(pickedStates, `sort:${seed}`);
  }, [states, unlocked, seed]);
  const items = order.map((state) => ({ label: state.name, bin: state.regionName }));
  const leftover = order.filter((state) => !placed[state.name]);

  function place(name: string, regionName: string) {
    setPlaced((prev) => ({ ...prev, [name]: regionName }));
    setPicked("");
    setWrong(new Set());
    setMessage("");
    playSound("pair", prefs.soundOn);
  }

  function check() {
    const bad = items.filter((item) => placed[item.label] !== item.bin).map((item) => item.label);
    if (bad.length === 0) {
      setWon(true);
      setHelp(null);
      setMessage("Yes! Every state is in its region.");
      prefs.speak("Yes! Every state is in its region.");
      playSound("fanfare", prefs.soundOn);
      for (const state of order) onAward(state.id, "region");
      logStates("sort", "finished", { score: order.length, total: order.length });
      return;
    }
    const nextMisses = misses + 1;
    setMisses(nextMisses);
    setWrong(new Set(bad));
    const nextHelp = binGameHelp(items, placed, nextMisses);
    if (nextHelp?.place) setPlaced((prev) => ({ ...prev, ...nextHelp.place }));
    setHelp(nextHelp);
    setMessage(bad.length === 1 ? "Not yet. One card needs a new region." : `Not yet. ${bad.length} cards need a new region.`);
    playSound("wrong", prefs.soundOn);
  }

  return (
    <section className="card">
      {won ? <ConfettiLayer fire /> : null}
      <h2>Sort the regions</h2>
      <ReadFirst text={prompt}>
        {(ready) => (
          <>
            <div className="chips">
              {leftover.map((state) => (
                <button
                  key={state.id}
                  type="button"
                  draggable={ready}
                  className={`tile ${picked === state.name ? "selected" : ""}`}
                  disabled={!ready}
                  onClick={() => setPicked(state.name)}
                  onDragStart={(event) => {
                    event.dataTransfer.setData("text/plain", state.name);
                    setPicked(state.name);
                  }}
                >
                  {state.name}
                </button>
              ))}
            </div>
            <div className="grid cols-3">
              {regions.filter((region) => unlocked.includes(region.id)).map((region) => (
                <div
                  key={region.id}
                  className={`drop ${regionClass(region.id)}`}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    event.preventDefault();
                    const name = event.dataTransfer.getData("text/plain") || picked;
                    if (ready && name) place(name, region.name);
                  }}
                  onClick={() => { if (ready && picked) place(picked, region.name); }}
                >
                  <strong>{region.name}</strong>
                  {order.filter((state) => placed[state.name] === region.name).map((state) => (
                    <p key={state.id} className={wrong.has(state.name) ? "misplaced" : ""}>
                      {state.name}{" "}
                      <button type="button" className="btn secondary" onClick={(event) => {
                        event.stopPropagation();
                        setPlaced((prev) => {
                          const next = { ...prev };
                          delete next[state.name];
                          return next;
                        });
                      }}>Move</button>
                    </p>
                  ))}
                </div>
              ))}
            </div>
            <p>
              <button type="button" className="btn" disabled={!ready || leftover.length > 0} onClick={check}>Check</button>{" "}
              <button type="button" className="btn secondary" onClick={() => { remix(); setPlaced({}); setWon(false); setMisses(0); setHelp(null); setRevealed(false); setMessage(""); }}>Mix them up</button>
            </p>
          </>
        )}
      </ReadFirst>
      {message ? <p role="status">{message}</p> : null}
      {won ? null : (
        <StuckHelpPanel
          help={help}
          revealed={revealed}
          onShowMe={() => {
            if (!help?.reveal) return;
            setRevealed(true);
            setPlaced(help.reveal.response as Record<string, string>);
            setWrong(new Set());
            prefs.speak(help.reveal.answer);
          }}
        />
      )}
    </section>
  );
}

export function ShapeGame({
  states,
  regions,
  shapes,
  frame,
  unlocked,
  prompt,
  onAward,
}: {
  states: PlayState[];
  regions: PlayRegion[];
  shapes: PlayShape[];
  frame: PlayFrame;
  unlocked: string[];
  prompt: string;
  onAward: Award;
}) {
  const prefs = useKidPrefs();
  const { remix, key } = useRound("shape");
  const [regionId, setRegionId] = useState(unlocked[0] ?? "northeast");
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState("");
  const [score, setScore] = useState(0);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  const order = useMemo(() => seededShuffle(poolFor(states, unlocked, regionId), key), [states, unlocked, regionId, key]);
  const state = order[index];
  const shape = shapes.find((item) => item.id === state?.id);
  const choices = useMemo(() => {
    if (!state) return [];
    const others = seededShuffle(poolFor(states, unlocked, "all").filter((item) => item.id !== state.id), `${key}:${state.id}`).slice(0, 3);
    return seededShuffle([state, ...others], `${key}:choice:${state.id}`);
  }, [state, states, unlocked, key]);

  function advance(correct: boolean) {
    if (!state) return;
    const next = score + (correct ? 1 : 0);
    setScore(next);
    setMessage(correct ? "Yes! That's right." : `Not yet. That outline is ${state.name}.`);
    prefs.speak(correct ? "Yes! That's right." : `That outline is ${state.name}.`);
    playSound(correct ? "pair" : "wrong", prefs.soundOn);
    if (correct) onAward(state.id, "shape");
    logStates("shape", "answered", { stateId: state.id, correct });
    if (index + 1 >= order.length) {
      setDone(true);
      return;
    }
    setIndex(index + 1);
    setPicked("");
  }

  if (!state || !shape) return <p>This region is still locked.</p>;
  return (
    <section className="card">
      {done ? <ConfettiLayer fire /> : null}
      <h2>Shape match</h2>
      <RegionBar regions={regions} unlocked={unlocked} value={regionId} onChange={(id) => { setRegionId(id); setIndex(0); setDone(false); setScore(0); setPicked(""); remix(); }} />
      <StatesMap frame={frame} shapes={[shape]} fills={{ [shape.id]: shape.fill }} strokes={{ [shape.id]: shape.stroke }} fit />
      {done ? <p role="status">You matched {score} of {order.length}.</p> : (
        <ReadFirst text={prompt}>
          {(ready) => (
            <>
              <p>
                {choices.map((item) => (
                  <button key={item.id} type="button" className={picked === item.id ? "btn" : "btn secondary"} disabled={!ready} style={{ margin: 4 }} onClick={() => setPicked(item.id)}>{item.name}</button>
                ))}
              </p>
              <button type="button" className="btn" disabled={!ready || !picked} onClick={() => advance(picked === state.id)}>Check</button>
            </>
          )}
        </ReadFirst>
      )}
      {message ? <p role="status">{message}</p> : null}
    </section>
  );
}

export function NeighborsGame({
  states,
  regions,
  shapes,
  frame,
  unlocked,
  prompt,
  onAward,
}: {
  states: PlayState[];
  regions: PlayRegion[];
  shapes: PlayShape[];
  frame: PlayFrame;
  unlocked: string[];
  prompt: string;
  onAward: Award;
}) {
  const prefs = useKidPrefs();
  const { remix, key } = useRound("neighbors");
  const [regionId, setRegionId] = useState(unlocked[0] ?? "northeast");
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string[]>([]);
  const [score, setScore] = useState(0);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  const order = useMemo(() => seededShuffle(poolFor(states, unlocked, regionId), key), [states, unlocked, regionId, key]);
  const state = order[index];
  const choices = useMemo(() => {
    if (!state) return [];
    const friends = seededShuffle(states.filter((item) => state.neighbors.includes(item.id)), `${key}:yes:${state.id}`).slice(0, 2);
    const decoys = seededShuffle(states.filter((item) => item.id !== state.id && !state.neighbors.includes(item.id)), `${key}:no:${state.id}`).slice(0, 4 - friends.length);
    return seededShuffle([...friends, ...decoys], `${key}:mix:${state.id}`);
  }, [state, states, key]);
  const answers = choices.filter((item) => state?.neighbors.includes(item.id)).map((item) => item.id);
  const paint = shapePaint(shapes);

  function toggle(id: string) {
    setPicked((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  }

  function sameSet(left: string[], right: string[]): boolean {
    return left.length === right.length && left.every((id) => right.includes(id));
  }

  function advance(correct: boolean) {
    if (!state) return;
    const next = score + (correct ? 1 : 0);
    setScore(next);
    setMessage(correct ? "Yes! That's right." : state.touches);
    prefs.speak(correct ? "Yes! That's right." : state.touches);
    playSound(correct ? "pair" : "wrong", prefs.soundOn);
    if (correct) onAward(state.id, "neighbors");
    logStates("neighbors", "answered", { stateId: state.id, correct });
    if (index + 1 >= order.length) {
      setDone(true);
      return;
    }
    setIndex(index + 1);
    setPicked([]);
  }

  if (!state && !done) return <p>This region is still locked.</p>;
  const text = state ? `${prompt} ${state.name}.` : prompt;
  return (
    <section className="card">
      {done ? <ConfettiLayer fire /> : null}
      <h2>Neighbors</h2>
      <RegionBar regions={regions} unlocked={unlocked} value={regionId} onChange={(id) => { setRegionId(id); setIndex(0); setDone(false); setScore(0); setPicked([]); remix(); }} />
      {state ? <StatesMap frame={frame} shapes={shapes} fills={paint.fills} strokes={paint.strokes} highlightId={state.id} /> : null}
      {done ? <p role="status">You got {score} of {order.length}.</p> : (
        <ReadFirst text={text}>
          {(ready) => (
            <>
              <p>
                {choices.map((item) => (
                  <button key={item.id} type="button" className={picked.includes(item.id) ? "btn" : "btn secondary"} disabled={!ready} style={{ margin: 4 }} onClick={() => toggle(item.id)}>{item.name}</button>
                ))}
              </p>
              <p>
                <button type="button" className="btn secondary" disabled={!ready} onClick={() => setPicked([])}>None of these</button>{" "}
                <button type="button" className="btn" disabled={!ready} onClick={() => advance(sameSet(picked, answers))}>Check</button>
              </p>
            </>
          )}
        </ReadFirst>
      )}
      {message ? <p role="status">{message}</p> : null}
    </section>
  );
}

export function SpellGame({
  states,
  regions,
  unlocked,
  prompt,
  onAward,
}: {
  states: PlayState[];
  regions: PlayRegion[];
  unlocked: string[];
  prompt: string;
  onAward: Award;
}) {
  const prefs = useKidPrefs();
  const { seed, remix, key } = useRound("spell");
  const [regionId, setRegionId] = useState(unlocked[0] ?? "northeast");
  const [index, setIndex] = useState(0);
  const [value, setValue] = useState("");
  const [score, setScore] = useState(0);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  const [help, setHelp] = useState<StuckHelp | null>(null);
  const [misses, setMisses] = useState(0);
  const order = useMemo(() => seededShuffle(poolFor(states, unlocked, regionId), key), [states, unlocked, regionId, key]);
  const formats = useMemo(() => assignTestFormats(order.length, seededRandom(`${key}:fmt`)), [order.length, key]);
  const state = order[index];
  const format: TestFormat = formats[index] ?? "listen";
  if (!state) return <p>This region is still locked.</p>;
  const shown = format === "blanks" ? stateShown(state.name, stateBlankIndexes(state.name, state.trickyAt, state.trickyLen)) : undefined;
  const tiles = format === "scramble" ? stateTiles(state.name, `${key}:${state.id}`) : undefined;
  const choices = format === "choice" ? stateChoices(state.name, state.oops, `${key}:${state.id}`) : undefined;
  const raw = format === "sentence" ? state.sentence : format === "listen" || format === "blanks" || format === "choice" || format === "scramble" ? STATE_SPELL_CUE[format] : state.sentence;
  const text = `${prompt} ${raw.replace(/___/g, "blank")}`;

  function check() {
    const graded = gradeStateSpell(state.name, format, value, state.trickyAt, state.trickyLen);
    if (graded.correct) {
      const next = score + (misses === 0 ? 1 : 0);
      setScore(next);
      setMessage("Yes! Spelled just right.");
      prefs.speak(`Yes! Spelled just right. ${state.name}`);
      playSound("pair", prefs.soundOn);
      if (misses === 0) onAward(state.id, "spell");
      logStates("spell", "answered", { stateId: state.id, correct: true, format });
      if (index + 1 >= order.length) {
        setDone(true);
        logStates("spell", "finished", { score: next, total: order.length });
        return;
      }
      setIndex(index + 1);
      setValue("");
      setMisses(0);
      setHelp(null);
      return;
    }
    const nextMisses = misses + 1;
    setMisses(nextMisses);
    const nextHelp = spellingHelp(state.name, nextMisses);
    setHelp(nextHelp);
    if (nextHelp && "speak" in nextHelp && nextHelp.speak) prefs.speak(nextHelp.speak, { rate: 0.7 });
    setMessage("Not yet. Check every letter.");
    playSound("wrong", prefs.soundOn);
    logStates("spell", "answered", { stateId: state.id, correct: false, format, misses: nextMisses });
  }

  return (
    <section className="card">
      {done ? <ConfettiLayer fire /> : null}
      <h2>Spell the state</h2>
      <RegionBar regions={regions} unlocked={unlocked} value={regionId} onChange={(id) => { setRegionId(id); setIndex(0); setDone(false); setScore(0); setHelp(null); setMisses(0); remix(); }} />
      {done ? <p role="status">You spelled {score} of {order.length} on the first try.</p> : (
        <>
          <p className="kid-kicker">Name {index + 1} of {order.length}</p>
          <ReadFirst text={text}>
            {(ready) => (
              <>
                <ColonySpellBox
                  key={`${state.id}:${format}:${key}`}
                  format={format}
                  shown={shown}
                  tiles={tiles}
                  choices={choices}
                  disabled={!ready}
                  hearLabel="Hear the state"
                  typeLabel="Type the state"
                  onValue={setValue}
                  onHear={format === "listen" ? () => prefs.speak(state.name) : undefined}
                />
                <p><button type="button" className="btn" disabled={!ready || !value.trim()} onClick={check}>Check</button></p>
              </>
            )}
          </ReadFirst>
          {message ? <p role="status">{message}</p> : null}
          <StuckHelpPanel
            help={help}
            revealed={false}
            onShowMe={() => {
              if (!help?.reveal) return;
              prefs.speak(`${help.reveal.answer}. ${help.reveal.why}`);
              setMessage(help.reveal.answer);
            }}
            onSkip={() => {
              setIndex((n) => Math.min(order.length - 1, n + 1));
              setValue("");
              setHelp(null);
              setMisses(0);
              setMessage("");
            }}
          />
        </>
      )}
    </section>
  );
}

export function CardGame({ cards, prompt }: { cards: { front: string; back: string }[]; prompt: string }) {
  const prefs = useKidPrefs();
  const { seed, remix } = useRound("cards");
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const order = useMemo(() => seededShuffle(cards, `cards:${seed}`).slice(0, 8), [cards, seed]);
  const card = order[index];
  if (!card) return null;
  return (
    <section className="card">
      <h2>Flashcards</h2>
      <p className="kid-kicker">Card {index + 1} of {order.length}</p>
      <ReadFirst text={prompt}>
        {() => (
          <ReadFirst text={card.front}>
            {(ready) => (
              <>
                <p style={{ fontSize: "1.3em" }}>{flipped ? card.back : "Tap Flip when you have an answer."}</p>
                <p>
                  <button type="button" className="btn" disabled={!ready} onClick={() => { setFlipped(true); prefs.speak(card.back); }}>Flip</button>{" "}
                  <button type="button" className="btn secondary" disabled={!flipped} onClick={() => {
                    if (index + 1 >= order.length) {
                      logStates("cards", "finished", { total: order.length });
                      remix();
                      setIndex(0);
                    } else setIndex(index + 1);
                    setFlipped(false);
                  }}>Next card</button>
                </p>
              </>
            )}
          </ReadFirst>
        )}
      </ReadFirst>
    </section>
  );
}

export function FillGame({
  states,
  shapes,
  frame,
  unlocked,
  prompt,
  bestSeconds,
  bestPlaced,
  onAward,
  onFinish,
}: {
  states: PlayState[];
  shapes: PlayShape[];
  frame: PlayFrame;
  unlocked: string[];
  prompt: string;
  bestSeconds: number | null;
  bestPlaced: number;
  onAward: Award;
  onFinish: (placed: number, seconds: number, complete: boolean) => void;
}) {
  const prefs = useKidPrefs();
  const [picked, setPicked] = useState("");
  const [placed, setPlaced] = useState<Record<string, boolean>>({});
  const [message, setMessage] = useState("");
  const [started, setStarted] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [done, setDone] = useState(false);
  const bank = states.filter((state) => unlocked.includes(state.regionId));
  const paint = shapePaint(shapes);
  const placedCount = Object.keys(placed).length;
  const seconds = started ? Math.round(((done ? now : Date.now()) - started) / 1000) : 0;

  useEffect(() => {
    if (!started || done) return;
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [started, done]);

  function finish(count: number, complete: boolean) {
    const elapsed = started ? Math.max(1, Math.round((Date.now() - started) / 1000)) : 0;
    setNow(Date.now());
    setDone(true);
    onFinish(count, elapsed, complete);
    logStates("fill", "finished", { placed: count, seconds: elapsed, complete });
    if (complete) prefs.speak("The map is full. You did it!");
  }

  function tap(id: string) {
    if (done || !picked || placed[id]) return;
    if (!started) setStarted(Date.now());
    const state = bank.find((item) => item.id === picked);
    if (!state || state.id !== id) {
      setMessage("Not yet. Try another shape.");
      playSound("wrong", prefs.soundOn);
      return;
    }
    const next = { ...placed, [id]: true };
    setPlaced(next);
    setPicked("");
    setMessage(`Yes! ${state.name}.`);
    prefs.speak("Yes! That's right.");
    playSound("pair", prefs.soundOn);
    onAward(id, "find");
    onAward(id, "name");
    if (Object.keys(next).length >= bank.length) finish(Object.keys(next).length, bank.length === 50);
  }

  return (
    <section className="card">
      {done && placedCount === bank.length ? <ConfettiLayer fire /> : null}
      <h2>Fill the map</h2>
      <p className="kid-kicker">Time {formatClock(seconds)} · Placed {placedCount} of {bank.length} open · Best placed {bestPlaced} of 50{bestSeconds ? ` · Best full time ${formatClock(bestSeconds)}` : ""}</p>
      <StatesMap
        frame={frame}
        shapes={shapes}
        fills={paint.fills}
        strokes={paint.strokes}
        labels={paint.labels}
        masteredIds={Object.keys(placed)}
        dimIds={shapes.filter((shape) => !bank.some((state) => state.id === shape.id)).map((shape) => shape.id)}
        interactive={!done}
        selectedIds={picked ? [picked] : []}
        onSelect={tap}
      />
      {done ? <p role="status">You placed {placedCount}. {placedCount === 50 ? "The map is full. You did it!" : "Unlock more regions to chase all 50."}</p> : (
        <ReadFirst text={prompt}>
          {(ready) => (
            <div className="chips">
              {bank.filter((state) => !placed[state.id]).map((state) => (
                <button key={state.id} type="button" className={`tile ${picked === state.id ? "selected" : ""}`} disabled={!ready} onClick={() => setPicked(state.id)}>{state.name}</button>
              ))}
            </div>
          )}
        </ReadFirst>
      )}
      {message ? <p role="status">{message}</p> : null}
      {!done && placedCount > 0 ? <p><button type="button" className="btn secondary" onClick={() => finish(placedCount, false)}>Save this try</button></p> : null}
    </section>
  );
}
