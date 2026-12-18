// main.js — Lantern Tide's conductor: screens (title / duel / help / end),
// mouse + keyboard input, turn flow with the Keeper's animated reply, and the
// deterministic ?shot= staging used to photograph real game states.

import { PLAYER_DECK, KEEPER_DECK, byId, ELEMENTS } from './cards.js';
import { newDuel, playCard, attack, endTurn, legalTargets, BOARD_MAX } from './engine.js';
import { KEEPERS, computeIntent, nextKeeperAction } from './ai.js';
import { $, el, cardFace, spiritToken, cardBack, emptySlot, renderHeroes, renderResonance, centerOf } from './render.js';
import { startRiver, floatNumber, burst, shake, sfx, setMuted, isMuted } from './fx.js';

const stage = $('#stage');
const floaters = $('#floaters');
let state = null;
let keeperKey = 'keeper';
let keeper = KEEPERS.keeper;
let selectedAttacker = null;
let selectedCard = null;
let busy = false;
let stats = { played: 0, chains: 0, bestChain: 0, damage: 0 };

function fitStage() {
  const scale = Math.min(innerWidth / 1280, innerHeight / 720);
  stage.style.transform = `scale(${scale})`;
  stage.style.marginTop = `${Math.max(0, (innerHeight - 720 * scale) / 2)}px`;
}
addEventListener('resize', fitStage);
fitStage();
startRiver($('#river'));

function say(text) { $('#ticker').textContent = text; }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function renderAll() {
  if (!state) return;
  renderHeroes(state, keeper);
  renderResonance(state);
  const intent = computeIntent(state);
  $('#intent-text').textContent = `${intent.icon} ${intent.text}`;

  const foeHand = $('#foe-hand');
  foeHand.replaceChildren(...state.foe.hand.map(() => cardBack(true)));

  const targets = selectedAttacker != null ? legalTargets(state, 'player', selectedAttacker) : [];
  const targetUids = new Set(targets.filter((t) => t.type === 'spirit').map((t) => t.uid));
  $('#foe-hero').classList.toggle('targetable', targets.some((t) => t.type === 'hero'));

  const foeBoard = $('#foe-board');
  foeBoard.replaceChildren(
    ...(state.foe.board.length
      ? state.foe.board.map((m) => spiritToken(m, { foe: true, targeted: targetUids.has(m.uid) }))
      : [emptySlot('The Keeper\'s shore is empty — strike the hero!')]),
  );
  const myBoard = $('#my-board');
  myBoard.replaceChildren(
    ...(state.player.board.length
      ? state.player.board.map((m) => spiritToken(m, {
          ready: state.active === 'player' && m.canAttack && !busy,
        }))
      : [emptySlot('Your shore — play a spirit from your hand')]),
  );
  for (const node of myBoard.children) {
    if (node.dataset.uid && Number(node.dataset.uid) === selectedAttacker) {
      node.style.boxShadow = '0 0 0 3px #3fb6d9, 0 0 26px #3fb6d9aa';
    }
  }

  const hand = $('#my-hand');
  hand.replaceChildren(...state.player.hand.map((id, i) => {
    const card = byId[id];
    const playable = state.active === 'player' && !busy && card.cost <= state.player.energy
      && (card.kind !== 'spirit' || state.player.board.length < BOARD_MAX);
    const chainBonus = playable && state.player.resonanceEl === card.el
      ? state.player.resonance : 0;
    const node = cardFace(card, { playable, selected: selectedCard === i, chainBonus });
    node.dataset.index = String(i);
    node.addEventListener('click', () => onCardClick(i));
    return node;
  }));

  $('#turn-banner').textContent = state.winner
    ? 'The duel is decided'
    : state.active === 'player' ? `⚔ Your turn · round ${state.turn}` : `${keeper.portrait} Keeper's turn…`;
  $('#end-turn').disabled = busy || state.active !== 'player' || !!state.winner;
  wireBoardClicks();
}

function wireBoardClicks() {
  for (const node of $('#my-board').children) {
    if (!node.dataset.uid) continue;
    node.addEventListener('click', () => onMySpiritClick(Number(node.dataset.uid)));
  }
  for (const node of $('#foe-board').children) {
    if (!node.dataset.uid) continue;
    node.addEventListener('click', () => onFoeSpiritClick(Number(node.dataset.uid), node));
  }
}

// ---- player actions ------------------------------------------------------

