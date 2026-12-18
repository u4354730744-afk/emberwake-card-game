import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, CARDS, MODES } from '../game/engine.js';

const zones = state => ['hand', 'drawPile', 'discardPile', 'exhaustPile'].flatMap(zone => state[zone]);
const playId = (game, id) => game.play(game.state.hand.find(card => card.id === id)?.uid);
const giveHand = (game, ids) => {
  const state = game.state;
  state.drawPile.push(...state.hand.splice(0));
  for (const id of ids) {
    const index = state.drawPile.findIndex(card => card.id === id);
    assert.notEqual(index, -1, `Starter includes ${id}`);
    state.hand.push(state.drawPile.splice(index, 1)[0]);
  }
};

test('a deterministic opening is immediately playable and preserves a real 12-card deck', () => {
  const first = new Game();
  const second = new Game();
  assert.deepEqual(first.state, second.state);
  assert.equal(first.state.stage, 'combat');
  assert.equal(first.state.hp, 42);
  assert.equal(first.state.energy, 3);
  assert.equal(first.state.hand.length, 5);
  assert.equal(zones(first.state).length, 12);
  assert.equal(new Set(zones(first.state).map(card => card.uid)).size, 12);
  assert.notDeepEqual(new Game('expedition', 7).state.drawPile, first.state.drawPile);
});

test('three distinct suits create a triad only once per turn; same-suit pairs give block', () => {
  const game = new Game();
  playId(game, 'cinder'); playId(game, 'guard');
  const result = playId(game, 'lance');
  assert.equal(game.state.combos, 1);
  assert.equal(game.state.energy, 1);
  assert.ok(result.events.some(event => event.type === 'triad'));
  assert.equal(game.state.enemy.hp, game.state.enemy.maxHp - 19);
  const pair = new Game();
  giveHand(pair, ['cinder', 'cinder']);
  playId(pair, 'cinder'); playId(pair, 'cinder');
  assert.equal(pair.state.block, 3);
});

test('unaffordable and stale cards leave every zone and resource unchanged', () => {
  const game = new Game();
  game.state.energy = 0;
  const snapshot = game.snapshot();
  const result = playId(game, 'cinder');
  assert.equal(result.ok, false);
  assert.deepEqual(game.state, snapshot);
  assert.equal(game.play('missing-card').ok, false);
  assert.deepEqual(game.state, snapshot);
});

test('guard counters the visible intent; unused block expires and energy refreshes', () => {
  const game = new Game();
  assert.equal(game.state.enemy.intent.damage, 7);
  playId(game, 'guard');
  const result = game.endTurn();
  const attack = result.events.find(event => event.type === 'enemyAttack');
  assert.equal(attack.amount, 0);
  assert.equal(attack.blocked, 7);
  assert.equal(game.state.hp, 42);
  assert.equal(game.state.block, 0);
  assert.equal(game.state.energy, 3);
  assert.equal(game.state.turn, 2);
  assert.equal(game.state.enemy.intent.block, 7);
});

test('weakness changes the advertised and actual attack; burn ignores enemy block', () => {
  const game = new Game();
  giveHand(game, ['undertow', 'kindle']);
  playId(game, 'undertow');
  assert.equal(game.state.enemy.intent.damage, 4);
  playId(game, 'kindle');
  game.state.enemy.block = 99;
  const hpBefore = game.state.enemy.hp;
  game.endTurn();
  assert.equal(game.state.enemy.hp, hpBefore - 3);
  assert.equal(game.state.enemy.burn, 2);
  assert.equal(game.state.hp, 38);
  assert.equal(game.state.enemy.weak, 1);
});

test('reshuffles conserve unique card instances and exhausted cards stay out for this battle', () => {
  const game = new Game();
  const glimpse = game.state.hand.find(card => card.id === 'glimpse');
  game.play(glimpse.uid);
  for (let turn = 0; turn < 5 && game.state.stage === 'combat'; turn++) {
    game.state.block = 999;
    game.endTurn();
    const deck = zones(game.state);
    assert.equal(deck.length, 12);
    assert.equal(new Set(deck.map(card => card.uid)).size, 12);
    assert.ok(game.state.exhaustPile.some(card => card.uid === glimpse.uid));
    assert.ok(!game.state.hand.some(card => card.uid === glimpse.uid));
  }
});

test('reward choices advance encounters, restore exhausted cards and add exactly one card', () => {
  const game = new Game();
  playId(game, 'glimpse');
  game.state.enemy.hp = 1;
  playId(game, 'cinder');
  assert.equal(game.state.stage, 'reward');
  assert.equal(game.state.rewards.length, 3);
  const snapshot = game.snapshot();
  assert.equal(game.chooseReward('cinder').ok, false);
  assert.deepEqual(game.state, snapshot);
  game.chooseReward(game.state.rewards[0]);
  assert.equal(game.state.stage, 'combat');
  assert.equal(game.state.round, 2);
  assert.equal(game.state.exhaustPile.length, 0);
  assert.equal(zones(game.state).length, 13);
  assert.ok(game.state.enemy.maxHp > 36);
});

