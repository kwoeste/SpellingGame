import { pointInShape } from "@/lib/content/colonies";
import { STATE_SPELL_CUE } from "@/lib/content/states-spell";
import { STATE_PATHS, STATES_FRAME } from "@/lib/content/states-paths";

/**
 * The 50 states, grouped the way elementary maps do: Northeast, Southeast, Midwest,
 * Southwest, and West (the five-region classroom map). Our own short wording.
 * Outlines live in states-paths.ts. Ohio is home.
 */
export const STATES_CHAPTER_ID = "ss.states";

export type RegionId = "northeast" | "southeast" | "midwest" | "southwest" | "west";
export type StateId =
  | "al" | "ak" | "az" | "ar" | "ca" | "co" | "ct" | "de" | "fl" | "ga"
  | "hi" | "id" | "il" | "in" | "ia" | "ks" | "ky" | "la" | "me" | "md"
  | "ma" | "mi" | "mn" | "ms" | "mo" | "mt" | "ne" | "nv" | "nh" | "nj"
  | "nm" | "ny" | "nc" | "nd" | "oh" | "ok" | "or" | "pa" | "ri" | "sc"
  | "sd" | "tn" | "tx" | "ut" | "vt" | "va" | "wa" | "wv" | "wi" | "wy";

export type StatesPlay = "overview" | "find" | "name" | "sort" | "shape" | "neighbors" | "spell" | "cards" | "fill" | "progress";

export const REGION_FILL: Record<RegionId, string> = {
  northeast: "#b9ddf5",
  southeast: "#f8c3d0",
  midwest: "#f8e3a1",
  southwest: "#f6c49a",
  west: "#b7e4c7",
};

export const REGION_STROKE: Record<RegionId, string> = {
  northeast: "#1d7fc4",
  southeast: "#d9486f",
  midwest: "#b7791f",
  southwest: "#d06a1f",
  west: "#2f8f5b",
};

export type RegionInfo = { id: RegionId; name: string; blurb: string };

export const REGIONS: readonly RegionInfo[] = [
  { id: "northeast", name: "Northeast", blurb: "The Northeast is the hat at the top of the map. The states are smaller, and winter is cold." },
  { id: "southeast", name: "Southeast", blurb: "The Southeast is warm. Florida points down into the water, and the coasts are long." },
  { id: "midwest", name: "Midwest", blurb: "The Midwest is home. You live in Ohio. The Great Lakes are up here, and Michigan is a mitten." },
  { id: "southwest", name: "Southwest", blurb: "The Southwest is only four states, and they are big. Texas is the huge one." },
  { id: "west", name: "West", blurb: "The West runs to the ocean. Tall mountains stand here, and Alaska and Hawaii sit in little boxes." },
];

type StateRow = {
  id: StateId;
  name: string;
  regionId: RegionId;
  hook: string;
  sentence: string;
  oops: string;
  trickyAt: number;
  trickyLen: number;
};

