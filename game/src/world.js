// Seeded generation of the nine-region mountain pass.
//
// The map is a 63x27 ASCII grid in a 3x3 arrangement of regions. Mountain
// walls separate the regions; named passes cut through them. The intended
// snake route (1-2-3-...-9) is gated by gear found one region earlier, so
// every seed is solvable, while two rough shortcuts reward a player who
// would rather fight than fetch.

import { makeRng, hashSeed } from './rng.js';
import { BEASTS, CACHE_CHOICES, GEAR, QUESTS, REGIONS } from './data.js';

export const W = 63;
export const H = 27;

// Passes through the walls. gate: gear id needed, or null for an open pass.
const PASSES = [
  // The snake route.
  { x: 20, y: 22, gate: null, label: 'Pine Pass' },
  { x: 41, y: 22, gate: 'crampons', glyph: 'I', label: 'Icefall' },
  { x: 52, y: 17, gate: 'rope', glyph: 'C', label: 'Goat Cliff' },
  { x: 41, y: 13, gate: 'lantern', glyph: 'D', label: 'Dark Cave Mouth' },
  { x: 20, y: 13, gate: 'cloak', glyph: 'W', label: 'Thorn Gate' },
  { x: 10, y: 8, gate: 'pickaxe', glyph: 'R', label: 'Rockfall' },
  { x: 20, y: 4, gate: 'salt', glyph: 'M', label: 'Curse-Mist Steps' },
  { x: 41, y: 4, gate: null, label: 'Summit Stair' },
  // Rough shortcuts: open, but guarded or punishing.
  { x: 10, y: 17, gate: null, label: 'Bear Shortcut' },
  { x: 31, y: 17, gate: 'rope', glyph: 'F', label: 'River Ford' },
  { x: 31, y: 8, gate: 'pickaxe', glyph: 'R', label: 'High Scree Cut' },
  { x: 52, y: 8, gate: 'rope', glyph: 'C', label: 'Summit Cliff' },
];

// Gear placed one region before the gate it opens (region number -> gear).
const GEAR_PLACEMENT = [
  { region: 2, gear: 'crampons' },
  { region: 3, gear: 'rope' },
  { region: 4, gear: 'lantern' },
  { region: 5, gear: 'cloak' },
  { region: 6, gear: 'pickaxe' },
  { region: 7, gear: 'salt' },
  { region: 8, gear: 'bell' },
  { region: 8, gear: 'spear' },
];

export function regionAt(x, y) {
  const col = x < 20 ? 0 : x < 41 ? 1 : x === 41 ? 1 : 2;
  const row = y < 8 ? 0 : y < 17 ? 1 : 2;
  // Wall columns belong to the region on their left for labelling.
  const c = x === 20 ? 0 : x === 41 ? 1 : col;
  return REGIONS.find((r) => r.col === c && r.row === row);
}

function regionBounds(region) {
  return {
    x0: region.col * 21 + 1, x1: region.col * 21 + 19,
    y0: region.row * 9 + 1, y1: region.row * 9 + 7,
  };
}

const THEME_GLYPHS = {
  forest: ['T', ',', '.', '.', '.'],
  ice: ['=', '=', '*', '.', '~'],
  cliff: [':', '.', '.', ',', ':'],
  cave: ['.', '.', ':', ',', 'T'],
  thorn: ['%', ',', '.', 'T', '.'],
  scree: [':', '.', '.', ':', ','],
  mist: [',', '.', 'T', '*', '.'],
  snow: ['*', '*', '=', '.', ':'],
  summit: [':', '*', '.', ',', '.'],
};