function fxForEvents(events, who) {
  for (const ev of events || []) {
    const heroNode = ev.who === 'foe' ? $('#foe-hero') : $('#my-hero');
    const c = centerOf(heroNode, stage);
    if (ev.fx === 'burn') { floatNumber(floaters, c.x, c.y, `-${ev.n}`); burst(floaters, c.x, c.y, '#ff7a3c'); sfx.hurt(); }
    if (ev.fx === 'heal' && ev.n > 0) { floatNumber(floaters, c.x, c.y, `+${ev.n}`, 'heal'); sfx.heal(); }
    if (ev.fx === 'armor') floatNumber(floaters, c.x, c.y, `🛡+${ev.n}`, 'info');
    if (ev.fx === 'freeze') { sfx.freeze(); say('❄ Frozen solid — it skips its next attack.'); }
    if (ev.fx === 'splash' || ev.fx === 'quake') { shake(stage, 1); sfx.clash(); }
    if (ev.fx === 'rally') { sfx.chain(3); say('🌺 The whole shore blooms: +1/+1 to every spirit.'); }
    if (ev.fx === 'draw' && who === 'player') sfx.draw();
  }
}

function onCardClick(index) {
  if (busy || !state || state.active !== 'player' || state.winner) return;
  const card = byId[state.player.hand[index]];
  if (!card) return;
  if (card.cost > state.player.energy) {
    say(`Not enough ember — ${card.name} costs ${card.cost}, you have ${state.player.energy}.`);
    shake(stage, 0.4);
    return;
  }
  if (card.kind === 'spirit' && state.player.board.length >= BOARD_MAX) {
    say('Your shore is full (5 spirits). Trade some off first.');
    return;
  }
  selectedAttacker = null;
  const result = playCard(state, 'player', index);
  if (!result.ok) { say(result.why); return; }
  stats.played += 1;
  if (result.resonance >= 2) {
    stats.chains += 1;
    stats.bestChain = Math.max(stats.bestChain, result.resonance);
    sfx.chain(result.resonance);
    say(`⛓ Resonance ×${result.resonance}! ${ELEMENTS[card.el].glyph} ${card.name} arrives empowered.`);
  } else {
    sfx.play();
    say(`You play ${ELEMENTS[card.el].glyph} ${card.name}.`);
  }
  fxForEvents(result.events, 'player');
  renderAll();
  if (result.summoned) {
    const node = $(`#my-board [data-uid="${result.summoned.uid}"]`);
    if (node) { const c = centerOf(node, stage); burst(floaters, c.x, c.y, ELEMENTS[card.el].hue, 20); }
  }
  maybeEnd();
}

function onMySpiritClick(uid) {
  if (busy || state.active !== 'player' || state.winner) return;
  const m = state.player.board.find((x) => x.uid === uid);
  if (!m) return;
  if (!m.canAttack) {
    say(m.frozen ? `❄ ${m.name} is frozen.` : `${m.name} needs a turn to gather itself (Swift spirits attack at once).`);
    return;
  }
  selectedAttacker = selectedAttacker === uid ? null : uid;
  if (selectedAttacker != null) {
    const guards = state.foe.board.some((x) => x.kw.includes('guard'));
    say(guards ? `⚔ ${m.name} ready — a Guard blocks the hero. Pick the red-ringed spirit.`
               : `⚔ ${m.name} ready — click an enemy spirit, or the Keeper's portrait to strike face.`);
    sfx.turn();
  }
  renderAll();
}

function doAttack(who, attackerUid, target, targetNode) {
  const before = who === 'player' ? state.foe.hp : state.player.hp;
  const result = attack(state, who, attackerUid, target);
  if (!result.ok) { say(result.why); return result; }
  sfx.clash();
  if (targetNode) {
    const c = centerOf(targetNode, stage);
    burst(floaters, c.x, c.y, '#ffd98a', 18);
  }
  if (result.heroDamage) {
    const heroNode = who === 'player' ? $('#foe-hero') : $('#my-hero');
    const c = centerOf(heroNode, stage);
    floatNumber(floaters, c.x, c.y, `-${result.heroDamage}`);
    shake(stage, result.heroDamage >= 5 ? 1.4 : 0.8);
    if (who === 'player') stats.damage += result.heroDamage;
  }
  if (who === 'player' && state.foe.hp < before) stats.damage += 0; // heroDamage counted above
  return result;
}

function onFoeSpiritClick(uid, node) {
  if (busy || selectedAttacker == null || state.active !== 'player') return;
  const result = doAttack('player', selectedAttacker, { type: 'spirit', uid }, node);
  if (result.ok) {
    selectedAttacker = null;
    say(state.log[state.log.length - 1] || 'Clash!');
    renderAll();
    maybeEnd();
  }
}

