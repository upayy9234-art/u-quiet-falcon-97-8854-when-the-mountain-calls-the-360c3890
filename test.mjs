// Logic tests: node test.mjs
import assert from 'node:assert';
import { actEncounter, chooseCache, encounterOptions, move, newGame } from './game/src/engine.js';
import { generateWorld, regionAt } from './game/src/world.js';

// Deterministic seeds: same seed, same pass and quest.
const a = generateWorld('424242');
const b = generateWorld('424242');
assert.equal(a.quest.id, b.quest.id);
assert.deepEqual(a.grid, b.grid);
assert.deepEqual(a.pickups, b.pickups);

// All three quest kinds occur across seeds, each with a true clue.
const quests = new Set();
for (let i = 0; i < 60; i += 1) {
  const w = generateWorld(String(i));
  quests.add(w.quest.id);
  assert.match(w.clue, /True clue/);
  assert.equal(w.objective.x >= 42, true);
}
assert.deepEqual([...quests].sort(), ['beast', 'curse', 'relic']);

// Nine regions, snake numbering.
assert.equal(regionAt(3, 22).n, 1);
assert.equal(regionAt(57, 3).n, 9);
assert.equal(regionAt(10, 4).n, 7);

// Connectivity with all gear: BFS from start reaches objective and exit.
function reachable(seed, gear) {
  const state = newGame(seed);
  state.player.gear = gear;
  const seen = new Set([`${state.player.x},${state.player.y}`]);
  const queue = [{ x: state.player.x, y: state.player.y }];
  const gateGear = { I: ['crampons'], C: ['rope'], D: ['lantern'], R: ['pickaxe'], M: ['salt', 'bell'], W: ['cloak'], F: ['rope', 'cloak'] };
  while (queue.length) {
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx; const y = cur.y + dy;
      const k = `${x},${y}`;
      if (seen.has(k) || x < 0 || y < 0 || x >= 63 || y >= 27) continue;
      const tile = state.world.grid[y][x];
      if (tile === '^') continue;
      if (gateGear[tile] && !gateGear[tile].some((g) => gear.includes(g))) continue;
      seen.add(k); queue.push({ x, y });
    }
  }
  return seen;
}
const allGear = ['crampons', 'rope', 'lantern', 'cloak', 'pickaxe', 'salt', 'bell', 'spear'];
for (const seed of ['1', '2', '3', '424242', '777', '99']) {
  const seen = reachable(seed, allGear);
  const w = generateWorld(seed);
  assert.ok(seen.has(`${w.objective.x},${w.objective.y}`), `objective reachable ${seed}`);
  assert.ok(seen.has('2,22'), `exit reachable ${seed}`);
  // Without gear the summit is not reachable through the gated snake.
  const bare = reachable(seed, []);
  assert.ok(!bare.has(`${w.objective.x},${w.objective.y}`), `gear gates summit ${seed}`);
}

// Gear gate blocks, then opens with the right gear.
{
  const state = newGame('424242');
  state.player.x = 40; state.player.y = 22;
  assert.equal(move(state, 1, 0), false); // icefall, no crampons
  state.player.gear.push('crampons');
  assert.equal(move(state, 1, 0), true);
  assert.equal(state.stats.gatesOpened, 1);
}

// Encounter: options are predicted and gear changes the answer.
{
  const state = newGame('424242');
  state.player.x = 30; state.player.y = 22;
  const beast = state.world.beasts.find((x) => !x.alpha);
  beast.x = 31; beast.y = 22; beast.intent = 'lunging'; beast.hp = 5; beast.maxHp = 5;
  for (const other of state.world.beasts) if (other !== beast) other.alive = false;
  const enc = encounterOptions(state);
  assert.ok(enc.options.length >= 4);
  assert.match(enc.options[0].detail, /dmg/);
  const hpBefore = state.player.hp;
  assert.equal(actEncounter(state, 'brace'), true);
  assert.ok(state.player.focus >= 3);
  assert.ok(state.player.hp <= hpBefore);
  // Bait ends the threat without a fight.
  beast.intent = 'circling';
  assert.equal(actEncounter(state, 'bait'), true);
  assert.equal(beast.fed > 0, true);
}

// Cache choice applies exactly one bonus.
{
  const state = newGame('424242');
  const cache = state.world.caches[0];
  state.player.x = cache.x; state.player.y = cache.y;
  move(state, 0, 0); // no-op direction is not a move; set choice directly below
  state.cacheChoice = cache;
  const rations = state.player.rations;
  assert.equal(chooseCache(state, 0), true);
  assert.equal(state.player.rations, rations + 2);
  assert.equal(state.cacheChoice, null);
}

// Objective completion changes the pass and return wins; death ends.
{
  const state = newGame('424242'); // relic quest
  state.player.gear = allGear.slice();
  state.player.x = state.world.objective.x;
  state.player.y = state.world.objective.y;
  move(state, 1, 0);
  move(state, -1, 0); // step back onto the relic tile
  assert.equal(state.phase, 'return');
  assert.equal(state.world.changed, true);
  assert.equal(state.world.grid[17][10], '^'); // shortcut sealed
  state.player.x = 3; state.player.y = 22;
  move(state, -1, 0);
  assert.equal(state.phase, 'won');
  assert.match(state.outcome.title, /CAME BACK/);
}
{
  const state = newGame('424242');
  state.player.hp = 1;
  state.player.x = 30; state.player.y = 22;
  const beast = state.world.beasts.find((x) => !x.alpha);
  beast.x = 31; beast.y = 22; beast.intent = 'lunging'; beast.dmg = 3; beast.hp = 9; beast.maxHp = 9;
  for (const other of state.world.beasts) if (other !== beast) other.alive = false;
  actEncounter(state, 'strike');
  assert.equal(state.phase, 'dead');
  assert.match(state.outcome.title, /MOUNTAIN KEEPS/);
}

console.log('all tests passed');
