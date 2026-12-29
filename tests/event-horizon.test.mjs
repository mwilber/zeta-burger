import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, PHYSICS, START_DELAY, CRASH_DURATION } from '../dist/src/engine.js';
import { LEVELS, createLevel, nextLevel } from '../dist/src/levels.js';
import { LEVEL_CONFIG } from '../dist/src/level-config.js';
import { WORLD_WIDTH, WORLD_HEIGHT, intersects, padVelocity, padAtTime } from '../dist/src/world.js';

const level = LEVELS.find(level => level.id === 'event-horizon');
const idle = { up: false, down: false, left: false, right: false };
const dt = 1 / 120;
function playing() {
  const game = new Game(() => .5, level); game.start('casual'); game.step(START_DELAY, idle); return game;
}
function assertRiding(game, id) {
  const station = game.pads.find(p => p.id === id);
  assert.equal(game.ship.landed, id);
  assert.ok(Math.abs(game.ship.x - station.x - station.width / 2) < 1);
  assert.equal(game.ship.y, station.y - PHYSICS.footY);
}
function fly(game, seconds, controls = idle) {
  for (let i = 0; i < Math.round(seconds / dt); i++) game.step(dt, controls);
}

test('Event Horizon retains its central well and five stations on a two-minute ellipse', () => {
  assert.equal(level.number, 6);
  assert.equal(nextLevel(level).id, 'zero-g');
  assert.deepEqual(LEVELS.map(level => level.number), [13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
  assert.equal(level.blackHole.x, WORLD_WIDTH / 2); assert.equal(level.blackHole.y, WORLD_HEIGHT / 2);
  assert.equal(level.gravity, 0); assert.equal(level.thrustScale ?? 1, 1);
  assert.equal(level.padCount, 5); assert.equal(level.seekerCount, 0); assert.equal(level.fallingObstacleLimit, 0);
  for (const pad of level.pads) {
    assert.equal(pad.building, undefined);
    for (let t = 0; t <= 120; t++) {
      const station = padAtTime(pad, t);
      const u = (station.x + pad.width / 2 - 640) / 508, v = (station.y - 380) / 278;
      assert.ok(Math.abs(u*u + v*v - 1) < 1e-9);
      assert.ok(Math.abs(u - Math.sin(pad.motion.phase + Math.PI*t/60)) < 1e-9);
      assert.ok(station.island.every(p => p.x > 0 && p.x < WORLD_WIDTH && p.y < WORLD_HEIGHT - 12));
    }
  }
  for (const solid of level.solids) for (const p of solid.points) {
    assert.ok(p.x > 0 && p.x < WORLD_WIDTH && p.y > 0 && p.y < WORLD_HEIGHT - 12);
    assert.ok(Math.hypot(p.x - 640, p.y - 380) > level.blackHole.radius + 80);
  }
  for (let i = 0; i < level.solids.length; i++) for (let j = i + 1; j < level.solids.length; j++) {
    if (level.solids[i].padId !== level.solids[j].padId) assert.ok(!intersects(level.solids[i].points, level.solids[j].points));
  }
});

test('the well pulls in every direction, strengthens nearby, and works without fuel or with gear down', () => {
  for (const [x, y] of [[400, 380], [880, 380], [640, 270], [640, 550], [400, 270]]) {
    for (const gear of [false, true]) {
      const game = playing(); Object.assign(game.ship, { x, y, gear }); game.fuel = 0;
      game.step(dt, { ...idle, up: true, right: true });
      const dx = 640 - x, dy = 380 - y, distance = Math.hypot(dx, dy);
      const pull = Math.min(level.blackHole.maxAcceleration, level.blackHole.strength / distance ** 2);
      assert.ok(Math.abs(game.ship.vx - dx / distance * pull * dt) < 1e-9);
      assert.ok(Math.abs(game.ship.vy - dy / distance * pull * dt) < 1e-9);
      assert.equal(game.phase, 'playing'); assert.equal(game.fuel, 0);
    }
  }
  const near = playing(), far = playing(); near.ship.x = 800; near.ship.y = 380; far.ship.x = 960; far.ship.y = 380;
  near.step(dt, idle); far.step(dt, idle);
  assert.ok(Math.abs(near.ship.vx) > Math.abs(far.ship.vx));
  assert.ok(Math.abs(near.ship.vx) <= level.blackHole.maxAcceleration * dt);
});

test('hull and gear contact, exact-center spawns, and fast crossings lose one life without invalid numbers', () => {
  for (const [x, y, vx, vy, gear] of [
    [640, 380, 0, 0, false], [640, 380 - 52 - 10, 0, 0, true],
    [640 - 52 - 20, 380, 0, 0, false], [400, 380, 60000, 0, false],
    [640, 550, 0, -40000, false]
  ]) {
    const game = playing(); Object.assign(game.ship, { x, y, vx, vy, gear }); game.step(dt, idle);
    assert.equal(game.phase, 'crashed'); assert.equal(game.lives, 2); assert.match(game.events.at(-1).message, /Event horizon/);
    assert.ok([game.ship.x, game.ship.y, game.ship.vx, game.ship.vy].every(Number.isFinite));
    game.step(dt, idle); assert.equal(game.lives, 2);
  }
});

test('every station immediately shelters a landed ship without holding thrust, with normal service and refueling', () => {
  for (const pad of level.pads) {
    const game = playing();
    game.orders[0].availableAt = 0;
    if (pad.id !== level.restaurant) {
      game.orders[0].status = 'onboard'; game.orders[0].target = pad.id;
    }
    game.ship = { x: pad.x + pad.width / 2, y: pad.y - PHYSICS.footY - .05, vx: 0, vy: 20, gear: true, landed: null };
    game.step(dt, idle); assert.equal(game.ship.landed, pad.id);
    assert.equal(game.clinging, true); assert.equal(game.needsLandingThrust, false);
    assert.match(game.events.at(-1).message, /Docked/);
    assert.equal(game.dwell, 0);
    fly(game, game.serviceDelay);
    if (pad.id === level.restaurant) assert.ok(game.order);
    else if (pad.id !== level.restaurant) assert.equal(game.delivered, 1);
    game.fuel = 40; fly(game, 1);
    assertRiding(game, pad.id); assert.equal(game.lives, 3);
    assert.ok(Math.abs(game.fuel - 40) < 1e-9);
    game.step(dt, { ...idle, up: true }); assert.equal(game.ship.landed, null); assert.equal(game.ship.gear, false);
  }
});

test('landed immunity needs no fuel and ends when gear retracts or the ship takes off', () => {
  for (const pad of level.pads) for (const release of ['gear', 'up']) {
    const game = playing(); game.fuel = 0;
    game.ship = { x: pad.x + pad.width / 2, y: pad.y - PHYSICS.footY - .05, vx: 0, vy: 20, gear: true, landed: null };
    game.step(dt, idle); assert.equal(game.ship.landed, pad.id); assert.equal(game.clinging, true);
    fly(game, .5);
    assertRiding(game, pad.id);
    if (pad.id !== level.restaurant) assert.equal(game.fuel, 0);
    game.fuel = 40;
    if (release === 'gear') game.toggleGear();
    game.step(dt, release === 'up' ? { ...idle, up: true } : idle);
    assert.equal(game.ship.landed, null);
    assert.equal(game.ship.gear, false);
    const previous = { ...game.ship };
    game.step(dt, idle);
    const dx = 640 - previous.x, dy = 380 - previous.y, distance = Math.hypot(dx, dy);
    const pull = Math.min(level.blackHole.maxAcceleration, level.blackHole.strength / distance ** 2);
    assert.ok(Math.abs(game.ship.vx - previous.vx - dx / distance * pull * dt) < 1e-9);
    assert.ok(Math.abs(game.ship.vy - previous.vy - dy / distance * pull * dt) < 1e-9);
  }
});

test('the pull freezes during countdown, pause, and game over; replacement ships stay safely clamped', () => {
  const game = new Game(() => .5, level); game.start(); const spawn = { ...game.ship };
  fly(game, 2); assert.deepEqual(game.ship, spawn); fly(game, START_DELAY - 2);
  game.pause(); fly(game, 2); assert.deepEqual(game.ship, spawn); game.pause();
  game.ship.x = 640; game.ship.y = 380; game.step(dt, idle); fly(game, CRASH_DURATION);
  assert.equal(game.ship.landed, level.restaurant); assert.equal(game.clinging, true);
  fly(game, 1); assertRiding(game, level.restaurant);
  const replacement = { ...game.ship };
  game.finish('lives'); fly(game, 1); assert.deepEqual(game.ship, replacement);
  game.start('casual', LEVELS.find(level => level.id === 'luna')); game.step(START_DELAY, idle);
  game.step(dt, idle); assert.equal(game.ship.vx, 0); assert.equal(game.ship.vy, 100 * dt);
});

test('malformed black-hole configurations fail with a level-specific error', () => {
  const config = LEVEL_CONFIG.find(config => config.id === level.id);
  for (const key of ['x', 'y', 'radius', 'strength', 'maxAcceleration']) {
    for (const value of [NaN, Infinity, undefined, ...(key === 'x' || key === 'y' ? [] : [0, -1])]) {
      assert.throws(() => createLevel({ ...config, blackHole: { ...config.blackHole, [key]: value } }), /Level 6: invalid blackHole/);
    }
  }
});

for (const level of LEVELS.filter(level => level.gravityWell)) test(`${level.name}: a restaurant–delivery–restaurant route supports paid fueling without losing a life`, () => {
  const target = level.star ? 3 : 5;
  const game = new Game(() => .999, level); game.start('casual'); game.step(START_DELAY, idle);
  game.orders[0].target = target;
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  function navigate(x, y, landId = null) {
    if (game.ship.gear) game.toggleGear();
    for (let i = 0; i < 40 * 120; i++) {
      const pad = game.pads.find(p => p.id === landId);
      const velocity = pad ? padVelocity(pad, game.time) : { x: 0, y: 0 };
      if (pad) { x = pad.x + pad.width / 2; y = pad.y - PHYSICS.footY - (game.ship.gear ? 0 : 8); }
      const s = game.ship, dx = x - s.x, dy = y - s.y;
      // Brake sideways before lowering gear; gravity continues to cause drift.
      if (landId !== null && !s.gear && Math.abs(dx) < .5 && Math.abs(s.vx - velocity.x) < .6 && Math.abs(dy) < 12) game.toggleGear();
      const desiredX = clamp(dx * 1.8, -85, 85) + velocity.x;
      const desiredY = velocity.y + (s.gear ? clamp((dy + 8) * 1.5, 12, 25) : clamp(dy * 1.8, -65, 65));
      // Use proportional touch thrust to brake and coast, conserving enough
      // fuel for the return now that the restaurant is the only pump.
      const well = level.gravityWell, distance = Math.hypot(well.x - s.x, well.y - s.y);
      const pull = Math.min(well.maxAcceleration, well.strength / distance ** 2);
      const ax = (desiredX - s.vx) * 4 - (well.x - s.x) / distance * pull;
      const ay = (desiredY - s.vy) * 4 - (well.y - s.y) / distance * pull;
      const controls = s.landed !== null ? idle : {
        left: s.gear ? 0 : clamp(-ax / PHYSICS.sideThrust, 0, 1),
        right: s.gear ? 0 : clamp(ax / PHYSICS.sideThrust, 0, 1),
        up: clamp(-ay / PHYSICS.upThrust, 0, 1), down: clamp(ay / PHYSICS.downThrust, 0, 1)
      };
      game.step(dt, controls);
      assert.equal(game.phase, 'playing', `${game.events.at(-1)?.message} heading to ${x},${y}; fuel ${game.fuel}; ship ${JSON.stringify(s)}`);
      if (landId !== null && s.landed === landId && game.dwell + 1e-9 >= game.serviceDelay) return;
      if (landId === null && Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(s.vx) < 3 && Math.abs(s.vy) < 3) return;
    }
    assert.fail(`Navigation timed out at ${JSON.stringify(game.ship)}`);
  }
  navigate(300, 65); navigate(0, 0, 0);
  while (!game.order) game.step(dt, idle);
  assert.equal(game.order.target, target);
  game.step(dt, { ...idle, up: true });
  navigate(365, 130); navigate(365, 395);
  if (level.star) navigate(224, 395);
  navigate(0, 0, target); assert.equal(game.delivered, 1);
  game.step(dt, { ...idle, up: true });
  if (level.star) navigate(224, 395);
  navigate(365, 395);
  if (level.star) navigate(365, 110);
  navigate(0, 0, 0);
  const fuelBefore = game.fuel, bankBefore = game.bank;
  fly(game, 2, { ...idle, refuel: true });
  assert.ok(game.fuel > fuelBefore); assert.ok(game.bank < bankBefore);
  assert.equal(game.lives, 3); assert.ok(game.bank > 0); assert.ok(game.order);
});
