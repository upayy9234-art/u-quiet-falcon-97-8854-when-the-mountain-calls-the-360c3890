// Boot and input: keyboard turns first, mouse as a convenience.
// The game is fully offline; the seed comes from the URL (?seed=...)
// or is rolled fresh and shown in the panel.

import { actEncounter, chooseCache, encounterOptions, move, newGame, waitTurn } from './engine.js';
import { render } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const mapEl = document.getElementById('map');
const panelEl = document.getElementById('panel');
const statusEl = document.getElementById('status');

function rollSeed() {
  return String(Math.floor(Math.random() * 900000) + 100000);
}

let seed = params.get('seed') || rollSeed();
let state = params.get('shot') ? stageShot(params.get('shot'), seed) : newGame(seed);

function draw() {
  render(state, mapEl, panelEl);
  const last = state.log[state.log.length - 1] ?? '';
  statusEl.textContent = last;
}

function restart(newSeed) {
  seed = newSeed;
  state = newGame(seed);
  draw();
}

const KEYS = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  y: [-1, -1], u: [1, -1], b: [-1, 1], n: [1, 1],
};

document.addEventListener('keydown', (event) => {
  const key = event.key;
  if (key === 'R') { restart(seed); return; }
  if (key === 'N') {
    const entered = window.prompt('Seed for the new pass (blank = random):', '');
    restart(entered && entered.trim() ? entered.trim() : rollSeed());
    return;
  }
  if (/^[1-6]$/.test(key)) {
    const index = Number(key) - 1;
    if (state.cacheChoice) {
      if (chooseCache(state, index)) draw();
      return;
    }
    const enc = encounterOptions(state);
    if (enc && enc.options[index]) {
      actEncounter(state, enc.options[index].id);
      draw();
    }
    return;
  }
  if (key === '.' || key === ' ') {
    if (waitTurn(state)) draw();
    event.preventDefault();
    return;
  }
  const dir = KEYS[key] ?? KEYS[key.toLowerCase()];
  if (dir) {
    move(state, dir[0], dir[1]);
    draw();
    event.preventDefault();
  }
});

panelEl.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.dataset.enc) actEncounter(state, button.dataset.enc);
  else if (button.dataset.cache !== undefined) chooseCache(state, Number(button.dataset.cache));
  draw();
});

// Click a neighbouring tile to step there (or bump a beast).
mapEl.addEventListener('click', (event) => {
  const rect = mapEl.getBoundingClientRect();
  const cellW = rect.width / 63;
  const cellH = rect.height / 27;
  const x = Math.floor((event.clientX - rect.left) / cellW);
  const y = Math.floor((event.clientY - rect.top) / cellH);
  const dx = Math.sign(x - state.player.x);
  const dy = Math.sign(y - state.player.y);
  if (dx !== 0 || dy !== 0) {
    move(state, dx, dy);
    draw();
  }
});

draw();