const STATE_ROWS: readonly StateRow[] = [
  { id: "al", name: "Alabama", regionId: "southeast", hook: "Alabama is a tall rectangle by the Gulf.", sentence: "The tall Southeast rectangle just east of Mississippi is called ___.", oops: "Alabamma", trickyAt: 5, trickyLen: 1 },
  { id: "ak", name: "Alaska", regionId: "west", hook: "Alaska is huge, so the map draws it in a little box.", sentence: "The huge state in its own little box, up by Canada, is called ___.", oops: "Alasca", trickyAt: 4, trickyLen: 1 },
  { id: "az", name: "Arizona", regionId: "southwest", hook: "Arizona is a square with a bite cut from one corner.", sentence: "The Southwest square with a bite cut from one corner is called ___.", oops: "Arizonia", trickyAt: 4, trickyLen: 1 },
  { id: "ar", name: "Arkansas", regionId: "southeast", hook: "Arkansas looks like a square with a bite taken out.", sentence: "The Southeast square with a bite taken out is called ___.", oops: "Arkansaw", trickyAt: 7, trickyLen: 1 },
  { id: "ca", name: "California", regionId: "west", hook: "California is a long surfboard on the ocean.", sentence: "The long West state like a surfboard on the ocean is called ___.", oops: "Calfornia", trickyAt: 3, trickyLen: 1 },
  { id: "co", name: "Colorado", regionId: "west", hook: "Colorado is almost a perfect box.", sentence: "The West state that is almost a perfect box is called ___.", oops: "Colorodo", trickyAt: 5, trickyLen: 1 },
  { id: "ct", name: "Connecticut", regionId: "northeast", hook: "Connecticut is a little rectangle under Massachusetts.", sentence: "The little Northeast rectangle just south of Massachusetts is called ___.", oops: "Conneticut", trickyAt: 2, trickyLen: 2 },
  { id: "de", name: "Delaware", regionId: "southeast", hook: "Delaware is a little sliver.", sentence: "The little sliver state just east of Maryland is called ___.", oops: "Deleware", trickyAt: 3, trickyLen: 1 },
  { id: "fl", name: "Florida", regionId: "southeast", hook: "Florida points down, like a finger in the water.", sentence: "The Southeast state that points down like a finger is called ___.", oops: "Flordia", trickyAt: 4, trickyLen: 2 },
  { id: "ga", name: "Georgia", regionId: "southeast", hook: "Georgia is a big block under the Carolinas.", sentence: "The big Southeast block just under South Carolina is called ___.", oops: "Gerogia", trickyAt: 2, trickyLen: 2 },
  { id: "hi", name: "Hawaii", regionId: "west", hook: "Hawaii is an island chain in its own little box.", sentence: "The island chain in its own little box is called ___.", oops: "Hawai", trickyAt: 4, trickyLen: 2 },
  { id: "id", name: "Idaho", regionId: "west", hook: "Idaho looks like a snow boot standing up.", sentence: "The West state shaped like a snow boot is called ___.", oops: "Ihado", trickyAt: 1, trickyLen: 2 },
  { id: "il", name: "Illinois", regionId: "midwest", hook: "Illinois is tall and has a little tail at the bottom.", sentence: "The tall Midwest state with a little tail at the bottom is called ___.", oops: "Ilinois", trickyAt: 1, trickyLen: 2 },
  { id: "in", name: "Indiana", regionId: "midwest", hook: "Indiana is a tall sock next to Ohio.", sentence: "The tall Midwest sock just west of Ohio is called ___.", oops: "Indianna", trickyAt: 5, trickyLen: 1 },
  { id: "ia", name: "Iowa", regionId: "midwest", hook: "Iowa is a rectangle between two rivers.", sentence: "The Midwest rectangle just west of Illinois is called ___.", oops: "Iowah", trickyAt: 3, trickyLen: 1 },
  { id: "ks", name: "Kansas", regionId: "midwest", hook: "Kansas is a rectangle, like a cracker.", sentence: "The Midwest cracker rectangle just north of Oklahoma is called ___.", oops: "Kanzas", trickyAt: 3, trickyLen: 1 },
  { id: "ky", name: "Kentucky", regionId: "southeast", hook: "Kentucky is long, like a hot dog lying sideways.", sentence: "The long Southeast state just south of Indiana and Ohio is called ___.", oops: "Kentucy", trickyAt: 6, trickyLen: 1 },
  { id: "la", name: "Louisiana", regionId: "southeast", hook: "Louisiana looks like a boot, the letter L.", sentence: "The Southeast state shaped like a boot on the Gulf is called ___.", oops: "Luisiana", trickyAt: 1, trickyLen: 2 },
  { id: "me", name: "Maine", regionId: "northeast", hook: "Maine wears the hat at the very top of the map.", sentence: "The Northeast state that wears the hat at the top of the map is called ___.", oops: "Main", trickyAt: 4, trickyLen: 1 },
  { id: "md", name: "Maryland", regionId: "southeast", hook: "Maryland looks a bit like a crab.", sentence: "The Southeast state shaped a bit like a crab is called ___.", oops: "Marylin", trickyAt: 5, trickyLen: 1 },
  { id: "ma", name: "Massachusetts", regionId: "northeast", hook: "Massachusetts reaches out an arm called Cape Cod.", sentence: "The Northeast state that reaches out an arm called Cape Cod is called ___.", oops: "Massachusets", trickyAt: 10, trickyLen: 2 },
  { id: "mi", name: "Michigan", regionId: "midwest", hook: "Michigan is a mitten, with a thumb and a hat on top.", sentence: "The Midwest state shaped like a mitten is called ___.", oops: "Michagan", trickyAt: 4, trickyLen: 1 },
  { id: "mn", name: "Minnesota", regionId: "midwest", hook: "Minnesota sits like a hat on Iowa.", sentence: "The Midwest state that sits like a hat on Iowa is called ___.", oops: "Minesota", trickyAt: 2, trickyLen: 2 },
  { id: "ms", name: "Mississippi", regionId: "southeast", hook: "Mississippi is a tall rectangle next to Alabama.", sentence: "The tall Southeast rectangle just west of Alabama is called ___.", oops: "Missisippi", trickyAt: 2, trickyLen: 2 },
  { id: "mo", name: "Missouri", regionId: "midwest", hook: "Missouri has a little heel that kicks south.", sentence: "The Midwest state with a little heel that kicks south is called ___.", oops: "Missori", trickyAt: 2, trickyLen: 2 },
  { id: "mt", name: "Montana", regionId: "west", hook: "Montana is a wide hat on top of Idaho and Wyoming.", sentence: "The wide West state like a hat on top of Wyoming is called ___.", oops: "Montanna", trickyAt: 5, trickyLen: 1 },
  { id: "ne", name: "Nebraska", regionId: "midwest", hook: "Nebraska is a rectangle with a small handle pointing west.", sentence: "The Midwest rectangle with a small handle pointing west is called ___.", oops: "Nebraskah", trickyAt: 7, trickyLen: 1 },
  { id: "nv", name: "Nevada", regionId: "west", hook: "Nevada is tall and skinny, like a bookmark.", sentence: "The tall skinny West state just east of California is called ___.", oops: "Neveda", trickyAt: 3, trickyLen: 1 },
  { id: "nh", name: "New Hampshire", regionId: "northeast", hook: "New Hampshire tucks under Maine.", sentence: "The Northeast state tucked just under Maine is called ___.", oops: "New Hamshire", trickyAt: 7, trickyLen: 1 },
  { id: "nj", name: "New Jersey", regionId: "northeast", hook: "New Jersey is a peanut beside New York.", sentence: "The Northeast peanut just south of New York is called ___.", oops: "New Jersy", trickyAt: 8, trickyLen: 1 },
  { id: "nm", name: "New Mexico", regionId: "southwest", hook: "New Mexico is a square with a little step.", sentence: "The Southwest square with a little step is called ___.", oops: "New Mexaco", trickyAt: 7, trickyLen: 1 },
  { id: "ny", name: "New York", regionId: "northeast", hook: "New York stands tall, like a boot.", sentence: "The tall Northeast state just north of Pennsylvania is called ___.", oops: "New Yrok", trickyAt: 5, trickyLen: 2 },
  { id: "nc", name: "North Carolina", regionId: "southeast", hook: "North Carolina is a long smile along the coast.", sentence: "The long Southeast smile just north of South Carolina is called ___.", oops: "North Caralina", trickyAt: 9, trickyLen: 1 },
  { id: "nd", name: "North Dakota", regionId: "midwest", hook: "North Dakota is the top rectangle on the plains.", sentence: "The plains rectangle just north of South Dakota is called ___.", oops: "North Dekota", trickyAt: 7, trickyLen: 1 },
  { id: "oh", name: "Ohio", regionId: "midwest", hook: "Ohio is home. It looks a little like a heart.", sentence: "The Midwest state that is home, a little like a heart, is called ___.", oops: "Oiho", trickyAt: 1, trickyLen: 2 },
  { id: "ok", name: "Oklahoma", regionId: "southwest", hook: "Oklahoma has a handle pointing west, like a pan.", sentence: "The Southwest state with a handle pointing west is called ___.", oops: "Oklahome", trickyAt: 7, trickyLen: 1 },
  { id: "or", name: "Oregon", regionId: "west", hook: "Oregon is a rectangle on the coast, above California.", sentence: "The West rectangle on the coast just north of California is called ___.", oops: "Oregun", trickyAt: 4, trickyLen: 1 },
  { id: "pa", name: "Pennsylvania", regionId: "northeast", hook: "Pennsylvania is a neat rectangle, the keystone.", sentence: "The neat Northeast rectangle just south of New York is called ___.", oops: "Pensylvania", trickyAt: 2, trickyLen: 2 },
  { id: "ri", name: "Rhode Island", regionId: "northeast", hook: "Rhode Island is the tiny speck. Easy to miss!", sentence: "The tiny Northeast speck just east of Connecticut is called ___.", oops: "Road Island", trickyAt: 1, trickyLen: 1 },
  { id: "sc", name: "South Carolina", regionId: "southeast", hook: "South Carolina is a small triangle under North Carolina.", sentence: "The small Southeast triangle just under North Carolina is called ___.", oops: "South Caralina", trickyAt: 9, trickyLen: 1 },
  { id: "sd", name: "South Dakota", regionId: "midwest", hook: "South Dakota is the rectangle under North Dakota.", sentence: "The plains rectangle just under North Dakota is called ___.", oops: "South Dekota", trickyAt: 7, trickyLen: 1 },
  { id: "tn", name: "Tennessee", regionId: "southeast", hook: "Tennessee is a long hot dog under Kentucky.", sentence: "The long Southeast state just under Kentucky is called ___.", oops: "Tenessee", trickyAt: 2, trickyLen: 2 },
  { id: "tx", name: "Texas", regionId: "southwest", hook: "Texas is the huge one, wide at the top and pointy at the bottom.", sentence: "The huge Southwest state, wide at the top and pointy at the bottom, is called ___.", oops: "Texes", trickyAt: 3, trickyLen: 1 },
  { id: "ut", name: "Utah", regionId: "west", hook: "Utah is a rectangle with a bite from one corner.", sentence: "The West rectangle with a bite from one corner, next to Colorado, is called ___.", oops: "Utha", trickyAt: 2, trickyLen: 2 },
  { id: "vt", name: "Vermont", regionId: "northeast", hook: "Vermont is a tall green bean.", sentence: "The tall Northeast state just east of New York is called ___.", oops: "Vermunt", trickyAt: 4, trickyLen: 1 },
  { id: "va", name: "Virginia", regionId: "southeast", hook: "Virginia is a triangle pointing west.", sentence: "The Southeast triangle pointing west, just south of Maryland, is called ___.", oops: "Virgina", trickyAt: 6, trickyLen: 1 },
  { id: "wa", name: "Washington", regionId: "west", hook: "Washington sits in the top corner by the ocean.", sentence: "The West rectangle in the top corner by the ocean is called ___.", oops: "Washingon", trickyAt: 7, trickyLen: 1 },
  { id: "wv", name: "West Virginia", regionId: "southeast", hook: "West Virginia is a wiggly puzzle piece on Virginia's west side.", sentence: "The wiggly puzzle piece on the west side of Virginia is called ___.", oops: "West Virgina", trickyAt: 11, trickyLen: 1 },
  { id: "wi", name: "Wisconsin", regionId: "midwest", hook: "Wisconsin is a mitten on the other side of the lake.", sentence: "The Midwest mitten just west of the lake, next to Michigan, is called ___.", oops: "Wisconson", trickyAt: 7, trickyLen: 1 },
  { id: "wy", name: "Wyoming", regionId: "west", hook: "Wyoming is a rectangle above Colorado.", sentence: "The West rectangle just north of Colorado is called ___.", oops: "Wyomin", trickyAt: 6, trickyLen: 1 },
];

