export type PlayState = {
  id: string;
  name: string;
  abbr: string;
  regionId: string;
  regionName: string;
  hook: string;
  neighbors: string[];
  neighborNames: string[];
  touches: string;
  oops: string;
  trickyAt: number;
  trickyLen: number;
  sentence: string;
};

export type PlayRegion = {
  id: string;
  name: string;
  blurb: string;
  fill: string;
  stateIds: string[];
};

export type PlayShape = {
  id: string;
  d: string;
  label: { x: number; y: number; lines: string[] };
  bounds: { minX: number; maxX: number; minY: number; maxY: number };
  fill: string;
  stroke: string;
};

export type PlayCard = { front: string; back: string };

export type PlayPrompts = {
  overview: string;
  find: string;
  name: string;
  sort: string;
  shape: string;
  neighbors: string;
  spell: string;
  cards: string;
  fill: string;
  progress: string;
  unlock: string;
  home: string;
};

export type PlayFrame = { viewBox: string; width: number; height: number };

export function regionClass(id: string): string {
  switch (id) {
    case "northeast":
    case "southeast":
    case "midwest":
    case "southwest":
    case "west":
      return `region-${id}`;
    default:
      return "";
  }
}

export function logStates(mode: string, detail: string, extra: Record<string, unknown> = {}) {
  void fetch("/api/engine/events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      entry: "games",
      events: [{ id: crypto.randomUUID(), type: "game_event", payload: { game_id: "ss.states", detail, mode, ...extra } }],
    }),
  }).catch(() => undefined);
}

export function shapePaint(shapes: readonly PlayShape[]) {
  const fills: Record<string, string> = {};
  const strokes: Record<string, string> = {};
  const labels: Record<string, PlayShape["label"]> = {};
  for (const shape of shapes) {
    fills[shape.id] = shape.fill;
    strokes[shape.id] = shape.stroke;
    labels[shape.id] = shape.label;
  }
  return { fills, strokes, labels };
}

export function formatClock(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const min = Math.floor(seconds / 60);
  const sec = seconds % 60;
  return `${min}:${sec.toString().padStart(2, "0")}`;
}
