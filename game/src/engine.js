// engine.js — the rules of Lantern Tide as pure state transitions. No DOM here:
// main.js renders what this produces, ai.js decides through the same legal-move
// surface the player uses, and the headless tests drive full duels through it.

import { byId } from './cards.js';

export const BOARD_MAX = 5;
export const HAND_MAX = 8;
export const START_HP = 30;

let uidCounter = 1;
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function shuffled(ids, rng) {
  const a = [...ids];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function newSide(deckIds, rng) {
  return {
    hp: START_HP, armor: 0, energy: 0, energyMax: 0, fatigue: 0,
    deck: shuffled(deckIds, rng), hand: [], board: [], graveyard: [],
    resonanceEl: null, resonance: 0,
  };
}

export function newDuel(playerDeck, foeDeck, seed = 1) {
  const rng = makeRng(seed);
  const state = {
    rng, turn: 0, active: 'player', phase: 'play', winner: null,
    player: newSide(playerDeck, rng), foe: newSide(foeDeck, rng),
    log: [], lastEvent: null,
  };
  drawCards(state, 'player', 4);
  drawCards(state, 'foe', 4);
  beginTurn(state, 'player');
  return state;
}

export const other = (who) => (who === 'player' ? 'foe' : 'player');

export function drawCards(state, who, n) {
  const side = state[who];
  const drawn = [];
  for (let i = 0; i < n; i++) {
    if (side.deck.length === 0) {
      side.fatigue += 1;
      hurtHero(state, who, side.fatigue, 'fatigue');
      state.log.push(`${who} is out of cards — fatigue ${side.fatigue}!`);
      continue;
    }
    const id = side.deck.pop();
    if (side.hand.length < HAND_MAX) { side.hand.push(id); drawn.push(id); }
    else state.log.push(`${who}'s hand is full — a card burns away.`);
  }
  return drawn;
}

export function beginTurn(state, who) {
  state.active = who;
  state.turn += who === 'player' ? 1 : 0;
  const side = state[who];
  side.energyMax = Math.min(10, side.energyMax + 1);
  side.energy = side.energyMax;
  side.resonanceEl = null;
  side.resonance = 0;
  for (const m of side.board) {
    m.canAttack = !m.frozen;
    m.frozen = false;
    m.justPlayed = false;
  }
  if (state.turn > 1 || who === 'foe') drawCards(state, who, 1);
  checkWinner(state);
}

export function hurtHero(state, who, amount, source = 'attack') {
  const side = state[who];
  const absorbed = Math.min(side.armor, amount);
  side.armor -= absorbed;
  side.hp -= amount - absorbed;
  state.lastEvent = { type: 'heroHurt', who, amount, absorbed, source };
  checkWinner(state);
  return amount - absorbed;
}

export function healHero(state, who, amount) {
  const side = state[who];
  const before = side.hp;
  side.hp = Math.min(START_HP, side.hp + amount);
  return side.hp - before;
}

export function checkWinner(state) {
  if (state.winner) return state.winner;
  if (state.foe.hp <= 0 && state.player.hp <= 0) state.winner = 'draw';
  else if (state.foe.hp <= 0) state.winner = 'player';
  else if (state.player.hp <= 0) state.winner = 'foe';
  if (state.winner) state.phase = 'over';
  return state.winner;
}

export function legalPlays(state, who) {
  const side = state[who];
  return side.hand
    .map((id, index) => ({ id, index, card: byId[id] }))
    .filter(({ card }) => card.cost <= side.energy)
    .filter(({ card }) => card.kind !== 'spirit' || side.board.length < BOARD_MAX);
}

export function legalTargets(state, who, attackerUid) {
  const foe = state[other(who)];
  const guards = foe.board.filter((m) => m.kw.includes('guard'));
  const spirits = (guards.length ? guards : foe.board).map((m) => ({ type: 'spirit', uid: m.uid }));
  return guards.length ? spirits : [...spirits, { type: 'hero' }];
}

// ---- playing cards -------------------------------------------------------

function summon(state, who, card, resonanceBonus) {
  const m = {
    uid: uidCounter++, id: card.id, name: card.name, el: card.el, art: card.art,
    atk: card.atk + resonanceBonus, hp: card.hp + resonanceBonus,
    maxHp: card.hp + resonanceBonus, kw: [...(card.kw || [])],
    canAttack: (card.kw || []).includes('swift'), frozen: false,
    justPlayed: true, wardUsed: false,
  };
  state[who].board.push(m);
  return m;
}

function strongest(board) {
  return board.length ? [...board].sort((a, b) => b.atk + b.hp - (a.atk + a.hp))[0] : null;
}

export function damageSpirit(state, owner, uid, amount) {
  const side = state[owner];
  const m = side.board.find((x) => x.uid === uid);
  if (!m || amount <= 0) return null;
  if (m.kw.includes('ward') && !m.wardUsed) {
    m.wardUsed = true;
    state.log.push(`${m.name}'s ward swallows the blow.`);
    return { uid, amount: 0, warded: true, died: false };
  }
  m.hp -= amount;
  const died = m.hp <= 0;
  if (died) {
    side.board = side.board.filter((x) => x.uid !== uid);
    side.graveyard.push(m.id);
    state.log.push(`${m.name} is snuffed out.`);
  }
  return { uid, amount, died };
}

function resolveEffect(state, who, effect) {
  const me = state[who];
  const foeWho = other(who);
  const foe = state[foeWho];
  const events = [];
  switch (effect) {
    case 'burn2': hurtHero(state, foeWho, 2, 'rite'); events.push({ fx: 'burn', who: foeWho, n: 2 }); break;
    case 'draw1': drawCards(state, who, 1); events.push({ fx: 'draw', who, n: 1 }); break;
    case 'draw2': drawCards(state, who, 2); events.push({ fx: 'draw', who, n: 2 }); break;
    case 'heal3': events.push({ fx: 'heal', who, n: healHero(state, who, 3) }); break;
    case 'armor2': me.armor += 2; events.push({ fx: 'armor', who, n: 2 }); break;
    case 'freeze': {
      const t = strongest(foe.board);
      if (t) { t.frozen = true; t.canAttack = false; events.push({ fx: 'freeze', uid: t.uid }); }
      break;
    }
    case 'buff2': {
      const t = strongest(me.board);
      if (t) { t.atk += 2; t.hp += 2; t.maxHp += 2; events.push({ fx: 'buff', uid: t.uid }); }
      break;
    }
    case 'rally':
      for (const m of me.board) { m.atk += 1; m.hp += 1; m.maxHp += 1; }
      events.push({ fx: 'rally', who });
      break;
    case 'splash1':
      for (const m of [...foe.board]) damageSpirit(state, foeWho, m.uid, 1);
      hurtHero(state, foeWho, 2, 'rite');
      events.push({ fx: 'splash', who: foeWho });
      break;
    case 'quake':
      for (const m of [...foe.board]) damageSpirit(state, foeWho, m.uid, 3);
      events.push({ fx: 'quake', who: foeWho });
      break;
    default: break;
  }
  checkWinner(state);
  return events;
}

// Resonance: consecutive cards of one element in a turn chain up. The second
// and later spirits in a chain arrive +1/+1 per link — the game's core combo.
export function playCard(state, who, handIndex) {
  const side = state[who];
  const id = side.hand[handIndex];
  if (!id) return { ok: false, why: 'no such card' };
  const card = byId[id];
  if (card.cost > side.energy) return { ok: false, why: 'not enough ember' };
  if (card.kind === 'spirit' && side.board.length >= BOARD_MAX) return { ok: false, why: 'board is full' };
  side.hand.splice(handIndex, 1);
  side.energy -= card.cost;
  if (side.resonanceEl === card.el) side.resonance += 1;
  else { side.resonanceEl = card.el; side.resonance = 1; }
  const bonus = side.resonance >= 2 ? side.resonance - 1 : 0;
  let summoned = null;
  if (card.kind === 'spirit') summoned = summon(state, who, card, bonus);
  const events = card.onPlay ? resolveEffect(state, who, card.onPlay) : [];
  state.log.push(`${who} plays ${card.name}${bonus ? ` (resonance +${bonus}/+${bonus})` : ''}.`);
  checkWinner(state);
  return { ok: true, card, summoned, events, resonance: side.resonance };
}

export function attack(state, who, attackerUid, target) {
  const me = state[who];
  const foeWho = other(who);
  const foe = state[foeWho];
  const attacker = me.board.find((m) => m.uid === attackerUid);
  if (!attacker || !attacker.canAttack) return { ok: false, why: 'cannot attack' };
  const legal = legalTargets(state, who, attackerUid);
  const okTarget = legal.some((t) => t.type === target.type && t.uid === target.uid);
  if (!okTarget) return { ok: false, why: 'a Guard spirit blocks that path' };
  attacker.canAttack = false;
  if (target.type === 'hero') {
    hurtHero(state, foeWho, attacker.atk, 'attack');
    state.log.push(`${attacker.name} strikes the ${foeWho} hero for ${attacker.atk}.`);
    return { ok: true, heroDamage: attacker.atk };
  }
  const victim = foe.board.find((m) => m.uid === target.uid);
  const dealt = damageSpirit(state, foeWho, victim.uid, attacker.atk);
  let taken = damageSpirit(state, who, attacker.uid, victim.atk);
  if (victim.kw.includes('thorns') && me.board.some((m) => m.uid === attacker.uid)) {
    const thorn = damageSpirit(state, who, attacker.uid, 1);
    if (thorn) taken = { uid: attacker.uid, amount: (taken?.amount || 0) + thorn.amount, died: thorn.died };
  }
  state.log.push(`${attacker.name} clashes with ${victim.name}.`);
  checkWinner(state);
  return { ok: true, dealt, taken };
}

export function endTurn(state) {
  const next = other(state.active);
  beginTurn(state, next);
  return next;
}