/**
 * Land and river borders, plus the Four Corners, where four states meet at one point.
 * A Great Lake between two states is not a border: Michigan does not touch Illinois or Minnesota.
 * New York does not touch Rhode Island or New Hampshire. Alaska and Hawaii touch no other state.
 */
const NEIGHBOR_LIST: Record<StateId, readonly StateId[]> = {
  al: ["fl", "ga", "ms", "tn"],
  ak: [],
  az: ["ca", "co", "nm", "nv", "ut"],
  ar: ["la", "mo", "ms", "ok", "tn", "tx"],
  ca: ["az", "nv", "or"],
  co: ["az", "ks", "ne", "nm", "ok", "ut", "wy"],
  ct: ["ma", "ny", "ri"],
  de: ["md", "nj", "pa"],
  fl: ["al", "ga"],
  ga: ["al", "fl", "nc", "sc", "tn"],
  hi: [],
  id: ["mt", "nv", "or", "ut", "wa", "wy"],
  il: ["in", "ia", "ky", "mo", "wi"],
  in: ["il", "ky", "mi", "oh"],
  ia: ["il", "mn", "mo", "ne", "sd", "wi"],
  ks: ["co", "mo", "ne", "ok"],
  ky: ["il", "in", "mo", "oh", "tn", "va", "wv"],
  la: ["ar", "ms", "tx"],
  me: ["nh"],
  md: ["de", "pa", "va", "wv"],
  ma: ["ct", "nh", "ny", "ri", "vt"],
  mi: ["in", "oh", "wi"],
  mn: ["ia", "nd", "sd", "wi"],
  ms: ["al", "ar", "la", "tn"],
  mo: ["ar", "il", "ia", "ks", "ky", "ne", "ok", "tn"],
  mt: ["id", "nd", "sd", "wy"],
  ne: ["co", "ia", "ks", "mo", "sd", "wy"],
  nv: ["az", "ca", "id", "or", "ut"],
  nh: ["ma", "me", "vt"],
  nj: ["de", "ny", "pa"],
  nm: ["az", "co", "ok", "tx", "ut"],
  ny: ["ct", "ma", "nj", "pa", "vt"],
  nc: ["ga", "sc", "tn", "va"],
  nd: ["mn", "mt", "sd"],
  oh: ["in", "ky", "mi", "pa", "wv"],
  ok: ["ar", "co", "ks", "mo", "nm", "tx"],
  or: ["ca", "id", "nv", "wa"],
  pa: ["de", "md", "nj", "ny", "oh", "wv"],
  ri: ["ct", "ma"],
  sc: ["ga", "nc"],
  sd: ["ia", "mn", "mt", "ne", "nd", "wy"],
  tn: ["al", "ar", "ga", "ky", "mo", "ms", "nc", "va"],
  tx: ["ar", "la", "nm", "ok"],
  ut: ["az", "co", "id", "nm", "nv", "wy"],
  vt: ["ma", "nh", "ny"],
  va: ["ky", "md", "nc", "tn", "wv"],
  wa: ["id", "or"],
  wv: ["ky", "md", "oh", "pa", "va"],
  wi: ["ia", "il", "mi", "mn"],
  wy: ["co", "id", "mt", "ne", "sd", "ut"],
};

