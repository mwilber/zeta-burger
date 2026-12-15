import test from 'node:test';
import assert from 'node:assert/strict';
import { GamepadControls } from '../dist/src/gamepad-controls.js';
import { Game, START_DELAY, PHYSICS, FUEL } from '../dist/src/engine.js';
import { LEVELS } from '../dist/src/levels.js';

const neutral = { left: 0, right: 0, up: 0, down: 0, refuel: false };
function pad(overrides = {}) {
  return { id: 'USB joystick', index: 0, connected: true, mapping: '', axes: [0, 0],
    buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })), ...overrides };
}
function fixture(overrides) {
  const device = pad(overrides);
  let devices = [device];
  const joystick = new GamepadControls(() => devices);
  joystick.poll();
  return { device, joystick, setDevices: value => { devices = value; } };
}

test('polls current snapshots, applies a dead zone, and supplies proportional cardinal and diagonal thrust', () => {
  const { joystick, device, setDevices } = fixture();
  device.axes = [.15, -.1];
  assert.deepEqual(joystick.poll().controls, neutral);
  for (const [axes, direction] of [[[1, 0], 'right'], [[-1, 0], 'left'], [[0, -1], 'up'], [[0, 1], 'down']]) {
    setDevices([pad({ axes })]);
    assert.deepEqual(joystick.poll().controls, { ...neutral, [direction]: 1 });
  }
  setDevices([pad({ axes: [.575, -.575] })]);
  const input = joystick.poll().controls;
  assert.ok(Math.abs(input.right - .5) < 1e-9);
  assert.ok(Math.abs(input.up - .5) < 1e-9);
  setDevices([pad({ axes: [NaN, Infinity] })]);
  assert.deepEqual(joystick.poll().controls, neutral);
});

test('generic joystick buttons toggle gear and menu once per press; fuel lasts only while held', () => {
  const { joystick, device } = fixture();
  device.buttons[0].pressed = device.buttons[1].pressed = device.buttons[2].pressed = true;
  const first = joystick.poll();
  assert.equal(first.gear, true); assert.equal(first.menu, true); assert.equal(first.controls.refuel, true);
  const held = joystick.poll();
  assert.equal(held.gear, false); assert.equal(held.menu, false); assert.equal(held.controls.refuel, true);
  device.buttons.forEach(button => { button.pressed = false; }); joystick.poll();
  device.buttons[0].pressed = true;
  assert.equal(joystick.poll().gear, true);
  assert.equal(joystick.poll().controls.refuel, false);
});

test('standard controllers use the left stick, D-pad, face buttons, and Start instead of the third face button', () => {
  const { joystick, device } = fixture({ mapping: 'standard' });
  for (const [button, direction] of [[12, 'up'], [13, 'down'], [14, 'left'], [15, 'right']]) {
    device.buttons[button].pressed = true;
    assert.equal(joystick.poll().controls[direction], 1);
    device.buttons[button].pressed = false;
  }
  device.buttons[2].pressed = true;
  assert.equal(joystick.poll().menu, false);
  device.buttons[9].pressed = true;
  assert.equal(joystick.poll().menu, true);
  device.buttons[0].pressed = device.buttons[1].pressed = true;
  const result = joystick.poll();
  assert.equal(result.gear, true); assert.equal(result.controls.refuel, true);
});

test('reset, focus loss, and modal blocking require neutral flight controls and new button presses', () => {
  for (const reset of [joystick => joystick.reset(), joystick => joystick.poll(false)]) {
    const { joystick, device } = fixture();
    device.axes = [1, 0];
    device.buttons[0].pressed = device.buttons[1].pressed = device.buttons[2].pressed = true;
    joystick.poll(); reset(joystick);
    const held = joystick.poll();
    assert.deepEqual(held.controls, neutral); assert.equal(held.gear, false); assert.equal(held.menu, false);
    device.axes = [0, 0]; device.buttons.forEach(button => { button.pressed = false; }); joystick.poll();
    device.axes = [-1, 0]; device.buttons[2].pressed = true;
    assert.equal(joystick.poll().controls.left, 1);
    // Menu is a fresh edge, not a repeat caused by the reset.
    device.buttons[2].pressed = false; joystick.poll(); device.buttons[2].pressed = true;
    assert.equal(joystick.poll().menu, true);
  }
});

test('hot-plug, sparse slots, disconnect, replacement, and multiple devices never retain stale input', () => {
  const { joystick, device, setDevices } = fixture({ index: 2 });
  device.axes = [1, 0]; assert.equal(joystick.poll().controls.right, 1);
  const other = pad({ id: 'Other controller', axes: [-1, 0] });
  setDevices([other, null, device]);
  assert.equal(joystick.poll().controls.right, 1); // Keep the active device.
  device.connected = false;
  const switched = joystick.poll();
  assert.equal(switched.disconnected, true); assert.deepEqual(switched.controls, neutral);
  other.axes = [0, 0]; joystick.poll(); other.axes = [-1, 0];
  assert.equal(joystick.poll().controls.left, 1);
  setDevices([]);
  assert.equal(joystick.poll().disconnected, true);
  assert.equal(joystick.poll().disconnected, false);
  setDevices([pad({ buttons: [{ pressed: true }], axes: [1, 0] })]);
  const reconnected = joystick.poll();
  assert.deepEqual(reconnected.controls, neutral); assert.equal(reconnected.gear, false);
});

test('missing axes/buttons, unsupported APIs, and browser policy errors return neutral controls', () => {
  for (const read of [() => [], () => [null], () => [pad({ axes: [], buttons: [] })], () => { throw new DOMException('Blocked', 'SecurityError'); }]) {
    assert.deepEqual(new GamepadControls(read).poll().controls, neutral);
  }
  assert.deepEqual(new GamepadControls().poll().controls, neutral);
});

test('analog thrust scales actual acceleration and fuel consumption in the engine', () => {
  const { joystick, device } = fixture();
  device.axes = [.575, -.575];
  const level = LEVELS.find(level => level.id === 'luna'), game = new Game(() => .5, level);
  game.start(); game.step(START_DELAY, neutral);
  game.ship = { x: 410, y: 360, vx: 0, vy: 0, gear: false, landed: null };
  const dt = 1 / 120;
  game.step(dt, joystick.poll().controls);
  assert.ok(Math.abs(game.ship.vx - PHYSICS.sideThrust * .5 * dt) < 1e-9);
  assert.ok(Math.abs(game.ship.vy - (level.gravity - PHYSICS.upThrust * .5) * dt) < 1e-9);
  assert.ok(Math.abs(game.fuel - (100 - (FUEL.upRate + FUEL.sideRate) * .5 * dt)) < 1e-9);
});
