import { REGIONS, STATES, regionById, stateById, type StateId } from "@/lib/content/states";
import type { PracticeFact } from "@/lib/practice/types";

/**
 * Practice check for the 50 states: find it on the map, name the lit state, and spell it.
 * The full bank holds every state. Each sitting samples a few of each kind, spread across regions.
 * There is no class date yet. When Kevin sends one, add an upcoming row the way ss.colonies did.
 * Missed facts from a finished check come back in spaced review.
 */

function mapTapFact(id: StateId): PracticeFact {
  const state = stateById(id);
  return {
    id: `tap-${id}`,
    lesson: 1,
    group: state.regionId,
    kind: "tap",
    activity: "map-tap",
    card: state.name,
    answers: [[id]],
    phrasings: [`Tap ${state.name} on the map.`, `Find ${state.name}. Tap its shape.`],
    why: `${state.name} is that shape. ${state.hook}`,
  };
}

function mapNameFact(id: StateId): PracticeFact {
  const state = stateById(id);
  const region = regionById(state.regionId);
  return {
    id: `map-${id}`,
    lesson: 2,
    group: state.regionId,
    kind: "blank",
    activity: "map-name",
    highlightId: id,
    exactOnly: true,
    wordBank: "always",
    answers: [[state.name]],
    phrasings: ["Name the state that is lit up on the map.", "The highlighted state is which state?"],
    why: `That shape is ${state.name}. It is in the ${region.name}.`,
  };
}

function spellFact(id: StateId): PracticeFact {
  const state = stateById(id);
  return {
    id: `spell-${id}`,
    lesson: 3,
    group: state.regionId,
    kind: "spell",
    activity: "spell",
    answers: [[state.name]],
    oops: state.oops,
    trickyAt: state.trickyAt,
    trickyLen: state.trickyLen,
    phrasings: [state.sentence],
    why: `${state.name} is spelled just like that. ${state.oops} is a miss.`,
  };
}

export const STATES_FACTS: PracticeFact[] = [
  ...STATES.map((state) => mapTapFact(state.id)),
  ...STATES.map((state) => mapNameFact(state.id)),
  ...STATES.map((state) => spellFact(state.id)),
];

/** How many of each activity a single practice check asks. One from every region. */
export const STATES_CHECK_SAMPLE = { "map-tap": 5, "map-name": 5, spell: 5 } as const;

export const STATES_LESSONS: { lesson: number; title: string; learn: { term: string; explain: string }[] }[] = [
  {
    lesson: 1,
    title: "Find it on the map",
    learn: REGIONS.map((region) => ({ term: region.name, explain: region.blurb })),
  },
  {
    lesson: 2,
    title: "Name the state",
    learn: [
      { term: "Look at the shape", explain: "The lit state is the one to name. North is up. Alaska and Hawaii are in the little boxes." },
      { term: "Home", explain: "Ohio is home. It sits in the Midwest, and it looks a little like a heart." },
    ],
  },
  {
    lesson: 3,
    title: "Spell the name",
    learn: [
      { term: "Slow letters", explain: "Type every letter. Two-word names need the space. A near miss is still a miss." },
      { term: "Tricky doubles", explain: "Watch the double letters in Pennsylvania, Mississippi, Tennessee, and Connecticut." },
    ],
  },
];
