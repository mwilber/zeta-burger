import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Game, PHYSICS, START_DELAY } from '../dist/src/engine.js';
import { LEVELS, levelAssetPath } from '../dist/src/levels.js';
import { padVelocity } from '../dist/src/world.js';
import { landingPad } from '../scripts/landing-pad.mjs';

test('decks narrow by skill tier and both landing states match the configured width', () => {
  const tiers = [1, 2, 3].map(skill => LEVELS.filter(level => level.skillLevel === skill).flatMap(level => level.pads.map(p => p.width)));
  assert.ok(Math.min(...tiers[0]) > Math.max(...tiers[1]));
  assert.ok(Math.min(...tiers[1]) > Math.min(...tiers[2]));
  assert.ok(Math.max(...tiers[1]) > Math.max(...tiers[2]));
  assert.deepEqual([Math.min(...tiers[2]), Math.max(...tiers[2])], [55.2, 75.9]);
  for (const level of LEVELS) for (const pad of level.pads) {
    assert.ok(pad.width >= 48);
    for (const active of [false, true]) {
      const key = `pad-${pad.id}${active ? '-active' : ''}`;
      const art = readFileSync(new URL('../public/' + levelAssetPath(key, level), import.meta.url), 'utf8');
      assert.ok(art.includes(`viewBox="-5 -90 ${pad.width + 10} 160"`));
      if (!level.assets?.[key]) assert.equal(art, landingPad(pad, active, level.number));
    }
  }
});

for (const level of LEVELS) test(`${level.name} allows centered and off-center touchdowns on every deck`, () => {
  for (const pad of level.pads) {
    // Attached balconies need clearance for the 48-unit hull against tower walls.
    const margin = pad.width / 2 - (level.id === 'megalopolis' ? 24 : PHYSICS.footX + 3);
    for (const offset of [0, -margin + 1, margin - 1]) {
      const game = new Game(() => .5, level);
      game.start('tester', level);
      game.step(START_DELAY, { up: false, down: false, left: false, right: false });
      const velocity = padVelocity(pad, 0, level.current);
      game.ship = { x: pad.x + pad.width / 2 + offset, y: pad.y - PHYSICS.footY - .1,
        vx: velocity.x, vy: velocity.y + 20, gear: true, landed: null };
      game.step(1 / 120, { up: false, down: true, left: false, right: false });
      assert.equal(game.ship.landed, pad.id, `${pad.name} offset ${offset}`);
    }
  }
});

test('compact gravity-well stations keep the outer approaches clear', () => {
  for (const level of LEVELS.filter(level => level.gravityWell)) for (const pad of level.pads) {
    const [left, right, , bottom] = pad.island;
    assert.ok(right.x - left.x <= 150);
    assert.ok(bottom.y - pad.y <= 46);
    assert.ok(pad.y - pad.building.y <= 48);
    const svg = readFileSync(new URL('../public/' + levelAssetPath(`island-${pad.id}`, level), import.meta.url), 'utf8');
    assert.ok(svg.includes(`viewBox="0 0 ${right.x - left.x} 83"`));
  }
});
