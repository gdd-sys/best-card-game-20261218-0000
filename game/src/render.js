// render.js — everything the player sees of the duel state: card faces with
// big readable costs and bodies, element colour + shape coding (never text
// alone), board spirits, hero strips, energy orbs and the resonance meter.

import { ELEMENTS, KEYWORD_TEXT } from './cards.js';

export const $ = (sel) => document.querySelector(sel);

export function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
}

export function cardFace(card, { playable = false, selected = false, chainBonus = 0 } = {}) {
  const e = ELEMENTS[card.el];
  const node = el('article', `card el-${card.el}${playable ? ' playable' : ''}${selected ? ' selected' : ''}`);
  node.style.setProperty('--hue', e.hue);
  node.style.setProperty('--deep', e.deep);
  node.dataset.cardId = card.id;
  node.title = `${card.name} — ${e.name} ${card.kind}. ${card.text}`;

  const top = el('div', 'card-top');
  top.append(el('span', 'cost', String(card.cost)));
  top.append(el('span', 'card-name', card.name));
  top.append(el('span', 'el-glyph', e.glyph));
  node.append(top);

  const art = el('div', 'card-art');
  art.append(el('span', 'art-emoji', card.art));
  art.append(el('span', 'art-ring'));
  node.append(art);

  node.append(el('div', 'card-kind', `${e.glyph} ${e.name} · ${card.kind === 'spirit' ? 'Spirit' : 'Rite'}`));
  node.append(el('p', 'card-text', card.text));
  if (chainBonus > 0) node.append(el('div', 'chain-hint', `⛓ resonance +${chainBonus}/+${chainBonus}`));

  if (card.kind === 'spirit') {
    const stats = el('div', 'card-stats');
    stats.append(el('span', 'stat atk', `⚔ ${card.atk}`));
    for (const kw of card.kw || []) stats.append(el('span', 'kw', kw));
    stats.append(el('span', 'stat hp', `♥ ${card.hp}`));
    node.append(stats);
  } else {
    node.append(el('div', 'card-stats rite-stats', '✦ one-shot rite ✦'));
  }
  return node;
}

export function spiritToken(m, { ready = false, targeted = false, foe = false } = {}) {
  const e = ELEMENTS[m.el];
  const node = el('article', `spirit el-${m.el}${ready ? ' ready' : ''}${targeted ? ' targeted' : ''}${m.frozen ? ' frozen' : ''}${foe ? ' foe-spirit' : ''}`);
  node.style.setProperty('--hue', e.hue);
  node.style.setProperty('--deep', e.deep);
  node.dataset.uid = String(m.uid);
  const kwText = m.kw.map((k) => KEYWORD_TEXT[k]).join(' ');
  node.title = `${m.name} — ${e.name}. ${kwText}${m.frozen ? ' Frozen: skips its next attack.' : ''}`;

  node.append(el('div', 'spirit-art', m.art));
  node.append(el('div', 'spirit-name', m.name));
  const badges = el('div', 'spirit-badges');
  if (m.kw.includes('guard')) badges.append(el('span', 'badge guard', '🛡 GUARD'));
  if (m.kw.includes('ward') && !m.wardUsed) badges.append(el('span', 'badge ward', '◍ WARD'));
  if (m.kw.includes('thorns')) badges.append(el('span', 'badge thorns', '🌵'));
  if (m.kw.includes('swift')) badges.append(el('span', 'badge swift', '⚡'));
  if (m.frozen) badges.append(el('span', 'badge frozen-b', '❄ FROZEN'));
  node.append(badges);
  const stats = el('div', 'spirit-stats');
  stats.append(el('span', 'stat atk', `⚔ ${m.atk}`));
  const hp = el('span', `stat hp${m.hp < m.maxHp ? ' wounded' : ''}`, `♥ ${m.hp}`);
  stats.append(hp);
  node.append(stats);
  if (ready) node.append(el('div', 'ready-tag', 'READY'));
  return node;
}

export function cardBack(small = false) {
  const node = el('div', `card-back${small ? ' small' : ''}`);
  node.append(el('span', 'back-lantern', '🏮'));
  node.append(el('span', 'back-wave', '〰'));
  return node;
}

export function emptySlot(label) {
  return el('div', 'empty-slot', label);
}

export function renderHeroes(state, keeper) {
  $('#foe-name').textContent = keeper.name;
  $('#foe-portrait').textContent = keeper.portrait;
  $('#foe-hp').textContent = String(Math.max(0, state.foe.hp));
  $('#my-hp').textContent = String(Math.max(0, state.player.hp));
  $('#foe-hp-fill').style.width = `${Math.max(0, state.foe.hp / keeper.hp) * 100}%`;
  $('#my-hp-fill').style.width = `${Math.max(0, state.player.hp / 30) * 100}%`;
  $('#foe-armor').textContent = state.foe.armor ? `🛡 ${state.foe.armor}` : '';
  $('#my-armor').textContent = state.player.armor ? `🛡 ${state.player.armor}` : '';
  $('#foe-deck-n').textContent = String(state.foe.deck.length);
  $('#my-deck-n').textContent = String(state.player.deck.length);
  const energy = $('#energy');
  energy.replaceChildren();
  for (let i = 0; i < state.player.energyMax; i++) {
    energy.append(el('i', `orb${i < state.player.energy ? ' lit' : ''}`));
  }
  energy.append(el('span', 'energy-num', `${state.player.energy}/${state.player.energyMax} ember`));
}

export function renderResonance(state) {
  const side = state.player;
  const pips = $('#resonance-pips');
  pips.replaceChildren();
  const e = side.resonanceEl ? ELEMENTS[side.resonanceEl] : null;
  for (let i = 0; i < Math.max(3, side.resonance); i++) {
    const pip = el('i', `pip${i < side.resonance ? ' on' : ''}`, e && i < side.resonance ? e.glyph : '·');
    if (e && i < side.resonance) pip.style.color = e.hue;
    pips.append(pip);
  }
  $('#resonance-text').textContent = side.resonance >= 2
    ? `Resonance ×${side.resonance} — next ${e.name} spirit +${side.resonance}/+${side.resonance}`
    : side.resonance === 1
      ? `Resonance ×1 — chain another ${e.name} card!`
      : 'Resonance ×0 — chain one element';
}

export function centerOf(node, stage) {
  const r = node.getBoundingClientRect();
  const s = stage.getBoundingClientRect();
  return { x: r.left - s.left + r.width / 2, y: r.top - s.top + r.height / 2 };
}
