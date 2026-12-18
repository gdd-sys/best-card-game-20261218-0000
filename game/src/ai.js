// ai.js — the Keeper of the Ninth Lantern: a readable opponent. It announces an
// intent every turn (so the player can counter it), then plays through the same
// legal-move surface as the player: value trades, guard-aware attacks, lethal
// checks, and resonance chains when its hand allows them.

import { byId } from './cards.js';
import { legalPlays, legalTargets, other } from './engine.js';

export const KEEPERS = {
  novice: { name: 'Pip, Lantern Apprentice', portrait: '🕯️', hp: 26, blurb: 'Still learning which end of the lantern burns. A gentle first duel.', mistake: 0.35 },
  keeper: { name: 'Keeper of the Ninth Lantern', portrait: '🏮', hp: 30, blurb: 'Nine lanterns lit, one deliberately dark. The intended duel.', mistake: 0.12 },
  elder:  { name: 'The Drowned Elder', portrait: '🌑', hp: 34, blurb: 'It remembers every tide. It rarely wastes a card.', mistake: 0.0 },
};

function spiritValue(m) {
  let v = m.atk * 1.15 + m.hp;
  if (m.kw.includes('guard')) v += 1.6;
  if (m.kw.includes('swift')) v += 0.8;
  if (m.kw.includes('thorns')) v += 0.7;
  if (m.kw.includes('ward') && !m.wardUsed) v += 1.2;
  return v;
}

export function boardPower(side) {
  return side.board.reduce((sum, m) => sum + spiritValue(m), 0);
}

// The intent is computed from the real position, so it never lies: it is the
// Keeper's current plan in one short line the player can play around.
export function computeIntent(state) {
  const foe = state.foe;
  const me = state.player;
  const ready = foe.board.filter((m) => m.canAttack);
  const faceDamage = ready.reduce((s, m) => s + m.atk, 0);
  if (faceDamage >= me.hp + me.armor && ready.length) return { icon: '☠️', text: 'LETHAL — it will strike your hero down' };
  const playable = legalPlays(state, 'foe');
  const big = playable.filter((p) => p.card.kind === 'spirit' && p.card.cost >= 5);
  if (big.length) return { icon: '🐋', text: `Summoning something vast (${big[0].card.cost}◆)` };
  const guards = me.board.filter((m) => m.kw.includes('guard'));
  if (guards.length && ready.length) return { icon: '🛡️', text: 'Must break your Guard first' };
  if (ready.length >= 2) return { icon: '⚔️', text: `Pressing the attack (${faceDamage} face damage ready)` };
  if (playable.length >= 2) return { icon: '🃏', text: 'Weaving a resonance chain' };
  if (foe.hp <= 10) return { icon: '🌿', text: 'Wounded — it will heal or wall up' };
  return { icon: '🏮', text: 'Watching the river, holding cards' };
}

export function chooseCardToPlay(state, keeper) {
  const plays = legalPlays(state, 'foe');
  if (!plays.length) return null;
  const foe = state.foe;
  const scored = plays.map((p) => {
    const c = p.card;
    let score = c.cost * 1.4;
    if (c.kind === 'spirit') score += c.atk + c.hp * 0.8;
    if (c.el === foe.resonanceEl) score += 2.2; // keep the chain alive
    if (c.onPlay === 'heal3' && foe.hp > 24) score -= 3;
    if (c.onPlay === 'freeze' && !state.player.board.length) score -= 4;
    if (c.onPlay === 'buff2' && !foe.board.length) score -= 4;
    if (c.onPlay === 'rally' && foe.board.length < 2) score -= 2.5;
    if (c.onPlay === 'quake' && state.player.board.length < 2) score -= 2;
    if (c.onPlay === 'splash1' && state.player.board.length < 2) score -= 1.5;
    return { ...p, score };
  }).sort((a, b) => b.score - a.score);
  if (state.rng() < keeper.mistake && scored.length > 1) return scored[scored.length - 1];
  return scored[0];
}

export function chooseAttack(state, keeper) {
  const foe = state.foe;
  const me = state.player;
  const attackers = foe.board.filter((m) => m.canAttack && m.atk > 0);
  if (!attackers.length) return null;
  const attacker = attackers.sort((a, b) => b.atk - a.atk)[0];
  const targets = legalTargets(state, 'foe', attacker.uid);
  const face = targets.find((t) => t.type === 'hero');
  const totalFace = attackers.reduce((s, m) => s + m.atk, 0);
  if (face && totalFace >= me.hp + me.armor) return { attackerUid: attacker.uid, target: face };
  // Prefer a trade that kills and survives, then a trade that kills, then face.
  let best = null;
  for (const t of targets.filter((x) => x.type === 'spirit')) {
    const victim = me.board.find((m) => m.uid === t.uid);
    const kills = attacker.atk >= victim.hp;
    const survives = victim.atk < attacker.hp;
    let score = spiritValue(victim) * (kills ? 1 : 0.35);
    if (kills && survives) score += 3;
    if (victim.kw.includes('guard')) score += 1;
    if (!best || score > best.score) best = { attackerUid: attacker.uid, target: t, score };
  }
  if (face && (!best || best.score < attacker.atk * 0.9)) {
    if (state.rng() < keeper.mistake && best) return best;
    return { attackerUid: attacker.uid, target: face };
  }
  return best;
}

export { other, byId };

// One full Keeper turn as a list of primitive actions. main.js plays them back
// with animation delays; the headless tests apply them instantly. The plan is
// recomputed after every action, so the Keeper reacts to its own draws and to
// spirits dying mid-turn instead of following a stale script.
export function nextKeeperAction(state, keeper) {
  if (state.winner) return null;
  const play = chooseCardToPlay(state, keeper);
  const attackChoice = chooseAttack(state, keeper);
  // Spend energy first (bodies on the board change attack math), unless a
  // lethal attack is already available — then take it immediately.
  const me = state.player;
  const readyDamage = state.foe.board.filter((m) => m.canAttack).reduce((s, m) => s + m.atk, 0);
  const guardsUp = me.board.some((m) => m.kw.includes('guard'));
  if (attackChoice && !guardsUp && readyDamage >= me.hp + me.armor) {
    return { type: 'attack', ...attackChoice };
  }
  if (play) return { type: 'play', handIndex: play.index };
  if (attackChoice) return { type: 'attack', ...attackChoice };
  return null;
}

export function keeperThreatSummary(state) {
  const ready = state.foe.board.filter((m) => m.canAttack);
  return {
    readyAttackers: ready.length,
    faceDamage: ready.reduce((s, m) => s + m.atk, 0),
    boardPower: Math.round(boardPower(state.foe)),
    playerBoardPower: Math.round(boardPower(state.player)),
  };
}
