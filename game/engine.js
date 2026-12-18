// Emberwake's deterministic, renderer-independent card combat.
const card = (id, name, suit, cost, description, effects, rarity = 'common') =>
  Object.freeze({ id, name, suit, cost, description, rarity, art: id, ...effects });

export const CARDS = Object.freeze({
  cinder: card('cinder', 'Cinder Cut', 'ember', 1, 'Deal 7 damage.', { damage: 7 }),
  guard: card('guard', 'Tidal Guard', 'tide', 1, 'Gain 8 block.', { block: 8 }),
  lance: card('lance', 'Star Lance', 'astral', 1, 'Deal 6 damage. Draw 1 card.', { damage: 6, draw: 1 }),
  kindle: card('kindle', 'Kindle', 'ember', 1, 'Deal 4 damage. Apply 3 burn.', { damage: 4, burn: 3 }),
  undertow: card('undertow', 'Undertow', 'tide', 1, 'Deal 4 damage. Weaken for 2 turns.', { damage: 4, weak: 2 }),
  bloom: card('bloom', 'Saltbloom', 'grove', 1, 'Gain 5 block. Restore 2 life.', { block: 5, heal: 2 }),
  glimpse: card('glimpse', 'Stargaze', 'astral', 0, 'Draw 2 cards. Exhaust.', { draw: 2, exhaust: true }),
  drift: card('drift', 'Sea Glass', 'tide', 0, 'Gain 3 block. Draw 1 card. Exhaust.', { block: 3, draw: 1, exhaust: true }),
  flare: card('flare', 'Solar Flare', 'ember', 2, 'Deal 16 damage. Apply 3 burn.', { damage: 16, burn: 3 }, 'rare'),
  breakwater: card('breakwater', 'Breakwater', 'tide', 2, 'Gain 18 block. Draw 1 card.', { block: 18, draw: 1 }, 'rare'),
  renewal: card('renewal', 'Wild Renewal', 'grove', 2, 'Restore 10 life. Gain 5 block. Exhaust.', { heal: 10, block: 5, exhaust: true }, 'rare'),
  prism: card('prism', 'Prism Heart', 'astral', 1, 'Deal 7 damage. Gain 5 block.', { damage: 7, block: 5 }, 'rare'),
  lantern: card('lantern', 'Ghost Lantern', 'ember', 0, 'Apply 4 burn. Exhaust.', { burn: 4, exhaust: true }, 'uncommon'),
  echo: card('echo', 'Aurora Echo', 'astral', 0, 'Gain 1 energy. Draw 1 card. Exhaust.', { energy: 1, draw: 1, exhaust: true }, 'uncommon'),
  bramble: card('bramble', 'Reef Thorn', 'grove', 1, 'Deal 7 damage. Restore 2 life.', { damage: 7, heal: 2 }, 'uncommon'),
  comet: card('comet', 'Falling Star', 'astral', 2, 'Deal 20 damage. Exhaust.', { damage: 20, exhaust: true }, 'rare'),
});

export const MODES = Object.freeze([
  { id: 'expedition', name: 'Expedition', description: 'Three guardians. Keep the last lighthouse burning.' },
  { id: 'tempest', name: 'Tempest', description: 'Three fiercer guardians. Less recovery. Every card matters.' },
  { id: 'endless', name: 'Endless', description: 'An unending sea. Stronger foes. How far can your light reach?' },
]);

const STARTER = ['cinder', 'cinder', 'cinder', 'guard', 'guard', 'guard', 'lance', 'kindle', 'undertow', 'bloom', 'glimpse', 'drift'];
const OPENING = ['cinder', 'guard', 'lance', 'kindle', 'glimpse'];
const REWARDS = ['flare', 'breakwater', 'renewal', 'prism', 'lantern', 'echo', 'bramble', 'comet'];
const FOES = [
  { id: 'warden', name: 'Reef Warden', title: 'Guardian of the Shallows', hp: 36, attack: 7 },
  { id: 'oracle', name: 'Glassfin Oracle', title: 'The Voice beneath the Waves', hp: 53, attack: 9 },
  { id: 'sun', name: 'The Drowned Sun', title: 'The Light that Lost its Way', hp: 73, attack: 11 },
];
const validSeed = value => {
  if (typeof value === 'number' && Number.isFinite(value)) return (value >>> 0) || 1;
  let hash = 2166136261;
  for (const ch of String(value)) hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619);
  return (hash >>> 0) || 1;
};