export type StateInfo = StateRow & { abbr: string; neighbors: readonly StateId[] };

export const STATES: readonly StateInfo[] = STATE_ROWS.map((row) => ({
  ...row,
  abbr: row.id.toUpperCase(),
  neighbors: NEIGHBOR_LIST[row.id],
}));

export const REGION_ORDER: readonly RegionId[] = REGIONS.map((region) => region.id);

export function regionById(id: RegionId): RegionInfo {
  const region = REGIONS.find((item) => item.id === id);
  if (!region) throw new Error(`Unknown region ${id}`);
  return region;
}

export function stateById(id: StateId): StateInfo {
  const state = STATES.find((item) => item.id === id);
  if (!state) throw new Error(`Unknown state ${id}`);
  return state;
}

export function statesInRegion(id: RegionId): StateInfo[] {
  return STATES.filter((state) => state.regionId === id);
}

export function neighborSentence(state: StateInfo): string {
  if (state.neighbors.length === 0) {
    return state.id === "hi"
      ? "Hawaii does not touch any other state. It is a chain of islands."
      : "Alaska does not touch any other state.";
  }
  const names = state.neighbors.map((id) => stateById(id).name);
  if (names.length === 1) return `${state.name} touches ${names[0]}.`;
  const last = names[names.length - 1];
  return `${state.name} touches ${names.slice(0, -1).join(", ")}, and ${last}.`;
}

