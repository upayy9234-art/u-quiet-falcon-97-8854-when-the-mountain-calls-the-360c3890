// Turn rules: movement, terrain, gear gates, encounters and the return.
//
// An ordinary encounter is the heart of the game. A beast telegraphs its
// intent (lunging, guarding, circling, stalking) and the player answers
// with one of five or six options whose predicted outcome is shown before
// choosing. Gear, terrain and intent all change those numbers, so the
// best answer differs from fight to fight.

import { GEAR } from './data.js';
import { generateWorld, regionAt, tileAt } from './world.js';

export function newGame(seedText) {
  const world = generateWorld(seedText);
  return {
    world,
    player: {
      x: world.start.x, y: world.start.y,
      hp: 14, maxHp: 14, focus: 1, maxFocus: 4, rations: 3,
      gear: [], cooldowns: {},
    },
    turn: 0,
    phase: 'outbound', // outbound -> return -> won | dead
    log: [
      `Seed ${world.seed}. ${world.quest.title}.`,
      world.clue,
      'Cross the nine regions. Death ends the run.',
    ],
    cacheChoice: null,
    outcome: null,
    stats: { beastsDriven: 0, beastsSlain: 0, cachesOpened: 0, gatesOpened: 0 },
  };
}

function say(state, line) {
  state.log.push(line);
  if (state.log.length > 30) state.log.splice(0, state.log.length - 30);
}

export function hasGear(state, id) {
  return state.player.gear.includes(id);
}

export function beastAt(state, x, y) {
  return state.world.beasts.find((b) => b.alive && b.x === x && b.y === y) ?? null;
}

export function adjacentBeast(state) {
  const p = state.player;
  const near = state.world.beasts.filter(
    (b) => b.alive && Math.abs(b.x - p.x) + Math.abs(b.y - p.y) === 1,
  );
  near.sort((a, b) => a.hp - b.hp);
  return near[0] ?? null;
}

const GATE_GEAR = { I: 'crampons', C: 'rope', D: 'lantern', R: 'pickaxe', M: null, W: 'cloak', F: null };

function gateRequirement(tile) {
  if (tile === 'M') return ['salt', 'bell'];
  if (tile === 'F') return ['rope', 'cloak'];
  return GATE_GEAR[tile] ? [GATE_GEAR[tile]] : null;
}

function strikeDamage(state, beast) {
  const p = state.player;
  const tile = tileAt(state.world, p.x, p.y);
  let dmg = 2;
  const why = [];
  if (hasGear(state, 'spear')) { dmg += 1; why.push('spear'); }
  if (tile === ':' && hasGear(state, 'pickaxe')) { dmg += 1; why.push('scree+pickaxe'); }
  else if (tile === ':') { dmg += 1; why.push('high ground'); }
  if ((tile === '=' || tile === '*') && hasGear(state, 'crampons')) { dmg += 1; why.push('crampon kick'); }
  if (beast.intent === 'guarding' && !hasGear(state, 'spear')) { dmg -= 1; why.push('it guards'); }
  if (beast.intent === 'lunging') { dmg += 1; why.push('it lunges in'); }
  return { dmg: Math.max(1, dmg), why };
}

function incomingDamage(state, beast, braced) {
  const p = state.player;
  const tile = tileAt(state.world, p.x, p.y);
  let dmg = beast.dmg;
  const why = [];
  if (beast.intent === 'lunging') { dmg += 1; why.push('lunge'); }
  if (beast.intent === 'guarding') { dmg -= 1; why.push('guarding'); }
  if (tile === 'T') { dmg -= 1; why.push('pine cover'); }
  if (braced) {
    dmg = Math.floor(dmg / 2);
    why.push('braced');
    if (hasGear(state, 'cloak')) { dmg = 0; why.push('cloak'); }
  }
  if (beast.blind > 0) { dmg = 0; why.push('blinded'); }
  if (beast.fed > 0) { dmg = 0; why.push('feeding'); }
  return { dmg: Math.max(0, dmg), why };
}

