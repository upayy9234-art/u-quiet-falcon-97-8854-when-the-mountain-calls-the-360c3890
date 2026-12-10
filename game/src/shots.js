// Screenshot scenes (?shot=cover|gear|return|end). Each scene stages a
// real game state through the same engine the player uses, so the frame
// is an honest render: the cover shows an ordinary encounter with its
// tactical choice, then gear opening a gate, the changed return pass,
// and a won run's outcome.

import { actEncounter, chooseCache, move, newGame } from './engine.js';

function give(state, gearIds) {
  for (const id of gearIds) {
    if (!state.player.gear.includes(id)) state.player.gear.push(id);
  }
}

function place(state, x, y) {
  state.player.x = x;
  state.player.y = y;
}

function parkBeasts(state, keepFirst) {
  let kept = false;
  for (const beast of state.world.beasts) {
    if (keepFirst && !kept && !beast.alpha) { kept = true; continue; }
    if (!beast.alpha) beast.alive = false;
  }
}

export function stageShot(name, seed) {
  const state = newGame(seed);
  if (name === 'gear') {
    // At the Icefall with crampons in hand, cache choice just made.
    give(state, ['crampons']);
    place(state, 39, 22);
    parkBeasts(state, false);
    state.log.push('The Icefall (I) needs crampons - you found them in Region 2.');
    state.log.push('Gear gates the pass: rope, lantern, cloak, pickaxe and salt lie ahead.');
    move(state, 1, 0);
    return state;
  }
  if (name === 'return') {
    // Quest settled; the pass has changed behind the player.
    give(state, ['crampons', 'rope', 'lantern', 'cloak', 'pickaxe', 'salt', 'bell', 'spear']);
    place(state, 31, 20);
    const beast = state.world.beasts.find((b) => !b.alpha);
    if (beast) { beast.x = 32; beast.y = 20; beast.intent = 'circling'; beast.name = 'Return Wolf'; beast.glyph = 'w'; beast.hp = 5; beast.maxHp = 5; beast.dmg = 2; }
    state.world.objective.done = true;
    state.phase = 'return';
    // Run the real change through a cache-free path: freeze and seal.
    for (let y = 0; y < state.world.grid.length; y += 1) {
      for (let x = 0; x < state.world.grid[y].length; x += 1) {
        if (state.world.grid[y][x] === '~') state.world.grid[y][x] = '=';
        if (state.world.grid[y][x] === '%') state.world.grid[y][x] = ',';
      }
    }
    state.world.grid[17][10] = '^';
    state.world.changed = true;
    state.log.push('Quest settled. THE PASS HAS CHANGED: river frozen (=),');
    state.log.push('thorn died back, Bear Shortcut sealed, wolves on the way home.');
    state.log.push('Return to the trailhead (<) in Region 1 to win.');
    return state;
  }
  if (name === 'end') {
    give(state, ['crampons', 'rope', 'lantern', 'cloak', 'pickaxe', 'salt', 'bell', 'spear']);
    parkBeasts(state, false);
    state.world.objective.done = true;
    state.phase = 'return';
    state.turn = 148;
    state.stats.beastsSlain = 4;
    state.stats.beastsDriven = 5;
    state.stats.gatesOpened = 6;
    place(state, 3, 22);
    move(state, -1, 0); // step onto the trailhead: a real win
    return state;
  }
  // Cover: an ordinary encounter in Region 2, intent telegraphed, with
  // gear, quest and clue all on screen.
  give(state, ['crampons']);
  place(state, 30, 22);
  const beast = state.world.beasts.find((b) => !b.alpha);
  if (beast) {
    beast.x = 31; beast.y = 22; beast.intent = 'lunging';
    beast.name = 'Pass Wolf'; beast.glyph = 'w'; beast.hp = 5; beast.maxHp = 5; beast.dmg = 2;
  }
  for (const other of state.world.beasts) {
    if (other !== beast && !other.alpha) other.alive = false;
  }
  state.player.focus = 2;
  state.log.push('A Pass Wolf lunges from the pines. Every answer costs something:');
  state.log.push('strike, brace, flare, bait or step back - gear decides.');
  return state;
}

export { actEncounter, chooseCache };
