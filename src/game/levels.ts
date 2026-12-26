import type { CrewMode, Footing, StoneId, SurfaceId } from '../physics';

/** How sure we are of a statement in a level's notes. */
export type NoteKind = 'evidence' | 'theory' | 'model';

export interface Note {
  readonly kind: NoteKind;
  readonly text: string;
  /** Short citation, shown after the text. */
  readonly source?: string;
}

export interface Stars {
  /** Best score for three stars (lower is better). */
  readonly three: number;
  readonly two: number;
}

interface LevelBase {
  readonly id: string;
  readonly title: string;
  readonly place: string;
  readonly when: string;
  /** What to do, in one line. */
  readonly goal: string;
  readonly story: readonly string[];
  /** Shown after the first success. */
  readonly lesson: string;
  /** Offered after a few failed tries. */
  readonly hint: string;
  readonly notes: readonly Note[];
}

export interface HaulDesign {
  readonly crew: number;
  readonly surface: SurfaceId;
  readonly waterPct: number;
  /** Horizontal length of the ramp, m (0 for no ramp). */
  readonly run: number;
  readonly crewMode: CrewMode;
}

export interface HaulLevel extends LevelBase {
  readonly kind: 'haul';
  readonly stone: StoneId;
  /** Length × width × height, m. */
  readonly blockM: readonly [number, number, number];
  readonly sledgeKg: number;
  readonly approachM: number;
  readonly riseM: number;
  /** Flat stretch at the top; the haul ends when the sledge is this far onto it, m. */
  readonly topM: number;
  readonly finishOnTopM: number;
  readonly rampWidthM: number;
  readonly footing: Footing;
  readonly controls: {
    readonly crew: { readonly min: number; readonly max: number };
    readonly surfaces?: readonly SurfaceId[];
    readonly water?: boolean;
    readonly run?: { readonly min: number; readonly max: number; readonly step: number };
    readonly crewModes?: readonly CrewMode[];
  };
  readonly limits: { readonly maxFillM3?: number };
  readonly defaults: HaulDesign;
  readonly score: 'crew' | 'personMinutes';
  readonly stars?: Stars;
}

export interface LeverDesign {
  readonly levers: number;
  readonly leverLengthM: number;
  readonly loadArmM: number;
  readonly men: number;
  readonly shimCm: number;
}

export interface LeverLevel extends LevelBase {
  readonly kind: 'lever';
  readonly stone: StoneId;
  readonly blockM: readonly [number, number, number];
  readonly riseM: number;
  readonly sectionM: readonly [number, number];
  readonly maxStrokes: number;
  readonly controls: {
    readonly levers: { readonly min: number; readonly max: number };
    readonly leverLengthM: { readonly min: number; readonly max: number; readonly step: number };
    readonly loadArmM: { readonly min: number; readonly max: number; readonly step: number };
    readonly men: { readonly min: number; readonly max: number };
    readonly shimCm: { readonly min: number; readonly max: number; readonly step: number };
  };
  readonly defaults: LeverDesign;
  readonly stars: Stars;
}

export type Level = HaulLevel | LeverLevel;

const GIZA_BLOCK: readonly [number, number, number] = [1.3, 1, 0.8];