// The gear answer to an encounter, if the player carries a useful tool.
function gearOption(state, beast) {
  const p = state.player;
  const ready = (id) => hasGear(state, id) && !(p.cooldowns[id] > 0);
  if (ready('bell')) {
    return {
      id: 'gear', gear: 'bell', label: 'Ring the Iron Bell',
      detail: beast.alpha ? 'Alpha recoils: 2 dmg, no reply' : 'drives it off, no reply',
    };
  }
  if (ready('salt') && beast.intent !== 'guarding') {
    return { id: 'gear', gear: 'salt', label: 'Throw salt in its eyes', detail: 'drives it off, no reply' };
  }
  if (ready('lantern') && beast.intent === 'lunging') {
    return { id: 'gear', gear: 'lantern', label: 'Flare the Storm Lantern', detail: 'blinds the lunge: take 0, +1 Focus' };
  }
  if (ready('rope') && (beast.intent === 'circling' || beast.intent === 'stalking')) {
    return { id: 'gear', gear: 'rope', label: 'Snare it with the rope', detail: 'it cannot follow for 3 turns' };
  }
  if (ready('lantern')) {
    return { id: 'gear', gear: 'lantern', label: 'Flare the Storm Lantern', detail: 'blinds it: take 0, +1 Focus' };
  }
  if (ready('rope')) {
    return { id: 'gear', gear: 'rope', label: 'Snare it with the rope', detail: 'it cannot follow for 3 turns' };
  }
  return null;
}

/** Predicted options for the current encounter, best information first. */
export function encounterOptions(state) {
  const beast = adjacentBeast(state);
  if (!beast || state.phase === 'won' || state.phase === 'dead') return null;
  const p = state.player;
  const strike = strikeDamage(state, beast);
  const reply = incomingDamage(state, beast, false);
  const braced = incomingDamage(state, beast, true);
  const options = [
    {
      id: 'strike', label: `Strike the ${beast.name}`,
      detail: `${strike.dmg} dmg${strike.why.length ? ` (${strike.why.join(', ')})` : ''}; reply ${strike.dmg >= beast.hp ? 0 : reply.dmg}`,
    },
    {
      id: 'brace', label: 'Brace and read it',
      detail: `take ${braced.dmg}${braced.why.length ? ` (${braced.why.join(', ')})` : ''}, +2 Focus`,
    },
  ];
  const gear = gearOption(state, beast);
  if (gear) options.push(gear);
  if (p.focus >= 2) {
    options.push({
      id: 'focus', label: 'Focused strike (-2 Focus)',
      detail: `${strike.dmg + 2} dmg, no reply if it falls`,
    });
  }
  if (p.rations > 0 && !beast.alpha) {
    options.push({
      id: 'bait', label: 'Throw a ration (-1)',
      detail: 'it feeds for 3 turns; walk away free',
    });
  }
  options.push({
    id: 'retreat', label: 'Step back',
    detail: beast.intent === 'circling'
      ? 'it snaps at your heels: take 1, it follows'
      : beast.snared > 0 || beast.fed > 0
        ? 'it cannot follow'
        : 'it follows you',
  });
  return { beast, options };
}

function hurt(state, dmg, cause) {
  if (dmg <= 0) return;
  state.player.hp -= dmg;
  say(state, `You take ${dmg} damage (${cause}). HP ${Math.max(0, state.player.hp)}/${state.player.maxHp}.`);
  if (state.player.hp <= 0) {
    state.phase = 'dead';
    state.outcome = {
      title: 'THE MOUNTAIN KEEPS YOU',
      lines: [
        `Death ends the run in Region ${regionAt(state.player.x, state.player.y).n}.`,
        `Quest: ${state.world.quest.title} - unfinished.`,
        `Turns ${state.turn} - beasts slain ${state.stats.beastsSlain}, driven off ${state.stats.beastsDriven}.`,
        'Press R to retry this seed, N for a new seed.',
      ],
    };
    say(state, 'Death ends the run.');
  }
}

function driveOff(state, beast, how) {
  beast.alive = false;
  state.stats.beastsDriven += 1;
  say(state, `${beast.name} is driven off (${how}).`);
  if (beast.alpha) completeObjective(state);
}

function slay(state, beast) {
  beast.alive = false;
  state.stats.beastsSlain += 1;
  say(state, `${beast.name} falls.`);
  if (beast.alpha) completeObjective(state);
}

