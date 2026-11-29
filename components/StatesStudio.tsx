"use client";

import { useCallback, useEffect, useState } from "react";
import { StatesMap } from "@/components/StatesMap";
import { CardGame, FillGame, FindGame, NameGame, NeighborsGame, ShapeGame, SortGame, SpellGame } from "@/components/StatesGames";
import { useKidPrefs } from "@/components/ui/KidPrefs";
import { STATES_PROGRESS_KEY, emptyProgress, masteredIds, mergeProgress, progressFromUnknown, unlockedRegionIds, type StateSkill, type StatesProgress } from "@/lib/content/states-progress";
import { regionClass, shapePaint, type PlayCard, type PlayFrame, type PlayPrompts, type PlayRegion, type PlayShape, type PlayState } from "@/components/states-shared";

type Play = "overview" | "find" | "name" | "sort" | "shape" | "neighbors" | "spell" | "cards" | "fill" | "progress";

function readLocal(): StatesProgress {
  try {
    return progressFromUnknown(JSON.parse(window.localStorage.getItem(STATES_PROGRESS_KEY) ?? "null"));
  } catch {
    return emptyProgress();
  }
}

function writeLocal(progress: StatesProgress) {
  try {
    window.localStorage.setItem(STATES_PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    /* private mode */
  }
}

async function pushProgress(progress: StatesProgress) {
  await fetch("/api/engine/states-progress", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(progress),
  }).catch(() => undefined);
}

export function StatesStudio({
  play,
  frame,
  shapes,
  regions,
  states,
  cards,
  prompts,
  homeId,
}: {
  play: Play;
  chapterId: string;
  frame: PlayFrame;
  shapes: PlayShape[];
  regions: PlayRegion[];
  states: PlayState[];
  cards: PlayCard[];
  prompts: PlayPrompts;
  homeId: string;
}) {
  const [progress, setProgress] = useState<StatesProgress>(emptyProgress);
  const unlocked = unlockedRegionIds(regions, progress.skills);
  const known = masteredIds(progress.skills);

  useEffect(() => {
    const local = readLocal();
    setProgress(local);
    let cancel = false;
    void fetch("/api/engine/states-progress")
      .then((res) => (res.ok ? res.json() : null))
      .then((server: unknown) => {
        if (cancel) return;
        const merged = mergeProgress(local, progressFromUnknown(server));
        setProgress(merged);
        writeLocal(merged);
        if (JSON.stringify(merged) !== JSON.stringify(progressFromUnknown(server))) void pushProgress(merged);
      })
      .catch(() => undefined);
    return () => {
      cancel = true;
    };
  }, []);

  const award = useCallback((id: string, skill: StateSkill) => {
    setProgress((prev) => {
      const next = mergeProgress(prev, { skills: { [id]: [skill] }, bestSeconds: null, bestPlaced: 0 });
      writeLocal(next);
      void pushProgress(next);
      return next;
    });
  }, []);

  const saveFill = useCallback((placed: number, seconds: number, complete: boolean) => {
    setProgress((prev) => {
      const next = mergeProgress(prev, { skills: {}, bestPlaced: placed, bestSeconds: complete ? seconds : null });
      writeLocal(next);
      void pushProgress(next);
      return next;
    });
  }, []);

  const paint = shapePaint(shapes);
  const back = <p><a className="btn secondary" href="/study/ss.states">Back to the map</a></p>;

  return (
    <div className="states-studio">
      {play === "overview" ? (
        <Overview frame={frame} shapes={shapes} regions={regions} prompts={prompts} homeId={homeId} known={known.length} paint={paint} />
      ) : null}
      {play === "progress" ? (
        <section className="card">
          <h2>Your map</h2>
          <p>{prompts.progress}</p>
          <p className="kid-kicker">{known.length} of 50 states filled in.</p>
          <StatesMap frame={frame} shapes={shapes} fills={paint.fills} strokes={paint.strokes} masteredIds={known} homeId={homeId} />
          {back}
        </section>
      ) : null}
      {play === "find" ? <FindGame states={states} regions={regions} shapes={shapes} frame={frame} unlocked={unlocked} prompt={prompts.find} onAward={award} /> : null}
      {play === "name" ? <NameGame states={states} regions={regions} shapes={shapes} frame={frame} unlocked={unlocked} prompt={prompts.name} onAward={award} /> : null}
      {play === "sort" ? <SortGame states={states} regions={regions} unlocked={unlocked} prompt={prompts.sort} onAward={award} /> : null}
      {play === "shape" ? <ShapeGame states={states} regions={regions} shapes={shapes} frame={frame} unlocked={unlocked} prompt={prompts.shape} onAward={award} /> : null}
      {play === "neighbors" ? <NeighborsGame states={states} regions={regions} shapes={shapes} frame={frame} unlocked={unlocked} prompt={prompts.neighbors} onAward={award} /> : null}
      {play === "spell" ? <SpellGame states={states} regions={regions} unlocked={unlocked} prompt={prompts.spell} onAward={award} /> : null}
      {play === "cards" ? <CardGame cards={cards} prompt={prompts.cards} /> : null}
      {play === "fill" ? (
        <FillGame
          states={states}
          shapes={shapes}
          frame={frame}
          unlocked={unlocked}
          prompt={prompts.fill}
          bestSeconds={progress.bestSeconds}
          bestPlaced={progress.bestPlaced}
          onAward={award}
          onFinish={saveFill}
        />
      ) : null}
      {play !== "overview" && play !== "progress" ? back : null}
    </div>
  );
}

function Overview({
  frame,
  shapes,
  regions,
  prompts,
  homeId,
  known,
  paint,
}: {
  frame: PlayFrame;
  shapes: PlayShape[];
  regions: PlayRegion[];
  prompts: PlayPrompts;
  homeId: string;
  known: number;
  paint: ReturnType<typeof shapePaint>;
}) {
  const prefs = useKidPrefs();
  return (
    <section className="card">
      <h2>The 50 states</h2>
      <p>{prompts.overview}</p>
      <p>{prompts.home} You know {known} of 50 so far.</p>
      <p>
        <button type="button" className="btn secondary" onClick={() => prefs.speak(regions.map((region) => region.blurb).join(" "))}>
          🔊 Read the regions to me
        </button>
      </p>
      <StatesMap frame={frame} shapes={shapes} fills={paint.fills} strokes={paint.strokes} labels={paint.labels} showLabels homeId={homeId} />
      <div className="grid cols-3 states-regions">
        {regions.map((region) => (
          <article key={region.id} className={`card ${regionClass(region.id)}`}>
            <h3>{region.name}</h3>
            <p>{region.blurb}</p>
          </article>
        ))}
      </div>
      <p className="kid-kicker">Games open one region at a time. Know half of a region and the next one unlocks.</p>
      <p>
        <a className="btn" href="/study/ss.states?play=find">Find it</a>{" "}
        <a className="btn" href="/study/ss.states?play=name">Name it</a>{" "}
        <a className="btn" href="/study/ss.states?play=sort">Sort the regions</a>{" "}
        <a className="btn" href="/study/ss.states?play=shape">Shape match</a>{" "}
        <a className="btn" href="/study/ss.states?play=neighbors">Neighbors</a>{" "}
        <a className="btn" href="/study/ss.states?play=spell">Spell the names</a>{" "}
        <a className="btn" href="/study/ss.states?play=cards">Flashcards</a>{" "}
        <a className="btn" href="/study/ss.states?play=fill">Fill the map</a>{" "}
        <a className="btn secondary" href="/study/ss.states?play=progress">My map</a>
      </p>
    </section>
  );
}
