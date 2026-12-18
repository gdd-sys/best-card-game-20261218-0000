// cards.js — the Lantern Tide card catalog: four seasonal elements, every card's
// cost, body and text, and the two duel decks built from them. Pure data + deck
// construction; the rules that resolve these cards live in engine.js.

export const ELEMENTS = {
  ember: { name: 'Ember', glyph: '▲', hue: '#ff7a3c', deep: '#7a2b12', motto: 'Burns bright, burns first' },
  tide:  { name: 'Tide',  glyph: '●', hue: '#3fb6d9', deep: '#11485e', motto: 'What sinks, returns' },
  bloom: { name: 'Bloom', glyph: '✿', hue: '#7ed957', deep: '#2c5a1e', motto: 'Grows through every crack' },
  stone: { name: 'Stone', glyph: '◆', hue: '#b78cff', deep: '#43266e', motto: 'The river breaks around it' },
};

// kind: 'spirit' (a creature that stays on the board) or 'rite' (a one-shot spell).
// keywords: swift = may attack the turn it arrives; guard = enemies must attack it
// first; ward = ignores the first damage it takes; thorns = attackers take 1 back.
// onPlay names an effect engine.js resolves: burn2, draw1, heal3, armor2, freeze,
// buff2, splash1, drain2, rally, revive.
export const CATALOG = [
  // ---- Ember: speed and direct fire ----
  { id: 'cinder-imp',   name: 'Cinder Imp',      el: 'ember', kind: 'spirit', cost: 1, atk: 2, hp: 1, kw: ['swift'], art: '👺', text: 'Swift. First spark of the festival.' },
  { id: 'lantern-fox',  name: 'Lantern Fox',     el: 'ember', kind: 'spirit', cost: 2, atk: 3, hp: 2, kw: [], art: '🦊', text: 'It carries a flame it never drops.' },
  { id: 'ash-dancer',   name: 'Ash Dancer',      el: 'ember', kind: 'spirit', cost: 3, atk: 4, hp: 3, kw: ['swift'], art: '💃', text: 'Swift. The ash keeps her rhythm.' },
  { id: 'pyre-warden',  name: 'Pyre Warden',     el: 'ember', kind: 'spirit', cost: 5, atk: 6, hp: 5, kw: [], onPlay: 'burn2', art: '🔥', text: 'Arrival: deal 2 to the enemy hero.' },
  { id: 'spark-rite',   name: 'Spark Rite',      el: 'ember', kind: 'rite',   cost: 1, onPlay: 'burn2', art: '✨', text: 'Deal 2 damage to the enemy hero.' },
  { id: 'festival-volley', name: 'Festival Volley', el: 'ember', kind: 'rite', cost: 4, onPlay: 'splash1', art: '🎆', text: 'Deal 1 to every enemy spirit, 2 to their hero.' },

  // ---- Tide: draw, freeze, return ----
  { id: 'mist-kappa',   name: 'Mist Kappa',      el: 'tide', kind: 'spirit', cost: 2, atk: 2, hp: 3, kw: [], onPlay: 'draw1', art: '🐢', text: 'Arrival: draw a card.' },
  { id: 'river-heron',  name: 'River Heron',     el: 'tide', kind: 'spirit', cost: 3, atk: 3, hp: 4, kw: [], art: '🦢', text: 'Still as held breath, then the strike.' },
  { id: 'deep-leviathan', name: 'Deep Leviathan', el: 'tide', kind: 'spirit', cost: 7, atk: 8, hp: 8, kw: ['guard'], art: '🐋', text: 'Guard. The ninth lantern went dark for it.' },
  { id: 'frost-lantern', name: 'Frost Lantern',  el: 'tide', kind: 'rite',   cost: 2, onPlay: 'freeze', art: '🧊', text: 'Freeze the strongest enemy spirit: it skips its next attack.' },
  { id: 'undertow',     name: 'Undertow',        el: 'tide', kind: 'rite',   cost: 3, onPlay: 'draw2', art: '🌊', text: 'Draw 2 cards. The river provides.' },

  // ---- Bloom: healing and growth ----
  { id: 'sprout-sprite', name: 'Sprout Sprite',  el: 'bloom', kind: 'spirit', cost: 1, atk: 1, hp: 2, kw: [], onPlay: 'heal3', art: '🌱', text: 'Arrival: restore 3 health to your hero.' },
  { id: 'thorn-badger', name: 'Thorn Badger',    el: 'bloom', kind: 'spirit', cost: 3, atk: 3, hp: 4, kw: ['thorns'], art: '🦡', text: 'Thorns: attackers take 1 damage back.' },
  { id: 'elder-willow', name: 'Elder Willow',    el: 'bloom', kind: 'spirit', cost: 6, atk: 5, hp: 9, kw: ['guard'], onPlay: 'heal3', art: '🌳', text: 'Guard. Arrival: restore 3 health.' },
  { id: 'second-spring', name: 'Second Spring',  el: 'bloom', kind: 'rite',   cost: 2, onPlay: 'buff2', art: '🌸', text: 'Give your strongest spirit +2/+2.' },
  { id: 'rally-blossoms', name: 'Rally of Blossoms', el: 'bloom', kind: 'rite', cost: 4, onPlay: 'rally', art: '🌺', text: 'Every friendly spirit gets +1/+1.' },

  // ---- Stone: armor and walls ----
  { id: 'pebble-golem', name: 'Pebble Golem',    el: 'stone', kind: 'spirit', cost: 2, atk: 1, hp: 5, kw: ['guard'], art: '🪨', text: 'Guard. Small, and entirely in the way.' },
  { id: 'bell-keeper',  name: 'Bell Keeper',     el: 'stone', kind: 'spirit', cost: 4, atk: 3, hp: 6, kw: ['ward'], onPlay: 'armor2', art: '🔔', text: 'Ward. Arrival: gain 2 armor.' },
  { id: 'mountain-oni', name: 'Mountain Oni',    el: 'stone', kind: 'spirit', cost: 6, atk: 7, hp: 7, kw: [], art: '👹', text: 'It tolls once. Then it arrives.' },
  { id: 'stone-skin',   name: 'Stone Skin',      el: 'stone', kind: 'rite',   cost: 1, onPlay: 'armor2', art: '🛡️', text: 'Gain 2 armor. Armor absorbs damage first.' },
  { id: 'quake-bell',   name: 'Quake Bell',      el: 'stone', kind: 'rite',   cost: 5, onPlay: 'quake', art: '⛰️', text: 'Deal 3 to every enemy spirit.' },
];