// The pass changes behind you once the quest is settled.
function changePass(state) {
  const world = state.world;
  if (world.changed) return;
  world.changed = true;
  for (let y = 0; y < world.grid.length; y += 1) {
    for (let x = 0; x < world.grid[y].length; x += 1) {
      if (world.grid[y][x] === '~') world.grid[y][x] = '='; // river freezes
      else if (world.grid[y][x] === '%') world.grid[y][x] = ','; // thorn dies back
    }
  }
  // A rockfall seals the Bear Shortcut; the frozen ford opens instead.
  const shortcut = world.passes.find((p) => p.label === 'Bear Shortcut');
  if (shortcut) world.grid[shortcut.y][shortcut.x] = '^';
  // Fresh beasts den along the way home.
  let id = 1000 + state.turn;
  for (const spot of [{ x: 31, y: 21 }, { x: 30, y: 12 }, { x: 12, y: 12 }]) {
    if (!beastAt(state, spot.x, spot.y)) {
      state.world.beasts.push({
        id: id += 1, x: spot.x, y: spot.y, kind: 'wolf', glyph: 'w',
        name: 'Return Wolf', hp: 5, maxHp: 5, dmg: 2, intent: 'circling',
        intentTurn: 0, fed: 0, snared: 0, blind: 0, alive: true,
        home: regionAt(spot.x, spot.y).n, alpha: false,
      });
    }
  }
  say(state, 'THE PASS HAS CHANGED: the river froze (=), thorn died back,');
  say(state, 'a rockfall sealed the Bear Shortcut, wolves den on the way home.');
}

function completeObjective(state) {
  if (state.world.objective.done) return;
  state.world.objective.done = true;
  state.phase = 'return';
  say(state, `Quest settled: ${state.world.quest.title}. Now return to the trailhead (<) in Region 1.`);
  changePass(state);
}

function checkTileEvents(state) {
  const p = state.player;
  const world = state.world;
  const tile = tileAt(world, p.x, p.y);

  for (const pickup of world.pickups) {
    if (!pickup.taken && pickup.x === p.x && pickup.y === p.y) {
      pickup.taken = true;
      p.gear.push(pickup.gear);
      say(state, `You take the ${GEAR[pickup.gear].name}. ${GEAR[pickup.gear].use}`);
    }
  }
  for (const cache of world.caches) {
    if (!cache.taken && cache.x === p.x && cache.y === p.y) {
      state.cacheChoice = cache;
      say(state, 'A supply cache: choose one bonus (keys 1-2).');
    }
  }
  for (const shrine of world.shrines) {
    if (!shrine.used && shrine.x === p.x && shrine.y === p.y) {
      shrine.used = true;
      const healed = Math.min(3, p.maxHp - p.hp);
      p.hp += healed;
      say(state, `You rest at the shrine (+${healed} HP). It will not help again.`);
    }
  }
  if (tile === '!') say(state, world.clue);
  if (tile === '%' && !hasGear(state, 'cloak')) hurt(state, 1, 'thorn');
  if (tile === '~' && !hasGear(state, 'cloak')) {
    p.focus = Math.max(0, p.focus - 1);
    say(state, 'The river is bitter cold (-1 Focus).');
  }
  if ((tile === '=' || tile === '*') && !hasGear(state, 'crampons') && state.turn % 3 === 0) {
    say(state, 'You slip on the ice and lose your footing (crampons would prevent this).');
  }

  const obj = world.objective;
  if (!obj.done && p.x === obj.x && p.y === obj.y) {
    if (world.quest.id === 'relic') {
      say(state, 'You lift the Sun Relic from the summit shrine.');
      completeObjective(state);
    } else if (world.quest.id === 'curse') {
      if (hasGear(state, 'bell')) {
        say(state, 'You ring the Iron Bell; the curse breaks like thin ice.');
        completeObjective(state);
      } else {
        say(state, 'The cursed shrine hums. You need the Iron Bell (Region 8) to break it.');
      }
    }
  }

  if (tile === '<') {
    if (state.phase === 'return') {
      state.phase = 'won';
      state.outcome = {
        title: 'YOU CAME BACK DOWN',
        lines: [
          `Quest complete: ${world.quest.title}.`,
          `Seed ${world.seed} - turns ${state.turn} - HP ${p.hp}/${p.maxHp}.`,
          `Beasts slain ${state.stats.beastsSlain}, driven off ${state.stats.beastsDriven}; gates opened ${state.stats.gatesOpened}.`,
          'Press R to replay this seed, N for a new seed.',
        ],
      };
      say(state, 'You reach the trailhead. The mountain lets you go.');
    } else {
      say(state, 'The trailhead. Leaving now would abandon the quest.');
    }
  }
}

