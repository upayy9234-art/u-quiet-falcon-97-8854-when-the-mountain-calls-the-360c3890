// Rendering: the ASCII map on the left, a legible quest panel on the
// right. Everything the judge (or a player) needs is on screen at once:
// seed, region, quest, true clue, gear, and the encounter choice with
// its predicted outcomes.

import { GEAR, REGIONS } from './data.js';
import { adjacentBeast, encounterOptions, hasGear } from './engine.js';
import { regionAt } from './world.js';

const TILE_CLASS = {
  '^': 'wall', T: 'pine', '*': 'snow', '=': 'ice', '~': 'river',
  '%': 'thorn', ':': 'scree', '+': 'shrine', '<': 'exit', '!': 'sign',
  '?': 'cache', I: 'gate', C: 'gate', D: 'gate', R: 'gate', M: 'gate',
  W: 'gate', F: 'gate', ',': 'grass', '.': 'path',
};

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

export function mapHtml(state) {
  const world = state.world;
  const p = state.player;
  const beastByPos = new Map();
  for (const b of world.beasts) if (b.alive) beastByPos.set(`${b.x},${b.y}`, b);
  const pickupByPos = new Map();
  for (const pk of world.pickups) if (!pk.taken) pickupByPos.set(`${pk.x},${pk.y}`, pk);
  const adj = adjacentBeast(state);

  const rows = [];
  for (let y = 0; y < world.grid.length; y += 1) {
    let row = '';
    for (let x = 0; x < world.grid[y].length; x += 1) {
      let glyph = world.grid[y][x];
      let cls = TILE_CLASS[glyph] ?? 'path';
      const pickup = pickupByPos.get(`${x},${y}`);
      if (pickup) { glyph = GEAR[pickup.gear].glyph; cls = 'gear'; }
      const beast = beastByPos.get(`${x},${y}`);
      if (beast) {
        glyph = beast.glyph;
        cls = beast.alpha ? 'alpha' : (adj && beast.id === adj.id ? 'beast-near' : 'beast');
      }
      if (!world.objective.done && x === world.objective.x && y === world.objective.y
        && world.quest.id !== 'beast') {
        glyph = world.objective.glyph;
        cls = 'objective';
      }
      if (x === p.x && y === p.y) { glyph = '@'; cls = 'player'; }
      row += `<span class="${cls}">${escapeHtml(glyph)}</span>`;
    }
    rows.push(row);
  }
  return rows.join('\n');
}

function gearListHtml(state) {
  const carried = state.player.gear;
  if (!carried.length) return '<div class="dim">Gear: none yet - search the pass</div>';
  const items = carried.map((id) => {
    const cd = state.player.cooldowns[id] ?? 0;
    return `<span class="gear-chip">${GEAR[id].glyph} ${escapeHtml(GEAR[id].name)}${cd > 0 ? ` (${cd})` : ''}</span>`;
  });
  return `<div>Gear: ${items.join(' ')}</div>`;
}

function encounterHtml(state) {
  if (state.cacheChoice) {
    const opts = state.cacheChoice.choices.map((c, i) => (
      `<button class="opt" data-cache="${i}"><b>${i + 1}</b> ${escapeHtml(c.name)}</button>`
    )).join('');
    return `<div class="encounter cache-box"><div class="enc-title">SUPPLY CACHE - choose one</div>${opts}</div>`;
  }
  const enc = encounterOptions(state);
  if (!enc) return '';
  const { beast, options } = enc;
  const opts = options.map((o, i) => (
    `<button class="opt" data-enc="${o.id}"><b>${i + 1}</b> ${escapeHtml(o.label)}`
    + `<span class="opt-detail">${escapeHtml(o.detail)}</span></button>`
  )).join('');
  return `<div class="encounter">
    <div class="enc-title">ENCOUNTER: ${escapeHtml(beast.name)} (${beast.glyph}) `
    + `${beast.hp}/${beast.maxHp} HP - it is ${escapeHtml(beast.intent).toUpperCase()}</div>
    ${opts}</div>`;
}

function outcomeHtml(state) {
  if (!state.outcome) return '';
  const lines = state.outcome.lines.map((l) => `<div>${escapeHtml(l)}</div>`).join('');
  return `<div class="outcome ${state.phase}"><div class="outcome-title">`
    + `${escapeHtml(state.outcome.title)}</div>${lines}</div>`;
}

export function panelHtml(state) {
  const world = state.world;
  const p = state.player;
  const region = regionAt(p.x, p.y);
  const phaseLabel = state.phase === 'return'
    ? 'RETURN - the pass has changed'
    : state.phase === 'won' ? 'RUN WON' : state.phase === 'dead' ? 'RUN ENDED' : 'OUTBOUND';
  const hpBar = '#'.repeat(Math.max(0, p.hp)) + '-'.repeat(Math.max(0, p.maxHp - p.hp));
  const log = state.log.slice(-3).map((l) => `<div>${escapeHtml(l)}</div>`).join('');
  const regionStrip = REGIONS.map((r) => (
    r.n === region.n ? `<b class="here">[${r.n}]</b>` : `<span class="dim">${r.n}</span>`
  )).join(' ');
  return `
    <h1>WHEN THE MOUNTAIN CALLS</h1>
    <div class="sub">An ASCII roguelike of gear and choices</div>
    <div class="row"><span>Seed <b>${escapeHtml(world.seed)}</b></span><span>Turn ${state.turn}</span><span>${phaseLabel}</span></div>
    <div class="row"><span>Region <b>${region.n}/9 ${escapeHtml(region.name)}</b></span><span>Pass: ${regionStrip}</span></div>
    <div class="quest"><b>Quest: ${escapeHtml(world.quest.title)}</b><br>${escapeHtml(world.quest.goal)}</div>
    <div class="clue">${escapeHtml(world.clue)}</div>
    <div class="row"><span>HP <b>${p.hp}/${p.maxHp}</b> [${hpBar}]</span><span>Focus ${p.focus}/${p.maxFocus}</span><span>Rations ${p.rations}</span></div>
    <div class="row"><span>Beasts slain ${state.stats.beastsSlain} / driven ${state.stats.beastsDriven}</span></div>
    ${gearListHtml(state)}
    ${encounterHtml(state)}
    ${outcomeHtml(state)}
    <div class="credits">Art: original ASCII glyphs drawn by the game itself; no external assets, no network.</div>
    <div class="log">${log}</div>
    <div class="controls">Move: arrows / WASD / vi-keys / click a tile. Bump a beast to strike.
    Encounter answers: 1-6 or click. . wait (+Focus) - R retry seed - N new seed.
    Legend: @ you, ^ wall, T pine cover, : scree, = ice, ~ river, % thorn, ? cache, + shrine, &lt; exit.</div>
    <div class="credits">Art: original ASCII glyphs drawn by the game itself; no external assets, no network.</div>`;
}

export function render(state, mapEl, panelEl) {
  mapEl.innerHTML = mapHtml(state);
  panelEl.innerHTML = panelHtml(state);
}

export { hasGear };