test('a passive player loses, terminal actions are rejected, and restart is clean', () => {
  const game = new Game();
  for (let turn = 0; turn < 40 && game.state.stage === 'combat'; turn++) game.endTurn();
  assert.equal(game.state.stage, 'lost');
  assert.equal(game.state.hp, 0);
  const snapshot = game.snapshot();
  assert.equal(game.endTurn().ok, false);
  assert.equal(game.play(game.state.hand[0]?.uid).ok, false);
  assert.deepEqual(game.state, snapshot);
  assert.equal(new Game().state.hp, 42);
});

test('saved voyages replay identically, and invalid decks are rejected', () => {
  const game = new Game('tempest', 321);
  playId(game, 'guard'); playId(game, 'kindle'); game.endTurn();
  const restored = Game.restore(JSON.stringify(game.state));
  assert.deepEqual(restored.state, game.state);
  game.endTurn(); restored.endTurn();
  assert.deepEqual(restored.state, game.state);
  const corrupt = game.snapshot(); corrupt.hand[0].id = 'fake';
  assert.throws(() => Game.restore(corrupt));
  const missingHistory = game.snapshot(); missingHistory.combo = null;
  assert.throws(() => Game.restore(missingHistory));
  const impossible = game.snapshot(); impossible.hp = impossible.maxHp + 1;
  assert.throws(() => Game.restore(impossible));
  const brokenIntent = game.snapshot(); brokenIntent.enemy.intent.damage = -7;
  assert.throws(() => Game.restore(brokenIntent));
});

// A small tactical player explores complete seeded runs without modifying state.
function finishVoyage(mode, seed) {
  const game = new Game(mode, seed);
  let actions = 0;
  while (!['won', 'lost'].includes(game.state.stage) && actions++ < 700) {
    const state = game.state;
    if (state.stage === 'reward') {
      const priority = ['prism', 'flare', 'echo', 'bramble', 'comet', 'renewal', 'lantern', 'breakwater'];
      game.chooseReward(priority.find(id => state.rewards.includes(id)) || state.rewards[0]);
      continue;
    }
    const damageNeeded = Math.max(0, state.enemy.intent.damage - state.block);
    const candidates = state.hand.filter(item => CARDS[item.id].cost <= state.energy);
    let best = null, bestValue = -Infinity;
    for (const instance of candidates) {
      const card = CARDS[instance.id];
      const combo = !state.triadUsed && state.combo.length >= 2 && new Set([...state.combo.slice(-2), card.suit]).size === 3 ? 11 : 0;
      const value = (card.damage || 0) + Math.min(card.block || 0, damageNeeded) * 1.35 + (card.burn || 0) * 1.8
        + (card.weak ? Math.min(3, damageNeeded) * 1.8 : 0) + Math.min(card.heal || 0, state.maxHp - state.hp) * 1.5
        + (card.draw || 0) * 2 + (card.energy || 0) * 6 + combo - card.cost * 1.5;
      if (value > bestValue) { bestValue = value; best = instance; }
    }
    if (best) game.play(best.uid); else game.endTurn();
    assert.ok(state.hp >= 0 && state.enemy.hp >= 0 && state.energy >= 0);
    assert.equal(new Set(zones(state).map(card => card.uid)).size, zones(state).length);
  }
  assert.ok(actions < 700, 'Voyage reaches a real terminal state');
  return game;
}

test('full expedition loop reaches a genuine victory with tactical play across several seeds', () => {
  const results = [1, 7, 42, 321, 20261218].map(seed => finishVoyage('expedition', seed));
  assert.ok(results.filter(game => game.state.stage === 'won').length >= 3, 'Expedition should reward competent play');
  const winner = results.find(game => game.state.stage === 'won');
  assert.equal(winner.state.battlesWon, 3);
  assert.ok(winner.state.score > 1000);
  assert.ok(winner.state.combos > 0);
});

test('all three modes work, Tempest is harder and Endless continues after the third guardian', () => {
  assert.equal(MODES.length, 3);
  assert.ok(new Game('tempest').state.enemy.maxHp > new Game().state.enemy.maxHp);
  assert.ok(new Game('tempest').state.enemy.intent.damage > new Game().state.enemy.intent.damage);
  const endless = finishVoyage('endless', 42);
  assert.equal(endless.state.stage, 'lost');
  assert.ok(endless.state.round >= 4, 'Endless progresses beyond finite voyages');
  const hard = finishVoyage('tempest', 42);
  assert.ok(['won', 'lost'].includes(hard.state.stage));
});