const INTENTS = ['stalking', 'lunging', 'guarding', 'circling'];

function beastTurn(state) {
  const p = state.player;
  for (const beast of state.world.beasts) {
    if (!beast.alive || state.phase === 'dead' || state.phase === 'won') continue;
    if (beast.fed > 0) beast.fed -= 1;
    if (beast.snared > 0) beast.snared -= 1;
    if (beast.blind > 0) beast.blind -= 1;
    const dist = Math.abs(beast.x - p.x) + Math.abs(beast.y - p.y);
    const sameRegion = regionAt(beast.x, beast.y).n === regionAt(p.x, p.y).n;
    if (dist > 7 && !sameRegion) continue;
    if (dist > 9) continue;
    beast.intentTurn += 1;
    if (beast.intentTurn % 2 === 0) {
      const idx = INTENTS.indexOf(beast.intent);
      beast.intent = INTENTS[(idx + 1 + (beast.id % 2)) % INTENTS.length];
    }
    if (dist === 1) {
      // Adjacent beasts strike on their turn unless the player just
      // answered them in an encounter (handled by actEncounter).
      continue;
    }
    if (beast.fed > 0 || beast.snared > 0 || beast.blind > 0) continue;
    // Step toward the player if a passable tile gets closer.
    const steps = [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .map(([dx, dy]) => ({ x: beast.x + dx, y: beast.y + dy }))
      .filter((s) => {
        const t = tileAt(state.world, s.x, s.y);
        return t !== '^' && !gateRequirement(t) && !beastAt(state, s.x, s.y)
          && !(s.x === p.x && s.y === p.y);
      })
      .sort((a, b) => (Math.abs(a.x - p.x) + Math.abs(a.y - p.y))
        - (Math.abs(b.x - p.x) + Math.abs(b.y - p.y)));
    if (steps.length && Math.abs(steps[0].x - p.x) + Math.abs(steps[0].y - p.y) < dist) {
      beast.x = steps[0].x;
      beast.y = steps[0].y;
      if (Math.abs(beast.x - p.x) + Math.abs(beast.y - p.y) === 1) {
        say(state, `${beast.name} closes in - it is ${beast.intent}. Choose an answer (1-6) or move.`);
      }
    }
  }
}

function endTurn(state) {
  state.turn += 1;
  for (const id of Object.keys(state.player.cooldowns)) {
    if (state.player.cooldowns[id] > 0) state.player.cooldowns[id] -= 1;
  }
  beastTurn(state);
}

/** Move one tile (or bump a beast to strike it). Returns true if a turn passed. */
export function move(state, dx, dy) {
  if (state.phase === 'won' || state.phase === 'dead' || state.cacheChoice) return false;
  const p = state.player;
  const nx = p.x + dx;
  const ny = p.y + dy;
  const beast = beastAt(state, nx, ny);
  if (beast) return actEncounter(state, 'strike');
  const tile = tileAt(state.world, nx, ny);
  if (tile === '^') {
    say(state, 'Mountain wall. The passes are the pale gaps in the ^ ranges.');
    return false;
  }
  const need = gateRequirement(tile);
  if (need && !need.some((g) => hasGear(state, g))) {
    const names = need.map((g) => GEAR[g].name).join(' or ');
    say(state, `Blocked: this pass needs the ${names}. The clue and gear list point the way.`);
    return false;
  }
  if (need) {
    const pass = state.world.passes.find((pp) => pp.x === nx && pp.y === ny);
    if (pass && !pass.opened) {
      pass.opened = true;
      state.stats.gatesOpened += 1;
      say(state, `Your gear opens the ${pass.label}.`);
    }
  }
  // Leaving an adjacent circling beast costs a snap.
  const adj = adjacentBeast(state);
  p.x = nx;
  p.y = ny;
  if (adj && adj.intent === 'circling' && adj.fed === 0 && adj.snared === 0) {
    hurt(state, 1, `${adj.name} snaps as you step away`);
  }
  checkTileEvents(state);
  if (state.phase !== 'won' && state.phase !== 'dead') endTurn(state);
  return true;
}

export function waitTurn(state) {
  if (state.phase === 'won' || state.phase === 'dead' || state.cacheChoice) return false;
  state.player.focus = Math.min(state.player.maxFocus, state.player.focus + 1);
  say(state, 'You wait and watch (+1 Focus).');
  endTurn(state);
  return true;
}

/** Answer an encounter with one of encounterOptions(state).options ids. */
export function actEncounter(state, optionId) {
  const enc = encounterOptions(state);
  if (!enc) return false;
  const { beast, options } = enc;
  const option = options.find((o) => o.id === optionId);
  if (!option) return false;
  const p = state.player;

  if (optionId === 'strike' || optionId === 'focus') {
    const base = strikeDamage(state, beast).dmg;
    const dmg = optionId === 'focus' ? base + 2 : base;
    if (optionId === 'focus') p.focus -= 2;
    beast.hp -= dmg;
    say(state, `You strike the ${beast.name} for ${dmg}. (${Math.max(0, beast.hp)}/${beast.maxHp} HP)`);
    if (beast.hp <= 0) slay(state, beast);
    else hurt(state, incomingDamage(state, beast, false).dmg, `${beast.name} replies`);
  } else if (optionId === 'brace') {
    p.focus = Math.min(p.maxFocus, p.focus + 2);
    say(state, `You brace and read the ${beast.name} (+2 Focus).`);
    hurt(state, incomingDamage(state, beast, true).dmg, `${beast.name} tests your guard`);
  } else if (optionId === 'gear') {
    p.cooldowns[option.gear] = 4;
    if (option.gear === 'bell') {
      if (beast.alpha) {
        beast.hp -= 2;
        say(state, `The bell tolls; the Alpha recoils (-2 HP, ${Math.max(0, beast.hp)} left).`);
        if (beast.hp <= 0) driveOff(state, beast, 'the bell');
      } else driveOff(state, beast, 'the bell');
    } else if (option.gear === 'salt') {
      driveOff(state, beast, 'salt in its eyes');
    } else if (option.gear === 'lantern') {
      beast.blind = 2;
      p.focus = Math.min(p.maxFocus, p.focus + 1);
      say(state, `Lantern flare blinds the ${beast.name} (+1 Focus). Strike or slip past now.`);
    } else if (option.gear === 'rope') {
      beast.snared = 3;
      say(state, `Your snare holds the ${beast.name} for 3 turns.`);
    }
  } else if (optionId === 'bait') {
    p.rations -= 1;
    beast.fed = 3;
    say(state, `The ${beast.name} falls on the ration. You have 3 free turns.`);
  } else if (optionId === 'retreat') {
    // Step directly away if that tile is open.
    const dx = Math.sign(p.x - beast.x);
    const dy = Math.sign(p.y - beast.y);
    const nx = p.x + dx;
    const ny = p.y + dy;
    const tile = tileAt(state.world, nx, ny);
    if (tile !== '^' && !beastAt(state, nx, ny) && !gateRequirement(tile)) {
      p.x = nx; p.y = ny;
      checkTileEvents(state);
    } else {
      say(state, 'No room to step back - the mountain is at your heels.');
    }
    if (beast.intent === 'circling' && beast.fed === 0 && beast.snared === 0) {
      hurt(state, 1, `${beast.name} snaps at your heels`);
    }
  }
  if (state.phase !== 'won' && state.phase !== 'dead') endTurn(state);
  return true;
}

export function chooseCache(state, index) {
  const cache = state.cacheChoice;
  if (!cache) return false;
  const choice = cache.choices[index];
  if (!choice) return false;
  const p = state.player;
  if (choice.apply === 'rations') p.rations += 2;
  else if (choice.apply === 'heal') p.hp = Math.min(p.maxHp, p.hp + 4);
  else if (choice.apply === 'focus') { p.maxFocus += 2; p.focus += 2; }
  else if (choice.apply === 'boots') { p.maxHp += 2; p.hp = Math.min(p.maxHp, p.hp + 2); }
  cache.taken = true;
  state.cacheChoice = null;
  state.stats.cachesOpened += 1;
  state.world.grid[cache.y][cache.x] = '.';
  say(state, `Cache: ${choice.name}.`);
  return true;
}
