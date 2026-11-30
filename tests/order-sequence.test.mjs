import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../dist/src/engine.js';
import { LEVELS, SKILLS, createLevel } from '../dist/src/levels.js';
import { LEVEL_CONFIG } from '../dist/src/level-config.js';

function seededRandom(seed) {
  return () => { seed = Math.imul(seed, 1664525) + 1013904223 >>> 0; return seed / 2 ** 32; };
}

test('every level and skill schedules shuffled delivery rounds without early repeats', () => {
  const snapshot = JSON.stringify(LEVELS);
  for (const level of LEVELS) {
    const sequences = new Set();
    for (const [skill, setting] of Object.entries(SKILLS)) {
      for (let seed = 1; seed <= 25; seed++) {
        const game = new Game(seededRandom(seed), level);
        game.start(skill);
        const sequence = game.deliverySequence;
        assert.equal(sequence.length, setting.orders);
        assert.deepEqual(game.orders.map(order => order.target), sequence);
        assert.ok(sequence.every(id => level.destinations.includes(id) && id !== level.restaurant));
        for (let index = 0; index < sequence.length; index += level.destinations.length) {
          const round = sequence.slice(index, index + level.destinations.length);
          assert.equal(new Set(round).size, round.length, `${level.id}, ${skill}: no repeat before the round ends`);
          if (round.length === level.destinations.length) assert.deepEqual([...round].sort(), [...level.destinations].sort());
        }
        if (skill === 'expert') sequences.add(sequence.join(','));
      }
    }
    assert.ok(sequences.size > 1, `${level.id}: different games vary the delivery sequence`);
  }
  assert.equal(JSON.stringify(LEVELS), snapshot, 'shuffling preserves level definitions');
});

test('orders are picked up and delivered in the precomputed sequence with nonconsecutive pad IDs', () => {
  const config = structuredClone(LEVEL_CONFIG.find(level => level.id === 'luna'));
  config.pads = config.pads.slice(0, 3);
  config.pads.forEach((pad, index) => { pad.id = [4, 17, 93][index]; });
  config.restaurant = 17;
  const level = createLevel(config), game = new Game(seededRandom(39), level);
  game.start('expert');
  const sequence = [...game.deliverySequence];
  for (const id of level.destinations) assert.equal(sequence.filter(target => target === id).length, SKILLS.expert.orders / level.destinations.length);
  for (const order of game.orders) order.status = 'waiting';
  for (const target of sequence) {
    game.ship.landed = level.restaurant; game.servicedPad = null; game.dwell = game.serviceDelay;
    game.service();
    assert.equal(game.order.target, target);
    game.ship.landed = target; game.servicedPad = null;
    game.service();
  }
  assert.equal(game.delivered, SKILLS.expert.orders);
  assert.equal(game.endReason, 'delivered');
  assert.deepEqual(game.deliverySequence, sequence, 'servicing orders preserves the plan');
});

test('restarts and level changes rebuild the sequence, including one or zero delivery pads', () => {
  const luna = LEVELS.find(level => level.id === 'luna');
  const game = new Game(() => 0, luna);
  game.start('expert');
  const first = [...game.deliverySequence];
  game.random = () => .999999;
  game.start('expert');
  assert.notDeepEqual(game.deliverySequence, first);
  game.start('normal', { ...luna, destinations: [luna.destinations[0]] });
  assert.deepEqual(game.deliverySequence, Array(SKILLS.normal.orders).fill(luna.destinations[0]));
  game.start('casual', { ...luna, destinations: [] }, { editing: true });
  assert.deepEqual(game.deliverySequence, []);
  assert.deepEqual(game.orders, []);
});
