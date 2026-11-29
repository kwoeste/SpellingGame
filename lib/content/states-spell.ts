import {
  colonyBlankIndexes,
  colonyChoices,
  colonyMisses,
  colonyShown,
  colonySpellEqual,
  colonyTiles,
  gradeColonySpell,
} from "@/lib/content/colonies-spell";

/** Instructions spoken and shown for each state spelling format. Keep in sync with tts-prewarm. */
export const STATE_SPELL_CUE = {
  listen: "Listen, then type the state name.",
  blanks: "Fill in the missing letters.",
  choice: "Which spelling is right?",
  scramble: "Tap the letters in order to spell the state.",
} as const;

export const stateSpellEqual = colonySpellEqual;
export const stateMisses = colonyMisses;
export const stateChoices = colonyChoices;
export const stateBlankIndexes = colonyBlankIndexes;
export const stateShown = colonyShown;
export const stateTiles = colonyTiles;
export const gradeStateSpell = gradeColonySpell;