$('#foe-hero').addEventListener('click', () => {
  if (busy || selectedAttacker == null || state.active !== 'player') return;
  const result = doAttack('player', selectedAttacker, { type: 'hero' }, $('#foe-hero'));
  if (result.ok) {
    selectedAttacker = null;
    say(`💥 Direct strike for ${result.heroDamage}! The lantern flickers.`);
    renderAll();
    maybeEnd();
  } else say('🛡 A Guard spirit blocks the path to the hero.');
});

// ---- turn flow -----------------------------------------------------------

async function keeperTurn() {
  busy = true;
  renderAll();
  await sleep(650);
  let guard = 0;
  while (!state.winner && guard++ < 24) {
    const action = nextKeeperAction(state, keeper);
    if (!action) break;
    if (action.type === 'play') {
      const card = byId[state.foe.hand[action.handIndex]];
      const result = playCard(state, 'foe', action.handIndex);
      if (result.ok) {
        say(`${keeper.portrait} Keeper plays ${ELEMENTS[card.el].glyph} ${card.name}${result.resonance >= 2 ? ` — resonance ×${result.resonance}!` : ''}`);
        sfx.play();
        fxForEvents(result.events, 'foe');
      }
    } else {
      const attacker = state.foe.board.find((m) => m.uid === action.attackerUid);
      const targetNode = action.target.type === 'hero'
        ? $('#my-hero')
        : $(`#my-board [data-uid="${action.target.uid}"]`);
      const result = doAttack('foe', action.attackerUid, action.target, targetNode);
      if (result.ok && attacker) {
        say(action.target.type === 'hero'
          ? `💥 ${attacker.name} strikes you for ${result.heroDamage}!`
          : `⚔ ${attacker.name} clashes with your shore.`);
      }
    }
    renderAll();
    await sleep(720);
  }
  busy = false;
  if (!maybeEnd()) {
    endTurn(state);
    sfx.draw();
    say(`⚔ Round ${state.turn} — ${state.player.energy} ember. ${computeIntent(state).icon} ${computeIntent(state).text}.`);
    renderAll();
  }
}

$('#end-turn').addEventListener('click', () => {
  if (busy || state.active !== 'player' || state.winner) return;
  selectedAttacker = null;
  endTurn(state);
  sfx.turn();
  say(`${keeper.portrait} The Keeper considers the river…`);
  renderAll();
  keeperTurn();
});

function maybeEnd() {
  if (!state.winner) return false;
  busy = false;
  renderAll();
  showEnd();
  return true;
}

function showEnd() {
  const won = state.winner === 'player';
  const draw = state.winner === 'draw';
  $('#end-emoji').textContent = won ? '🏮✨' : draw ? '🌊' : '🌑';
  $('#end-title').textContent = won ? 'VICTORY' : draw ? 'THE TIDE TAKES BOTH' : 'DEFEAT';
  $('#end-text').textContent = won
    ? `The ninth lantern flares back to life. ${keeper.name} bows, and the river carries your light home.`
    : draw
      ? 'Both lanterns gutter out together. The river keeps the difference.'
      : `${keeper.name} dims your lantern to a coal. Read the intent, chain your elements, and row again.`;
  $('#end-stats').replaceChildren(
    ...[
      [String(state.turn), 'ROUNDS'],
      [String(stats.played), 'CARDS PLAYED'],
      [`×${Math.max(1, stats.bestChain)}`, 'BEST RESONANCE'],
      [`${Math.max(0, state.player.hp)} ♥`, 'YOUR HEALTH'],
    ].map(([v, label]) => {
      const box = el('div', 'end-stat');
      box.append(el('b', null, v), el('span', null, label));
      return box;
    }),
  );
  $('#end-screen').hidden = false;
  if (won) {
    sfx.win();
    for (let i = 0; i < 42; i++) {
      const c = el('span', 'confetti', ['🏮', '✨', '🌸', '🎆'][i % 4]);
      c.style.left = `${(i * 173) % 1240}px`;
      c.style.animationDelay = `${(i % 14) * 0.14}s`;
      stage.append(c);
      setTimeout(() => c.remove(), 5600);
    }
  } else sfx.lose();
}

// ---- screens, keyboard, staging ------------------------------------------

function startDuel(key, seed = (Date.now() % 100000) + 7) {
  keeperKey = key;
  keeper = KEEPERS[key];
  state = newDuel(PLAYER_DECK, KEEPER_DECK, seed);
  state.foe.hp = keeper.hp;
  selectedAttacker = null;
  selectedCard = null;
  busy = false;
  stats = { played: 0, chains: 0, bestChain: 0, damage: 0 };
  $('#title-screen').style.display = 'none';
  $('#end-screen').hidden = true;
  say(`🏮 ${keeper.name} lights the far shore. You have 1 ember — chain one element for Resonance!`);
  renderAll();
}

