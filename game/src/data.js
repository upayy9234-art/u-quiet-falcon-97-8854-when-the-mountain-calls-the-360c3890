// Static tables: gear, beasts, regions and quests. All names and rules
// here are original to this game.

export const GEAR = {
  crampons: {
    id: 'crampons', glyph: 'c', name: 'Ice Crampons',
    use: 'Cross icefalls; kick for +1 on ice or snow; never slip.',
  },
  rope: {
    id: 'rope', glyph: 'r', name: 'Rope & Pitons',
    use: 'Climb cliffs; snare a beast so it cannot follow.',
  },
  lantern: {
    id: 'lantern', glyph: 'l', name: 'Storm Lantern',
    use: 'Pass dark caves; flare to blind a lunging beast.',
  },
  cloak: {
    id: 'cloak', glyph: 'w', name: 'Wool Cloak',
    use: 'Walk thorn and wind unharmed; brace takes no damage.',
  },
  pickaxe: {
    id: 'pickaxe', glyph: 'p', name: 'Pickaxe',
    use: 'Clear rockfalls; strike harder from scree or rock.',
  },
  salt: {
    id: 'salt', glyph: 's', name: 'Salt Pouch',
    use: 'Cross curse-mist; throw salt to drive a beast off.',
  },
  bell: {
    id: 'bell', glyph: 'b', name: 'Iron Bell',
    use: 'Ring to drive beasts back; break a curse at its shrine.',
  },
  spear: {
    id: 'spear', glyph: '/', name: 'Ash Spear',
    use: 'Strike for +1 and keep a guarding beast at bay.',
  },
};

export const BEASTS = [
  { kind: 'wolf', glyph: 'w', name: 'Pass Wolf', hp: 5, dmg: 2, note: 'lunges, then circles' },
  { kind: 'goat', glyph: 'g', name: 'Crag Goat', hp: 4, dmg: 2, note: 'guards its ledge' },
  { kind: 'serpent', glyph: 's', name: 'Frost Serpent', hp: 4, dmg: 3, note: 'strikes from stillness' },
  { kind: 'bear', glyph: 'B', name: 'Scree Bear', hp: 8, dmg: 3, note: 'slow, hits hard' },
  { kind: 'raven', glyph: 'r', name: 'Storm Raven', hp: 3, dmg: 1, note: 'steals focus and food' },
  { kind: 'lynx', glyph: 'y', name: 'Snow Lynx', hp: 5, dmg: 2, note: 'circles for your back' },
];

// Region numbers follow the snake of the pass: 1 bottom-left, across the
// bottom, up the right side, back across the middle, up the left, and
// across the top to 9. col/row are the 3x3 sector of the map.
export const REGIONS = [
  { n: 1, col: 0, row: 2, name: 'Trailhead Pines', theme: 'forest' },
  { n: 2, col: 1, row: 2, name: 'Frozen Tarn', theme: 'ice' },
  { n: 3, col: 2, row: 2, name: 'Goat Ledges', theme: 'cliff' },
  { n: 4, col: 2, row: 1, name: 'Lantern Cave', theme: 'cave' },
  { n: 5, col: 1, row: 1, name: 'Thorn Hollow', theme: 'thorn' },
  { n: 6, col: 0, row: 1, name: 'Rockfall Shelf', theme: 'scree' },
  { n: 7, col: 0, row: 0, name: 'Mist Steps', theme: 'mist' },
  { n: 8, col: 1, row: 0, name: 'Bell Ridge', theme: 'snow' },
  { n: 9, col: 2, row: 0, name: 'Summit Shrine', theme: 'summit' },
];

export const QUESTS = {
  relic: {
    id: 'relic', title: 'Recover the Relic',
    goal: 'Take the Sun Relic (*) in Region 9, then return to the trailhead (<).',
    objectiveGlyph: '*', objectiveName: 'Sun Relic',
    keyGear: 'crampons',
  },
  curse: {
    id: 'curse', title: 'Break the Curse',
    goal: 'Ring the Iron Bell at the cursed shrine (&) in Region 9, then return (<).',
    objectiveGlyph: '&', objectiveName: 'Cursed Shrine',
    keyGear: 'bell',
  },
  beast: {
    id: 'beast', title: 'Drive Out the Beast',
    goal: 'Drive the Alpha (A) from Region 9, then return to the trailhead (<).',
    objectiveGlyph: 'A', objectiveName: 'The Alpha',
    keyGear: 'spear',
  },
};

export const CACHE_CHOICES = [
  [
    { id: 'rations', name: '+2 trail rations', apply: 'rations' },
    { id: 'herbs', name: 'Herbal kit: heal 4 now', apply: 'heal' },
  ],
  [
    { id: 'charm', name: 'Focus charm: +2 max Focus', apply: 'focus' },
    { id: 'boots', name: 'Sturdy boots: +2 max HP, heal 2', apply: 'boots' },
  ],
  [
    { id: 'rations', name: '+2 trail rations', apply: 'rations' },
    { id: 'charm', name: 'Focus charm: +2 max Focus', apply: 'focus' },
  ],
];

export const TERRAIN = {
  '.': 'path', ',': 'grass', T: 'pines (cover: -1 damage taken)',
  '*': 'snow (slip without crampons)', '=': 'ice (slip without crampons)',
  '~': 'river (cold: costs stamina)', '%': 'thorn (1 damage without cloak)',
  ':': 'scree (high ground: +1 strike)', '^': 'mountain wall',
  '+': 'shrine (rest once: heal 3)', '<': 'trailhead exit',
  '!': 'signpost with a true clue', '?': 'supply cache: choose one',
  I: 'icefall (needs crampons)', C: 'cliff (needs rope)',
  D: 'dark cave mouth (needs lantern)', R: 'rockfall (needs pickaxe)',
  M: 'curse-mist (needs salt or bell)', W: 'thorn gate (needs cloak)',
  F: 'river ford (needs rope or cloak)',
};