export const LEVELS: readonly Level[] = [
  {
    kind: 'haul',
    id: 'breaking-ground',
    hint: 'Count the pull at a standstill: the hardest moment is the very first tug.',
    title: 'Breaking ground',
    place: 'Giza plateau',
    when: 'about 2560 BC, reign of Khufu',
    goal: 'Drag a 2.5-tonne core block 12 m across dry sand with as few haulers as you can.',
    story: [
      'Most of the Great Pyramid’s roughly 2.3 million blocks were cut from limestone quarried on the Giza plateau itself, a short way south of the pyramid.',
      'This core block is 1.3 × 1.0 × 0.8 m and weighs about 2.5 tonnes. It sits on a wooden sledge on dry sand. Choose how many men haul the rope.',
    ],
    lesson:
      'Breaking the block free took far more haulers than keeping it moving. Dry sand piles up in front of the runners, so static friction is much larger than sliding friction.',
    notes: [
      {
        kind: 'evidence',
        text: 'Core blocks came mostly from quarries on the plateau; fine casing limestone came by boat from Tura and granite from Aswan, more than 900 km south.',
        source: 'Lehner, The Complete Pyramids (1997)',
      },
      {
        kind: 'evidence',
        text: 'Egyptian paintings show heavy loads hauled on wooden sledges by teams on ropes, as in the tomb of Djehutihotep.',
        source: 'Tomb of Djehutihotep, Deir el-Bersha, 12th Dynasty',
      },
      {
        kind: 'model',
        text: 'Each hauler weighs 60 kg and can lean into the rope with up to 500 N standing still, less as he walks faster. Bare feet on sand slip beyond 0.6 × body weight, about 353 N, so here grip is the limit.',
      },
      {
        kind: 'model',
        text: 'Sledge on dry sand: sliding friction 0.50, starting friction 0.85, after the laboratory tests of Fall et al. (2014).',
        source: 'Fall et al., Phys. Rev. Lett. 112, 175502 (2014)',
      },
    ],
    stone: 'gizaLimestone',
    blockM: GIZA_BLOCK,
    sledgeKg: 250,
    approachM: 12,
    riseM: 0,
    topM: 10,
    finishOnTopM: 0,
    rampWidthM: 3,
    footing: 'sand',
    controls: { crew: { min: 1, max: 80 } },
    limits: {},
    defaults: { crew: 40, surface: 'drySand', waterPct: 0, run: 0, crewMode: 'ahead' },
    score: 'crew',
    stars: { three: 65, two: 70 },
  },
  {
    kind: 'haul',
    id: 'water-pourer',
    hint: 'Friction is lowest a little below 5% water. Try a few values either side.',
    title: 'The water pourer',
    place: 'after a tomb painting at Deir el-Bersha',
    when: 'about 1880 BC',
    goal: 'Wet the sand so that the fewest haulers can move the same block. Too much water is as bad as too little.',
    story: [
      'In the tomb of the provincial governor Djehutihotep, a painting shows 172 men in four lines hauling a colossal statue, about 58 tonnes, on a sledge. A man standing on the front of the sledge pours liquid onto the ground in front of it.',
      'In 2014 physicists showed that damp sand can be much easier to drag a sledge over than dry sand. Set the water content and the crew.',
    ],
    lesson:
      'Water binds sand grains with tiny capillary bridges, so the sand stiffens and stops heaping up in front of the runners. Past about 5% the bridges merge, the sand turns soft and friction climbs again.',
    notes: [
      {
        kind: 'evidence',
        text: 'The painting shows a man pouring from a jar in front of the sledge carrying Djehutihotep’s statue, hauled by 172 men.',
        source: 'Tomb of Djehutihotep, Deir el-Bersha',
      },
      {
        kind: 'theory',
        text: 'Why he pours is debated: to firm up the sand (Fall et al. 2014), to lubricate timber under the runners (Dowson), or as a ritual of purification, as many Egyptologists read it.',
      },
      {
        kind: 'evidence',
        text: 'In laboratory tests a little water cut the sliding friction of a sled on sand by up to 40%, with a best value of about 0.3 near 5% water, and cut the force to start it by up to 70%.',
        source: 'Fall et al., Phys. Rev. Lett. 112, 175502 (2014)',
      },
      {
        kind: 'model',
        text: 'The game’s friction curve follows those figures. Its shape above 5% water is a smooth guess that keeps the measured trend, not a fit to data.',
      },
    ],
    stone: 'gizaLimestone',
    blockM: GIZA_BLOCK,
    sledgeKg: 250,
    approachM: 12,
    riseM: 0,
    topM: 10,
    finishOnTopM: 0,
    rampWidthM: 3,
    footing: 'sand',
    controls: { crew: { min: 1, max: 40 }, water: true },
    limits: {},
    defaults: { crew: 30, surface: 'wetSand', waterPct: 10, run: 0, crewMode: 'ahead' },
    score: 'crew',
    stars: { three: 26, two: 28 },
  },
  {
    kind: 'haul',
    id: 'from-the-harbour',
    hint: 'Wetted timber is the slipperiest track. Then try crews somewhat larger than the smallest that moves it.',
    title: 'From the harbour',
    place: 'harbour basin below the Giza plateau',
    when: 'year 27 of Khufu',
    goal: 'Bring a 6.4-tonne casing block 100 m from the boats for the least total work (haulers × minutes).',
    story: [
      'In 2013 Pierre Tallet’s team found the oldest inscribed papyri known, at Wadi al-Jarf on the Red Sea. One is the logbook of an inspector called Merer, whose crew of about forty men shipped white limestone from the Tura quarries to Giza for the Great Pyramid.',
      'This fine Tura block, 2.0 × 1.25 × 1.0 m, has to be hauled 100 m from the boats. Pick the track surface and the crew. A bigger crew walks faster, but every extra man’s time counts.',
    ],
    lesson:
      'The smallest crew that can move a block is rarely the cheapest. It crawls, so each man’s time is spent slowly; a crew somewhat larger walks faster and finishes the job in fewer haulers × minutes.',
    notes: [
      {
        kind: 'evidence',
        text: 'Merer’s logbook records boat trips carrying Tura limestone to Giza in years 26–27 of Khufu’s reign.',
        source: 'Tallet & Lehner, The Red Sea Scrolls (2021)',
      },
      {
        kind: 'model',
        text: 'Timber trackway (sleepers across the path): wood on wood, 0.35 sliding and 0.45 starting dry, 0.20 and 0.25 wetted. A test at Karnak, three men moving a one-tonne block over wetted stone, implies about 0.2 too.',
        source: 'Edwards, Technology and Culture 44 (2003)',
      },
      {
        kind: 'model',
        text: 'Haulers walk on firm ground beside the track (feet slip past 0.7 × body weight). Total work is counted as haulers × minutes of hauling.',
      },
    ],
    stone: 'turaLimestone',
    blockM: [2, 1.25, 1],
    sledgeKg: 400,
    approachM: 100,
    riseM: 0,
    topM: 10,
    finishOnTopM: 0,
    rampWidthM: 3,
    footing: 'packed',
    controls: { crew: { min: 1, max: 120 }, surfaces: ['drySand', 'wetSand', 'timberDry', 'timberWet'], water: true },
    limits: {},
    defaults: { crew: 60, surface: 'drySand', waterPct: 5, run: 0, crewMode: 'ahead' },
    score: 'personMinutes',
    stars: { three: 90, two: 105 },
  },
  {
    kind: 'haul',
    id: 'up-the-ramp',
    hint: 'Your fill allows a ramp up to 21 m long. Make it as long as you can afford.',
    title: 'Up the ramp',
    place: 'Giza, the first courses',
    when: 'about 2560 BC',
    goal: 'Build a ramp up 4 m and haul the block to the top. You have at most 40 haulers and 126 m³ of fill.',
    story: [
      'Most Egyptologists agree that ramps raised the stones, and remains of construction ramps of rubble and mudbrick have been found at several pyramid sites. What shape the Great Pyramid’s ramps had is still argued over.',
      'Set the ramp’s length, and with it its slope. A steep ramp needs little fill but many haulers; a gentle one is easy to climb but costs a mountain of rubble.',
    ],
    lesson:
      'Fill grows with the length of the ramp, and the pull needed grows with its slope. The trade-off sets a window: steep enough to afford, gentle enough for your crew.',
    notes: [
      {
        kind: 'theory',
        text: 'Proposed ramp shapes include one long straight ramp, ramps zigzagging up one face, a ramp spiralling round the pyramid, and Jean-Pierre Houdin’s internal ramp. None is proven for the Great Pyramid.',
      },
      {
        kind: 'evidence',
        text: 'Egyptians gave slopes as a seked: palms across per cubit up. The Great Pyramid’s faces have a seked of 5½ palms, about 51.8°.',
        source: 'Rhind Mathematical Papyrus, problems 56–60',
      },
      {
        kind: 'model',
        text: 'A straight ramp with upright brick side walls, 3 m wide. Fill = ½ × rise × run × width. Wetted timber track; haulers walk on the packed ramp surface.',
      },
    ],
    stone: 'gizaLimestone',
    blockM: GIZA_BLOCK,
    sledgeKg: 250,
    approachM: 6,
    riseM: 4,
    topM: 10,
    finishOnTopM: 2,
    rampWidthM: 3,
    footing: 'packed',
    controls: { crew: { min: 1, max: 40 }, run: { min: 8, max: 40, step: 0.5 } },
    limits: { maxFillM3: 126 },
    defaults: { crew: 40, surface: 'timberWet', waterPct: 0, run: 12, crewMode: 'ahead' },
    score: 'crew',
    stars: { three: 36, two: 38 },
  },
  {
    kind: 'haul',
    id: 'hatnub',
    hint: 'Feet slip on loose fill. Try putting the crew on the staircases.',
    title: 'The Hatnub stairs',
    place: 'Hatnub travertine quarry, Middle Egypt',
    when: 'reign of Khufu',
    goal: 'Haul a 3.4-tonne travertine block up a 20% slope with no more than 45 haulers.',
    story: [
      'In 2018 a team from the University of Liverpool and the French Institute (IFAO) reported a steep ramp leading out of a travertine quarry at Hatnub, flanked by two staircases lined with postholes and dated to Khufu’s reign. The slope is 20% or more.',
      'How the posts were used is not known. Try your crew on the ramp itself, on the staircases, or walking down the stairs with the rope turned round a post at the top.',
    ],
    lesson:
      'On a steep slope each hauler spends part of his push lifting himself, and on loose ground his feet slip first. Steps give firm footing. A fixed post can turn a rope, but friction on it eats more than half the pull, so it multiplies holding force, never pulling force.',
    notes: [
      {
        kind: 'evidence',
        text: 'A central ramp with a staircase on each side, postholes along the stairs, a slope of 20% or more, dated to Khufu’s reign.',
        source: 'Gourdon & Enmarch, Univ. Liverpool / IFAO (2018)',
      },
      {
        kind: 'theory',
        text: 'The team suggested that ropes were tied to wooden posts in a basic pulley system that eased the haulers’ work. The details are a reconstruction from postholes.',
      },
      {
        kind: 'model',
        text: 'Rope turning half a circle round a fixed post, friction 0.3: the capstan equation gives e^(0.3π) ≈ 2.6, so only 39% of the pull gets through. A post used to hold the load works the other way, and 1 man can hold 2.6 men’s worth.',
      },
      {
        kind: 'model',
        text: 'The ramp’s real surface is unknown; here it has a wetted timber track. Feet on loose ramp fill slip beyond 0.6 × body weight; on steps they cannot slip.',
      },
    ],
    stone: 'travertine',
    blockM: [1.2, 1, 1],
    sledgeKg: 280,
    approachM: 0,
    riseM: 6,
    topM: 8,
    finishOnTopM: 0,
    rampWidthM: 3,
    footing: 'sand',
    controls: { crew: { min: 1, max: 45 }, crewModes: ['ahead', 'stairs', 'redirect'] },
    limits: {},
    defaults: { crew: 45, surface: 'timberWet', waterPct: 0, run: 30, crewMode: 'ahead' },
    score: 'crew',
    stars: { three: 39, two: 42 },
  },
  {
    kind: 'lever',
    id: 'herodotus-levers',
    hint: 'Three levers share the load, so each needs fewer men. Then find the fulcrum that gives the thickest shim the timber can take.',
    title: 'Step by step',
    place: 'on the pyramid’s fifth course',
    when: 'as Herodotus told it, about 450 BC',
    goal: 'Lever a 2.5-tonne block up a 1 m course in at most 30 strokes, for the least total work.',
    story: [
      'Herodotus, writing about two thousand years after Khufu, says the pyramid was built like stairs, and that the stones were raised from tier to tier with machines made of short timbers.',
      'Lift one end with levers, slip a shim under it, lift the other end, shim that, and repeat. Choose how many levers, how long, where the fulcrum goes, how many men press each lever, and how thick each shim is.',
    ],
    lesson:
      'A lever trades force for distance: put the fulcrum close to the block and a few men lift a tonne, but each stroke raises it only a few centimetres. Move the fulcrum out and each stroke lifts more, until the timber snaps or the men can no longer press it down.',
    notes: [
      {
        kind: 'evidence',
        text: '“This pyramid was made like stairs … the workmen used short wooden logs as levers to raise the rest of the stones.”',
        source: 'Herodotus, Histories 2.125, trans. A. D. Godley (1920)',
      },
      {
        kind: 'theory',
        text: 'Herodotus wrote two millennia after the building and no such machine has been found. Wooden models from a foundation deposit of Hatshepsut’s temple, about a thousand years after Khufu, may show a related tool: the Metropolitan Museum catalogues one as a model stone rocker, though its text calls it a brick cradle.',
        source: 'Met Museum 96.4.9',
      },
      {
        kind: 'evidence',
        text: 'The Great Pyramid’s courses vary: about 1.5 m at the base, about 1 m at the fifth course, and 0.5–0.6 m higher up.',
        source: 'Petrie (1883), Goyon',
      },
      {
        kind: 'model',
        text: 'Lifting one edge of a block that pivots on the other needs half its weight. Each man presses 550 N, men stand 0.5 m apart from the end, and each pushes his end down 1 m per stroke. Cedar levers 8 × 10 cm fail above 40 MPa of bending stress. Each stroke takes 20 s.',
      },
    ],
    stone: 'gizaLimestone',
    blockM: GIZA_BLOCK,
    riseM: 0.99,
    sectionM: [0.08, 0.1],
    maxStrokes: 30,
    controls: {
      levers: { min: 1, max: 3 },
      leverLengthM: { min: 2, max: 4, step: 0.5 },
      loadArmM: { min: 0.15, max: 1, step: 0.05 },
      men: { min: 1, max: 8 },
      shimCm: { min: 1, max: 30, step: 1 },
    },
    defaults: { levers: 1, leverLengthM: 2, loadArmM: 0.6, men: 2, shimCm: 10 },
    stars: { three: 16, two: 20 },
  },
  {
    kind: 'haul',
    id: 'granite-beam',
    hint: 'Wetted timber, the crew on stairs beside the ramp, and the longest ramp the fill allows.',
    title: 'Granite for the King’s Chamber',
    place: 'Great Pyramid, a construction stage',
    when: 'about 2560 BC',
    goal: 'Raise a 39-tonne granite beam 6 m with at most 260 haulers and 1,800 m³ of fill.',
    story: [
      'The King’s Chamber is lined and roofed with Aswan granite, shipped more than 900 km down the Nile. Its roof beams and those of the chambers above weigh between 25 and 80 tonnes each.',
      'This beam is 6.2 × 1.2 × 2.0 m, about 39 tonnes, on a heavy sledge. Use everything you have learned.',
    ],
    lesson:
      'Heavy loads need every trick at once: the best surface you have, a slope gentle enough for the crew, and footing that lets each man pull his full strength. Even then, the hardest moment is the start on the flat.',
    notes: [
      {
        kind: 'evidence',
        text: 'Granite beams of the King’s Chamber roof and the relieving chambers weigh about 25 to 80 tonnes; the granite came from Aswan.',
        source: 'Lehner, The Complete Pyramids (1997)',
      },
      {
        kind: 'theory',
        text: 'How the granite was lifted about 43 m to the King’s Chamber floor is unknown; ramps, levers and combinations of both have been proposed.',
      },
      {
        kind: 'model',
        text: 'Sledge 2 tonnes. Ramp 6 m wide with upright side walls. The game does not limit rope strength or how many men can share a rope.',
      },
    ],
    stone: 'aswanGranite',
    blockM: [6.2, 1.2, 2],
    sledgeKg: 2000,
    approachM: 10,
    riseM: 6,
    topM: 12,
    finishOnTopM: 2,
    rampWidthM: 6,
    footing: 'packed',
    controls: {
      crew: { min: 50, max: 260 },
      run: { min: 30, max: 200, step: 1 },
      surfaces: ['drySand', 'wetSand', 'timberDry', 'timberWet'],
      water: true,
      crewModes: ['ahead', 'stairs'],
    },
    limits: { maxFillM3: 1800 },
    defaults: { crew: 260, surface: 'timberDry', waterPct: 5, run: 60, crewMode: 'ahead' },
    score: 'crew',
    stars: { three: 256, two: 258 },
  },
  {
    kind: 'haul',
    id: 'sandbox',
    hint: 'There is nothing to win here.',
    title: 'Workshop',
    place: 'anywhere',
    when: 'any time',
    goal: 'Try any combination. Nothing is scored.',
    story: ['Every control is open. Use it to test your own ideas, or check a claim you have read.'],
    lesson: 'Physics does not care whether an idea is popular, only whether the forces add up.',
    notes: [
      {
        kind: 'model',
        text: 'Same physics as the levels. See docs/PHYSICS.md for every number and where it comes from.',
      },
    ],
    stone: 'gizaLimestone',
    blockM: GIZA_BLOCK,
    sledgeKg: 250,
    approachM: 8,
    riseM: 5,
    topM: 10,
    finishOnTopM: 2,
    rampWidthM: 3,
    footing: 'packed',
    controls: {
      crew: { min: 1, max: 400 },
      run: { min: 5, max: 120, step: 0.5 },
      surfaces: ['drySand', 'wetSand', 'timberDry', 'timberWet'],
      water: true,
      crewModes: ['ahead', 'stairs', 'redirect'],
    },
    limits: {},
    defaults: { crew: 60, surface: 'timberWet', waterPct: 5, run: 25, crewMode: 'ahead' },
    score: 'crew',
  },
];

export function levelById(id: string): Level | undefined {
  return LEVELS.find((l) => l.id === id);
}