export const byId = Object.fromEntries(CATALOG.map((c) => [c.id, c]));

// The two 24-card duel decks. Yours leans Ember/Bloom (tempo + sustain, easy
// resonance chains); the Keeper's leans Tide/Stone (draw, freeze, walls) so
// its intent telegraphs a genuinely different plan to counter each turn.
export const PLAYER_DECK = [
  'cinder-imp', 'cinder-imp', 'sprout-sprite', 'sprout-sprite',
  'lantern-fox', 'lantern-fox', 'mist-kappa', 'pebble-golem',
  'spark-rite', 'stone-skin', 'ash-dancer', 'ash-dancer',
  'thorn-badger', 'river-heron', 'second-spring', 'frost-lantern',
  'bell-keeper', 'undertow', 'festival-volley', 'rally-blossoms',
  'pyre-warden', 'mountain-oni', 'elder-willow', 'deep-leviathan',
];

export const KEEPER_DECK = [
  'pebble-golem', 'pebble-golem', 'mist-kappa', 'mist-kappa',
  'lantern-fox', 'sprout-sprite', 'stone-skin', 'stone-skin',
  'river-heron', 'river-heron', 'frost-lantern', 'frost-lantern',
  'thorn-badger', 'bell-keeper', 'bell-keeper', 'undertow',
  'ash-dancer', 'second-spring', 'quake-bell', 'rally-blossoms',
  'pyre-warden', 'mountain-oni', 'elder-willow', 'deep-leviathan',
];

export const KEYWORD_TEXT = {
  swift: 'Swift — may attack the turn it arrives.',
  guard: 'Guard — enemies must attack this spirit first.',
  ward: 'Ward — ignores the first damage it takes.',
  thorns: 'Thorns — attackers take 1 damage back.',
};