export function generateWorld(seedText) {
  const seed = String(seedText);
  const rng = makeRng(`mountain:${seed}`);
  const questIds = Object.keys(QUESTS);
  const quest = QUESTS[questIds[hashSeed(`quest:${seed}`) % questIds.length]];

  const grid = [];
  for (let y = 0; y < H; y += 1) {
    const row = [];
    for (let x = 0; x < W; x += 1) {
      if (x === 0 || y === 0 || x === W - 1 || y === H - 1) row.push('^');
      else if (x === 20 || x === 41 || y === 8 || y === 17) row.push('^');
      else {
        const region = regionAt(x, y);
        row.push(rng.pick(THEME_GLYPHS[region.theme]));
      }
    }
    grid.push(row);
  }

  const passes = PASSES.map((p) => ({ ...p, opened: !p.gate }));
  for (const p of passes) {
    grid[p.y][p.x] = p.gate ? p.glyph : '.';
    // Clear the tiles either side of every pass so it reads at a glance.
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = p.x + dx; const ny = p.y + dy;
      if (nx > 0 && ny > 0 && nx < W - 1 && ny < H - 1 && grid[ny][nx] !== '^') grid[ny][nx] = '.';
    }
  }

  const occupied = new Set();
  const key = (x, y) => `${x},${y}`;
  function freeSpot(regionNumber, minDistFrom) {
    const region = REGIONS.find((r) => r.n === regionNumber);
    const b = regionBounds(region);
    for (let tries = 0; tries < 200; tries += 1) {
      const x = rng.int(b.x0 + 1, b.x1 - 1);
      const y = rng.int(b.y0, b.y1);
      if (occupied.has(key(x, y))) continue;
      if (grid[y][x] === '^') continue;
      if (minDistFrom && Math.abs(x - minDistFrom.x) + Math.abs(y - minDistFrom.y) < 5) continue;
      occupied.add(key(x, y));
      return { x, y };
    }
    return { x: b.x0 + 2, y: b.y0 + 1 };
  }

  // Start, exit and the true clue in Region 1.
  const start = { x: 3, y: 22 };
  occupied.add(key(start.x, start.y));
  grid[start.y][start.x] = '.';
  const exit = { x: 2, y: 22 };
  grid[exit.y][exit.x] = '<';
  occupied.add(key(exit.x, exit.y));
  const signpost = { x: 5, y: 21 };
  grid[signpost.y][signpost.x] = '!';
  occupied.add(key(signpost.x, signpost.y));

  // Objective in Region 9.
  const objective = { x: 57, y: 3, glyph: quest.objectiveGlyph, done: false };
  grid[objective.y][objective.x] = quest.id === 'beast' ? '.' : quest.objectiveGlyph;
  occupied.add(key(objective.x, objective.y));
  for (let y = 2; y <= 5; y += 1) {
    for (let x = 54; x <= 60; x += 1) {
      if (grid[y][x] === '^' || grid[y][x] === '%') grid[y][x] = ':';
    }
  }

  // Gear pickups.
  const pickups = [];
  for (const placement of GEAR_PLACEMENT) {
    const spot = freeSpot(placement.region, null);
    pickups.push({ ...spot, gear: placement.gear, taken: false });
    grid[spot.y][spot.x] = '.';
  }

  // Supply caches: a real choice of two bonuses.
  const caches = [2, 5, 7].map((regionNumber, i) => {
    const spot = freeSpot(regionNumber, null);
    grid[spot.y][spot.x] = '?';
    return { ...spot, choices: CACHE_CHOICES[i % CACHE_CHOICES.length], taken: false };
  });

  // Shrines: one rest each.
  const shrines = [1, 4, 6].map((regionNumber) => {
    const spot = freeSpot(regionNumber, regionNumber === 1 ? start : null);
    grid[spot.y][spot.x] = '+';
    return { ...spot, used: false };
  });

  // Ordinary beasts: one or two per region, harder deeper in.
  const beasts = [];
  let beastId = 0;
  for (const region of REGIONS) {
    if (region.n === 9 && quest.id === 'beast') continue;
    const count = region.n === 1 ? 1 : rng.int(1, 2);
    for (let i = 0; i < count; i += 1) {
      const spot = freeSpot(region.n, region.n === 1 ? start : null);
      const template = BEASTS[(hashSeed(`${seed}:${region.n}:${i}`) + region.n) % BEASTS.length];
      beasts.push({
        id: beastId += 1, ...spot, kind: template.kind, glyph: template.glyph,
        name: template.name, hp: template.hp + Math.floor(region.n / 4),
        maxHp: template.hp + Math.floor(region.n / 4), dmg: template.dmg,
        intent: 'stalking', intentTurn: 0, fed: 0, snared: 0, blind: 0,
        alive: true, home: region.n, alpha: false,
      });
    }
  }
  if (quest.id === 'beast') {
    beasts.push({
      id: beastId += 1, x: objective.x, y: objective.y, kind: 'alpha', glyph: 'A',
      name: 'The Alpha', hp: 12, maxHp: 12, dmg: 3, intent: 'guarding',
      intentTurn: 0, fed: 0, snared: 0, blind: 0, alive: true, home: 9, alpha: true,
    });
  }

  const keyGearRegion = GEAR_PLACEMENT.find((p) => p.gear === quest.keyGear)?.region ?? 8;
  const clue = quest.id === 'relic'
    ? `True clue: the Sun Relic (*) waits in Region 9, NE. Ice guards the way - crampons lie in Region 2.`
    : quest.id === 'curse'
      ? `True clue: the cursed shrine (&) stands in Region 9, NE. Only the Iron Bell (Region ${keyGearRegion}) breaks it.`
      : `True clue: the Alpha (A) lairs in Region 9, NE. Take the Ash Spear (Region ${keyGearRegion}); do not trade blows fairly.`;

  return {
    seed, quest, clue, grid, passes, pickups, caches, shrines, beasts,
    start, exit, signpost, objective, changed: false,
  };
}

export function tileAt(world, x, y) {
  if (x < 0 || y < 0 || x >= W || y >= H) return '^';
  return world.grid[y][x];
}

export function gearName(id) {
  return GEAR[id]?.name ?? id;
}