export class Game {
  constructor(mode = 'expedition', seed = 20261218) {
    if (!MODES.some(item => item.id === mode)) mode = 'expedition';
    this.state = {
      version: 1, mode, seed: validSeed(seed), rng: validSeed(seed), nextUid: 1,
      round: 1, turn: 1, stage: 'combat', hp: 42, maxHp: 42, block: 0,
      energy: 3, maxEnergy: 3, enemy: null, hand: [], drawPile: [],
      discardPile: [], exhaustPile: [], combo: [], score: 0, totalDamage: 0,
      combos: 0, log: [], rewards: [], triadUsed: false, sameRun: 0,
      cardsPlayed: 0, turnsTaken: 0, battlesWon: 0,
    };
    this.state.drawPile = STARTER.map(id => this._instance(id));
    this._startBattle(true);
    this._log('The last lighthouse is yours to defend. Your move.');
  }

  static restore(snapshot) {
    const state = typeof snapshot === 'string' ? JSON.parse(snapshot) : structuredClone(snapshot);
    if (!state || state.version !== 1 || !MODES.some(mode => mode.id === state.mode)) throw new Error('This voyage cannot be restored.');
    const zones = ['hand', 'drawPile', 'discardPile', 'exhaustPile'];
    if (!['combat', 'reward', 'won', 'lost'].includes(state.stage) || !zones.every(zone => Array.isArray(state[zone]))) throw new Error('Incomplete voyage.');
    const instances = zones.flatMap(zone => state[zone]);
    if (instances.some(item => !item || !CARDS[item.id] || typeof item.uid !== 'string') || new Set(instances.map(item => item.uid)).size !== instances.length) throw new Error('Invalid deck.');
    for (const key of ['hp', 'maxHp', 'block', 'energy', 'maxEnergy', 'round', 'turn', 'rng', 'nextUid', 'score']) {
      if (!Number.isFinite(state[key]) || state[key] < 0) throw new Error('Invalid voyage state.');
    }
    if (state.hp > state.maxHp || state.maxHp === 0 || state.maxEnergy === 0 || state.round < 1 || state.turn < 1 || state.rng === 0) throw new Error('Invalid voyage resources.');
    if (!Array.isArray(state.combo) || state.combo.length > 3 || state.combo.some(suit => !['ember', 'tide', 'grove', 'astral'].includes(suit))
      || !Array.isArray(state.log) || state.log.some(line => typeof line !== 'string')
      || !Array.isArray(state.rewards) || state.rewards.some(id => !CARDS[id])) throw new Error('Invalid voyage history.');
    if (!state.enemy || !state.enemy.intent) throw new Error('Missing guardian.');
    for (const key of ['hp', 'maxHp', 'block', 'burn', 'weak', 'attack']) {
      if (!Number.isFinite(state.enemy[key]) || state.enemy[key] < 0) throw new Error('Invalid guardian.');
    }
    if (state.enemy.hp > state.enemy.maxHp || !Number.isFinite(state.enemy.intent.damage) || state.enemy.intent.damage < 0) throw new Error('Invalid guardian intent.');
    const game = Object.create(Game.prototype);
    game.state = state;
    return game;
  }