export const STATES_PROMPTS = {
  overview: "Fifty states. Five regions. North is up. Alaska and Hawaii are in the little boxes.",
  find: "Read the state name. Then tap that state on the map.",
  name: "This state is lit up on the map. Pick or type its name.",
  sort: "Sort each state into its region. Tap a state, then tap its region.",
  shape: "This is only the outline. Which state is it?",
  neighbors: "Tap every choice that touches the state you just read.",
  spell: "Spell the state name. Read the question before you answer.",
  cards: "Read every word on the card. Then flip it.",
  fill: "Fill the map. Tap a name, then tap its state. How many can you place?",
  progress: "A state fills in with color when you can find it and say its name.",
  unlock: "This region is still locked. Learn the region before it, and it will open.",
  home: "The star is Ohio. That is home.",
} as const;

export const STATE_CARDS: { front: string; back: string }[] = [
  ...STATES.map((state) => ({ front: `Which region is ${state.name} in?`, back: `${regionById(state.regionId).name}. ${state.hook}` })),
  { front: "Which state is shaped like a mitten?", back: "Michigan." },
  { front: "Which state points down like a finger?", back: "Florida." },
  { front: "Which state is home?", back: "Ohio." },
  { front: "Which states do not touch any other state?", back: "Alaska and Hawaii." },
  { front: "Which direction is the top of the map?", back: "North." },
];

