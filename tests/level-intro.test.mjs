import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, START_DELAY } from '../dist/src/engine.js';
import { LevelIntro } from '../dist/src/level-intro.js';
import { Renderer } from '../dist/src/renderer.js';
import { LEVELS, levelAssetNames, levelAssetPath } from '../dist/src/levels.js';
import { node } from './svg-fixture.mjs';

const idle = { up: false, down: false, left: false, right: false };
function introFixture(t, level = LEVELS[0]) {
  const previous = globalThis.document;
  globalThis.document = { createElementNS: () => node() };
  t.after(() => { if (previous === undefined) delete globalThis.document; else globalThis.document = previous; });
  const root = node(), ship = node();
  const intro = new LevelIntro(root, ship, level);
  return { intro, root, ship };
}

test('every level shares a five-second intro with gameplay, hazards, and order clocks frozen', () => {
  assert.equal(START_DELAY, 5);
  for (const level of LEVELS) {
    const game = new Game(() => .5, level); game.start();
    assert.ok(levelAssetNames(level).includes('warp-intro'));
    assert.equal(levelAssetPath('warp-intro', level), './assets/warp-intro.svg');
    const snapshot = JSON.stringify({ ship: game.ship, fuel: game.fuel, orders: game.orders, seekers: game.seekers, pads: game.pads });
    for (let i = 0; i < 599; i++) {
      game.step(1 / 120, { ...idle, up: true });
      game.toggleGear();
      assert.ok(game.introActive, level.name);
      assert.equal(game.time, 0);
      assert.equal(JSON.stringify({ ship: game.ship, fuel: game.fuel, orders: game.orders, seekers: game.seekers, pads: game.pads }), snapshot);
      assert.deepEqual([game.boulders, game.lightning, game.fallingObstacles], [[], [], []]);
    }
    game.step(1 / 120, idle);
    assert.equal(game.phase, 'playing'); assert.equal(game.introActive, false); assert.equal(game.time, 0);
  }
});

test('pause keeps the warp visible and frozen; restart and level progression reset it; design skips it', () => {
  const game = new Game(() => .5); game.start(); game.step(2, idle);
  game.pause(); game.step(10, idle);
  assert.ok(game.introActive); assert.equal(game.countdownTime, 3);
  game.pause(); game.step(3, idle); assert.equal(game.phase, 'playing');
  game.bank = 12; game.finish('delivered');
  game.start('normal', LEVELS[1], { carryBank: true });
  assert.ok(game.introActive); assert.equal(game.countdownTime, 5); assert.equal(game.bank, 12);
  game.step(1, idle); game.start(); assert.equal(game.countdownTime, 5);
  game.start('normal', game.level, { designMode: true }); assert.equal(game.introActive, false); assert.equal(game.phase, 'idle');
  game.start('normal', game.level, { editing: true }); assert.equal(game.introActive, false);
});

test('warp art animates the shared player saucer and stars under the selected level name', t => {
  const { intro, root, ship } = introFixture(t);
  const content = root.querySelector('[data-warp-content]'), title = root.querySelector('[data-warp-title]');
  const saucer = root.querySelector('[data-warp-ship]'), stars = root.querySelector('[data-warp-stars]');
  assert.equal(ship.parentElement, saucer);
  assert.equal(stars.children.length, 420);
  for (const level of LEVELS) {
    intro.setLevel(level);
    assert.equal(title.textContent, level.name.toUpperCase());
    assert.equal(root.getAttribute('aria-label'), `Warping to ${level.name}. ${level.theme}`);
    const lines = root.querySelector('[data-warp-theme]').children.map(span => span.textContent);
    assert.equal(lines.join(' '), level.theme);
    assert.ok(lines.length <= 2 && lines.every(line => line.length <= 64), `${level.name} fits the callout`);
  }
  intro.draw(5, false); assert.equal(content.getAttribute('opacity'), '0');
  intro.draw(4, false); assert.equal(content.getAttribute('opacity'), '1');
  const firstShip = saucer.getAttribute('transform'), firstStar = stars.children[0].getAttribute('d');
  intro.draw(2.5, false);
  assert.notEqual(saucer.getAttribute('transform'), firstShip); assert.notEqual(stars.children[0].getAttribute('d'), firstStar);
  assert.equal(root.querySelector('[data-warp-progress]').getAttribute('stroke-dashoffset'), '0.5');
  const paused = JSON.stringify([saucer.getAttribute('transform'), stars.children.map(star => star.getAttribute('d'))]);
  intro.draw(2.5, false);
  assert.equal(JSON.stringify([saucer.getAttribute('transform'), stars.children.map(star => star.getAttribute('d'))]), paused);
  intro.draw(.1, false); assert.ok(Number(content.getAttribute('opacity')) < .34);
  intro.draw(5, false); assert.equal(content.getAttribute('opacity'), '0');
});

test('reduced motion holds the saucer and stars still while preserving the five-second title card', t => {
  const { intro, root } = introFixture(t);
  intro.draw(4, true);
  const ship = root.querySelector('[data-warp-ship]'), stars = root.querySelector('[data-warp-stars]');
  const before = [ship.getAttribute('transform'), ...stars.children.map(star => star.getAttribute('d'))];
  intro.draw(1, true);
  assert.deepEqual([ship.getAttribute('transform'), ...stars.children.map(star => star.getAttribute('d'))], before);
  assert.equal(root.querySelector('[data-warp-content]').getAttribute('opacity'), '1');
});

test('renderer shows only the warp during countdown and while that countdown is paused', () => {
  const game = new Game(() => .5); game.start();
  const renderer = Object.create(Renderer.prototype);
  renderer.level = game.level; renderer.loaded = true;
  renderer.scene = node(); renderer.introLayer = node(); renderer.reducedMotion = false;
  const drawn = [];
  renderer.intro = { draw: (...args) => drawn.push(args) };
  renderer.draw(game, idle, .1, 100);
  assert.equal(renderer.scene.style.display, 'none'); assert.equal(renderer.introLayer.style.display, '');
  assert.deepEqual(drawn, [[5, false]]);
  game.step(2, idle); game.pause();
  renderer.draw(game, idle, 0, 1000);
  assert.deepEqual(drawn[1], [3, false]);
  // Supply the normal scene nodes to verify the handoff back to gameplay too.
  renderer.stars = []; renderer.stations = []; renderer.pads = game.level.pads;
  renderer.waiting = node(); renderer.crash = node();
  for (const method of ['saucer', 'renderFallingObstacles', 'renderBoulders', 'renderSeekers', 'renderStorm', 'update', 'renderParticles']) renderer[method] = () => {};
  game.pause(); game.step(3, idle);
  renderer.draw(game, idle, 0, 1000);
  assert.equal(renderer.scene.style.display, ''); assert.equal(renderer.introLayer.style.display, 'none');
  assert.equal(drawn.length, 2, 'the intro stops drawing once flight begins');
  game.start('normal', game.level, { designMode: true });
  renderer.draw(game, idle, 0, 1000);
  assert.equal(renderer.scene.style.display, ''); assert.equal(renderer.introLayer.style.display, 'none');
});