  snapshot() { return structuredClone(this.state); }
  _instance(id) { return { uid: `card-${this.state.nextUid++}`, id }; }
  _random() {
    let value = this.state.rng;
    value ^= value << 13; value ^= value >>> 17; value ^= value << 5;
    this.state.rng = value >>> 0;
    return this.state.rng / 4294967296;
  }
  _shuffle(cards) {
    for (let i = cards.length - 1; i > 0; i--) {
      const j = Math.floor(this._random() * (i + 1));
      [cards[i], cards[j]] = [cards[j], cards[i]];
    }
    return cards;
  }
  _log(text) { this.state.log.unshift(text); this.state.log.length = Math.min(this.state.log.length, 24); }
  _fail(error) { return { ok: false, error, events: [] }; }
  _draw(amount, events = []) {
    const state = this.state;
    let drawn = 0;
    while (drawn < amount && state.hand.length < 8) {
      if (!state.drawPile.length) {
        if (!state.discardPile.length) break;
        state.drawPile = this._shuffle(state.discardPile.splice(0));
        events.push({ type: 'shuffle', text: 'Discard reshuffled' });
      }
      state.hand.push(state.drawPile.pop()); drawn++;
    }
    if (drawn) events.push({ type: 'draw', amount: drawn, target: 'player' });
  }
  _startBattle(opening = false) {
    const state = this.state;
    const foe = FOES[(state.round - 1) % FOES.length];
    const cycles = Math.floor((state.round - 1) / 3);
    const hard = state.mode === 'tempest';
    const extraHp = cycles * 25 + (hard ? 13 + state.round * 3 : 0);
    const maxHp = foe.hp + extraHp;
    state.enemy = { ...foe, maxHp, hp: maxHp, block: 0, burn: 0, weak: 0,
      attack: foe.attack + cycles * 3 + (hard ? 3 : 0), intent: null };
    state.turn = 1; state.stage = 'combat'; state.block = 0;
    state.energy = state.maxEnergy; state.combo = []; state.triadUsed = false;
    state.sameRun = 0; state.rewards = [];
    const deck = [...state.hand, ...state.drawPile, ...state.discardPile, ...state.exhaustPile];
    state.hand = []; state.discardPile = []; state.exhaustPile = [];
    state.drawPile = this._shuffle(deck);
    if (opening) {
      for (const id of OPENING) {
        const index = state.drawPile.findIndex(item => item.id === id);
        state.hand.push(state.drawPile.splice(index, 1)[0]);
      }
    } else this._draw(5);
    this._setIntent();
    this._log(`${state.enemy.name} emerges. Battle ${state.round}.`);
  }
  _setIntent() {
    const { enemy, turn } = this.state;
    const ramp = Math.floor((turn - 1) / 3) * 2;
    const phase = (turn - 1) % 3;
    const attack = enemy.attack + ramp;
    const intent = phase === 0
      ? { name: 'Riptide', kind: 'attack', baseDamage: attack, block: 0 }
      : phase === 1
        ? { name: 'Shell & Surge', kind: 'defend', baseDamage: Math.max(2, attack - 4), block: 6 + this.state.round }
        : { name: 'Crushing Wave', kind: 'heavy', baseDamage: attack + 4, block: 0 };
    intent.damage = Math.max(0, intent.baseDamage - (enemy.weak > 0 ? 3 : 0));
    intent.description = `${intent.damage} damage${intent.block ? ` and ${intent.block} block` : ''}${enemy.weak ? ' (weakened)' : ''}.`;
    enemy.intent = intent;
  }
  _damageEnemy(amount, events, source = 'damage', ignoresBlock = false) {
    const { enemy } = this.state;
    const absorbed = ignoresBlock ? 0 : Math.min(enemy.block, amount);
    enemy.block -= absorbed;
    const damage = Math.min(enemy.hp, Math.max(0, amount - absorbed));
    enemy.hp -= damage;
    this.state.totalDamage += damage;
    this.state.score += damage * 2;
    events.push({ type: source, amount: damage, target: 'enemy', blocked: absorbed });
    return damage;
  }
  _completeBattle(events) {
    const state = this.state;
    if (state.enemy.hp > 0) return false;
    state.battlesWon++;
    const bonus = Math.max(50, 170 + state.round * 45 - state.turn * 5) + state.hp * 2;
    state.score += bonus;
    events.push({ type: 'victory', amount: bonus, text: `${state.enemy.name} defeated` });
    this._log(`${state.enemy.name} falls. +${bonus} points.`);
    if (state.round >= 3 && state.mode !== 'endless') {
      state.stage = 'won';
      state.score += 400;
      this._log('The lighthouse burns again. The crossing is complete.');
    } else {
      state.stage = 'reward';
      state.rewards = this._shuffle([...REWARDS]).slice(0, 3);
    }
    return true;
  }
  play(uid) {
    const state = this.state;
    if (state.stage !== 'combat') return this._fail('This battle has ended.');
    const index = state.hand.findIndex(item => item.uid === uid);
    if (index < 0) return this._fail('That card is no longer in your hand.');
    const instance = state.hand[index];
    const definition = CARDS[instance.id];
    if (definition.cost > state.energy) return this._fail('Not enough energy. End your turn to replenish it.');
    const events = [{ type: 'play', card: instance.id, uid, target: 'player' }];
    state.energy -= definition.cost;
    state.hand.splice(index, 1);
    (definition.exhaust ? state.exhaustPile : state.discardPile).push(instance);
    state.cardsPlayed++;
    if (definition.damage) this._damageEnemy(definition.damage, events);
    if (definition.block) { state.block += definition.block; events.push({ type: 'block', amount: definition.block, target: 'player' }); }
    if (definition.heal) {
      const heal = Math.min(definition.heal, state.maxHp - state.hp);
      state.hp += heal; events.push({ type: 'heal', amount: heal, target: 'player' });
    }
    if (definition.burn) { state.enemy.burn += definition.burn; events.push({ type: 'burn', amount: definition.burn, target: 'enemy' }); }
    if (definition.weak) { state.enemy.weak += definition.weak; this._setIntent(); events.push({ type: 'weaken', amount: definition.weak, target: 'enemy' }); }
    if (definition.energy) { state.energy += definition.energy; events.push({ type: 'energy', amount: definition.energy, target: 'player' }); }
    if (definition.draw) this._draw(definition.draw, events);
    const previous = state.combo.at(-1);
    state.sameRun = previous === definition.suit ? state.sameRun + 1 : 1;
    state.combo.push(definition.suit);
    state.combo = state.combo.slice(-3);
    if (state.sameRun > 0 && state.sameRun % 2 === 0) {
      state.block += 3; state.score += 12;
      events.push({ type: 'resonance', amount: 3, target: 'player', text: 'Resonance · +3 block' });
      this._log('Resonance: matching suits grant 3 block.');
    }
    if (!state.triadUsed && state.combo.length === 3 && new Set(state.combo).size === 3) {
      state.triadUsed = true; state.combos++; state.energy++; state.score += 40;
      this._damageEnemy(6, events, 'combo');
      events.push({ type: 'triad', amount: 1, target: 'player', text: 'Prismatic Triad · 6 damage +1 energy' });
      this._log('Prismatic Triad! 6 damage and 1 energy.');
    }
    this._log(`${definition.name}${definition.exhaust ? ' · exhausted' : ''}.`);
    this._completeBattle(events);
    return { ok: true, events };
  }
  endTurn() {
    const state = this.state;
    if (state.stage !== 'combat') return this._fail('This battle has ended.');
    const events = [];
    if (state.enemy.burn > 0) {
      const burn = state.enemy.burn;
      this._damageEnemy(burn, events, 'burnDamage', true);
      state.enemy.burn--;
      this._log(`Burn deals ${burn} damage through armor.`);
      if (this._completeBattle(events)) return { ok: true, events };
    }
    const intent = state.enemy.intent;
    state.enemy.block = intent.block;
    const absorbed = Math.min(state.block, intent.damage);
    const damage = Math.min(state.hp, Math.max(0, intent.damage - absorbed));
    state.block -= absorbed; state.hp -= damage;
    events.push({ type: 'enemyAttack', amount: damage, blocked: absorbed, target: 'player', text: intent.name });
    this._log(`${intent.name}: ${damage} life lost${absorbed ? `, ${absorbed} blocked` : ''}.`);
    state.turnsTaken++;
    if (state.enemy.weak > 0) state.enemy.weak--;
    if (state.hp <= 0) {
      state.stage = 'lost';
      events.push({ type: 'defeat', text: 'Your light has faded' });
      this._log('Your light fades, but the sea remembers. Try another crossing.');
      return { ok: true, events };
    }
    state.discardPile.push(...state.hand.splice(0));
    state.turn++; state.block = 0; state.energy = state.maxEnergy;
    state.combo = []; state.triadUsed = false; state.sameRun = 0;
    this._setIntent();
    this._draw(5, events);
    events.push({ type: 'turn', amount: state.turn, text: 'Your turn' });
    return { ok: true, events };
  }
  chooseReward(id) {
    const state = this.state;
    if (state.stage !== 'reward') return this._fail('No reward is waiting.');
    if (id !== 'skip' && !state.rewards.includes(id)) return this._fail('Choose one of the three rewards.');
    const events = [];
    if (id !== 'skip') {
      state.discardPile.push(this._instance(id));
      events.push({ type: 'reward', text: `${CARDS[id].name} joins your deck`, card: id });
      this._log(`${CARDS[id].name} joins your deck.`);
    } else {
      state.score += 35;
      this._log('Travel light. +35 points.');
    }
    const heal = Math.min(state.mode === 'tempest' ? 5 : 9, state.maxHp - state.hp);
    state.hp += heal;
    if (heal) events.push({ type: 'heal', amount: heal, target: 'player' });
    state.round++;
    this._startBattle();
    events.push({ type: 'battle', amount: state.round, text: state.enemy.name });
    return { ok: true, events };
  }
}