export function statesPlayFrom(value: string | undefined): StatesPlay {
  switch (value) {
    case "find":
    case "name":
    case "sort":
    case "shape":
    case "neighbors":
    case "spell":
    case "cards":
    case "fill":
    case "progress":
      return value;
    default:
      return "overview";
  }
}

export function statesPlayIsGame(play: StatesPlay): boolean {
  switch (play) {
    case "overview":
    case "progress":
      return false;
    case "find":
    case "name":
    case "sort":
    case "shape":
    case "neighbors":
    case "spell":
    case "cards":
    case "fill":
      return true;
    default: {
      const unreachable: never = play;
      return unreachable;
    }
  }
}

export function pathRings(d: string): [number, number][][] {
  const rings: [number, number][][] = [];
  for (const chunk of d.split("Z")) {
    const nums = chunk.match(/-?\d+(?:\.\d+)?/g);
    if (!nums || nums.length < 6) continue;
    const ring: [number, number][] = [];
    for (let i = 0; i < nums.length; i += 2) {
      const x = Number(nums[i]);
      const y = Number(nums[i + 1]);
      if (Number.isFinite(x) && Number.isFinite(y)) ring.push([x, y]);
    }
    if (ring.length >= 3) rings.push(ring);
  }
  return rings;
}

/** Even-odd test so a label inside a hole does not count. */
export function pointInPath(x: number, y: number, d: string): boolean {
  let inside = false;
  for (const ring of pathRings(d)) {
    if (pointInShape(x, y, ring)) inside = !inside;
  }
  return inside;
}