function buildTitle() {
  const row = $('#keeper-row');
  row.replaceChildren(...Object.entries(KEEPERS).map(([key, k]) => {
    const btn = el('button', 'keeper-card');
    btn.append(
      el('div', 'keeper-face', k.portrait),
      el('div', 'keeper-name', k.name),
      el('div', 'keeper-hp', `♥ ${k.hp} health`),
      el('p', 'keeper-blurb', k.blurb),
      el('span', 'keeper-go', '⚔ Duel'),
    );
    btn.addEventListener('click', () => { sfx.play(); startDuel(key); });
    return btn;
  }));
}
buildTitle();

$('#btn-help').addEventListener('click', () => { $('#help-screen').hidden = false; });
$('#help-close').addEventListener('click', () => { $('#help-screen').hidden = true; });
$('#btn-sound').addEventListener('click', (e) => {
  setMuted(!isMuted());
  e.currentTarget.textContent = isMuted() ? '♪ Off' : '♪ On';
});
$('#btn-concede').addEventListener('click', () => {
  if (!state || state.winner || busy) return;
  state.player.hp = 0;
  state.winner = 'foe';
  state.phase = 'over';
  say('⚑ You lower your lantern and concede the crossing.');
  renderAll();
  showEnd();
});
$('#btn-rematch').addEventListener('click', () => startDuel(keeperKey));
$('#btn-title').addEventListener('click', () => {
  $('#end-screen').hidden = true;
  $('#title-screen').style.display = 'grid';
});

addEventListener('keydown', (e) => {
  if (e.key === 'h' || e.key === 'H') { $('#help-screen').hidden = !$('#help-screen').hidden; return; }
  if (e.key === 'm' || e.key === 'M') { $('#btn-sound').click(); return; }
  if (!state || busy || state.winner) return;
  if (e.key >= '1' && e.key <= '8') {
    const i = Number(e.key) - 1;
    if (state.player.hand[i]) { selectedCard = i; renderAll(); }
  } else if (e.key === 'Enter' && selectedCard != null) {
    const i = selectedCard; selectedCard = null; onCardClick(i);
  } else if (e.key === ' ') {
    e.preventDefault();
    $('#end-turn').click();
  } else if (e.key === 'Escape') {
    selectedAttacker = null; selectedCard = null; renderAll();
  }
});

// Deterministic staging for screenshots: real game states, reached through the
// engine itself (never mocked DOM), so a photograph shows exactly what a
// player would see mid-duel. ?shot=table|title|win|lose
function stageShot(kind) {
  document.body.classList.add('shot'); // settle animations for the photograph
  if (kind === 'title') return;
  startDuel('keeper', 20261218);
  // Build a rich mid-game: both shores populated, damage taken, chain live.
  const give = (who, ids) => { state[who].hand = [...ids]; state[who].energy = 10; state[who].energyMax = 10; };
  give('foe', ['pebble-golem', 'river-heron', 'bell-keeper']);
  playCard(state, 'foe', 0); playCard(state, 'foe', 0); playCard(state, 'foe', 0);
  give('player', ['thorn-badger', 'lantern-fox', 'ash-dancer', 'elder-willow']);
  state.player.energy = 10;
  playCard(state, 'player', 0); // thorn badger (bloom)
  playCard(state, 'player', 0); // fox (ember x1)
  playCard(state, 'player', 0); // ash dancer (ember x2 -> +1/+1, chain live)
  state.turn = 6;
  state.foe.hp = 21; state.player.hp = 24; state.player.armor = 2;
  state.player.hand = ['cinder-imp', 'festival-volley', 'second-spring', 'deep-leviathan', 'mist-kappa'];
  state.player.energy = 6; state.player.energyMax = 7;
  state.foe.hand = ['deep-leviathan', 'frost-lantern', 'undertow', 'quake-bell'];
  state.foe.energy = 7; state.foe.energyMax = 7;
  for (const m of state.player.board) m.canAttack = true;
  state.foe.board[1].hp = 2;
  say('⛓ Resonance ×2! Ash Dancer arrived +1/+1 — chain another ▲ Ember card, or strike.');
  renderAll();
  if (kind === 'win' || kind === 'lose') {
    stats = { played: 17, chains: 5, bestChain: 3, damage: 24 };
    if (kind === 'win') { state.foe.hp = 0; state.winner = 'player'; }
    else { state.player.hp = 0; state.winner = 'foe'; }
    state.phase = 'over';
    renderAll();
    showEnd();
  }
}
const shot = new URLSearchParams(location.search).get('shot');
if (shot) stageShot(shot);
window.__lanternTide = { get state() { return state; }, startDuel };
