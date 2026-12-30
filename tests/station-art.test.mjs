import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Game, PHYSICS, START_DELAY } from '../dist/src/engine.js';
import { LEVELS, levelAssetPath } from '../dist/src/levels.js';
import { padVelocity } from '../dist/src/world.js';
import { landingPad } from '../scripts/landing-pad.mjs';

test('both landing states match the configured width and show only delivery numbers', () => {
  for (const level of LEVELS) for (const pad of level.pads) {
    assert.ok(pad.width >= 48);
    for (const active of [false, true]) {
      const key = `pad-${pad.id}${active ? '-active' : ''}`;
      const art = readFileSync(new URL('../public/' + levelAssetPath(key, level), import.meta.url), 'utf8');
      assert.ok(art.includes(`viewBox="-5 -90 ${pad.width + 10} 160"`));
      const labels = [...art.matchAll(/<text [^>]*>([^<]+)<\/text>/g)].map(match => match[1]);
      assert.deepEqual(labels, pad.id === level.restaurant ? [] : [String(pad.id)]);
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
    if (pad.building) assert.ok(pad.y - pad.building.y <= 48);
    const svg = readFileSync(new URL('../public/' + levelAssetPath(`island-${pad.id}`, level), import.meta.url), 'utf8');
    assert.ok(svg.includes(`viewBox="0 0 ${right.x - left.x} 83"`));
  }
});

test('grounded stations share the solid skyline drawn by the terrain asset', () => {
  for (const [number, ids] of [[1,[0,1,2]], [2,[0,1,2,3]], [3,[0,3]], [4,[0,2,4]], [11,[1,3,4,5]], [12,[0,2,5]]]) {
    const level = LEVELS.find(l => l.number === number);
    const floor = level.terrain.floor;
    const art = readFileSync(new URL('../public/' + levelAssetPath('terrain', level), import.meta.url), 'utf8');
    assert.ok(art.includes('M' + floor.map(p => p.join(' ')).join('L')));
    const ground = level.solids.filter(s => s.structureId === 'terrain');
    assert.equal(ground.length, floor.length - 1);
    for (const pad of level.pads) {
      const grounded = ground.some(({ points: [a,b] }) => a.y === pad.y + 10 && b.y === a.y
        && a.x <= pad.x && b.x >= pad.x + pad.width);
      assert.equal(grounded, ids.includes(pad.id), pad.name);
    }
  }
});

test('wide decks and building-free stations use their actual landing and collision geometry', () => {
  const grotto = LEVELS.find(l => l.number === 10);
  assert.deepEqual(grotto.pads.map(p => p.width), [92, 156, 76, 140, 144, 168]);
  for (const [number, ids] of [[5,[1,2]], [6,[0,1,3,4,5]], [7,[0,1,2,3]], [10,[3]]]) {
    const level = LEVELS.find(l => l.number === number);
    assert.deepEqual(level.pads.filter(p => !p.building).map(p => p.id), ids);
    assert.ok(!level.solids.some(s => ids.includes(s.padId) && s.kind === 'building'));
    if (number !== 10) for (const pad of level.pads.filter(p => ids.includes(p.id))) {
      assert.equal(pad.x, pad.island[0].x);
      assert.equal(pad.x + pad.width, pad.island[1].x);
    }
  }
});

test('Blizzard sky decks align with the near peaks and Obsession retains its wider decks', () => {
  const blizzard = LEVELS.find(level => level.number === 12);
  for (const [id, x, y] of [[1, 430, 323], [4, 1069, 361]]) {
    const pad = blizzard.pads.find(p => p.id === id);
    assert.equal(pad.x + pad.width / 2, x);
    assert.equal(pad.y, y);
  }
  const obsession = LEVELS.find(level => level.number === 3);
  assert.deepEqual(obsession.pads.map(p => p.width), [95.68, 77.74, 83.72, 71.76]);
});

test('Blizzard, Srormfront and Freeman have the wider decks and clear building gaps', () => {
  const level = number => LEVELS.find(l => l.number === number);
  assert.deepEqual(level(12).pads.map(p => p.width), [98.67, 83.72, 89.7, 77.74, 86.71]);
  const ground = level(11).pads.filter(p => !p.island.length).sort((a,b) => a.x - b.x);
  assert.deepEqual(ground.map(p => [p.id, p.x + p.width / 2, p.width]),
    [[1, 160, 120], [4, 480, 117], [5, 800, 123], [3, 1120, 111]]);
  assert.ok(level(9).pads.every(p => p.width === 84));
  for (const number of [9, 11, 12]) for (const pad of level(number).pads) {
    const b = pad.building;
    assert.ok(b.x + b.width <= pad.x - 10 || b.x >= pad.x + pad.width + 10, pad.name);
  }
});