export type StatesQuizMap = {
  viewBox: string;
  width: number;
  height: number;
  shapes: { id: StateId; d: string; bounds: { minX: number; maxX: number; minY: number; maxY: number } }[];
};

/** Shapes only. No names and no region colors, so a practice question cannot be read off the payload. Bounds are geometry, so tiny states stay tappable. */
export function statesMapPublic(): StatesQuizMap {
  return {
    viewBox: STATES_FRAME.viewBox,
    width: STATES_FRAME.width,
    height: STATES_FRAME.height,
    shapes: STATE_PATHS.map((shape) => ({ id: shape.id as StateId, d: shape.d, bounds: shape.bounds })),
  };
}

export function statesStudioProps(play: StatesPlay) {
  const pathById = new Map(STATE_PATHS.map((shape) => [shape.id, shape]));
  return {
    play,
    chapterId: STATES_CHAPTER_ID,
    frame: { viewBox: STATES_FRAME.viewBox, width: STATES_FRAME.width, height: STATES_FRAME.height },
    shapes: STATE_PATHS.map((shape) => {
      const state = stateById(shape.id as StateId);
      return {
        id: state.id,
        d: shape.d,
        label: { x: shape.label[0], y: shape.label[1], lines: [state.abbr] },
        bounds: shape.bounds,
        fill: REGION_FILL[state.regionId],
        stroke: REGION_STROKE[state.regionId],
      };
    }),
    regions: REGIONS.map((region) => ({
      id: region.id,
      name: region.name,
      blurb: region.blurb,
      fill: REGION_FILL[region.id],
      stateIds: statesInRegion(region.id).map((state) => state.id),
    })),
    states: STATES.map((state) => ({
      id: state.id,
      name: state.name,
      abbr: state.abbr,
      regionId: state.regionId,
      regionName: regionById(state.regionId).name,
      hook: state.hook,
      neighbors: [...state.neighbors],
      neighborNames: state.neighbors.map((id) => stateById(id).name),
      touches: neighborSentence(state),
      oops: state.oops,
      trickyAt: state.trickyAt,
      trickyLen: state.trickyLen,
      sentence: state.sentence,
    })),
    cards: STATE_CARDS,
    prompts: STATES_PROMPTS,
    homeId: "oh" as const,
    missingPaths: STATES.filter((state) => !pathById.has(state.id)).map((state) => state.id),
  };
}

const SPOKEN_FEEDBACK = [
  "Yes! That's right.",
  "Yes! Spelled just right.",
  "Not yet. Check every letter.",
  "Yes! Every state is in its region.",
  "The map is full. You did it!",
  "Not yet. Try another shape.",
  "Read every word before you answer.",
];

/** Every read-aloud line for scripts/tts-prewarm.ts --area=ss.states. Chapter sentences are added by the script. */
export function statesSpokenLines(): string[] {
  return [
    ...Object.values(STATES_PROMPTS),
    ...Object.values(STATE_SPELL_CUE),
    ...SPOKEN_FEEDBACK,
    ...REGIONS.map((region) => region.blurb),
    ...REGIONS.map((region) => region.name),
    ...STATES.map((state) => state.name),
    ...STATES.map((state) => state.hook),
    ...STATES.map((state) => state.sentence.replace(/___/g, "blank")),
    ...STATES.map((state) => neighborSentence(state)),
    ...STATES.map((state) => `That shape is ${state.name}.`),
    ...STATE_CARDS.flatMap((card) => [card.front, card.back]),
  ];
}
