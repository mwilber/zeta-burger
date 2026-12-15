import type { Controls } from './engine.js';

const DEAD_ZONE = .15;
const neutral = (): Controls => ({ left: 0, right: 0, up: 0, down: 0, refuel: false });
const pressed = (pad: Gamepad, button: number) => pad.buttons[button]?.pressed === true;

function axis(value = 0): number {
  if (!Number.isFinite(value) || Math.abs(value) <= DEAD_ZONE) return 0;
  return Math.sign(value) * Math.min(1, (Math.abs(value) - DEAD_ZONE) / (1 - DEAD_ZONE));
}

/** Poll fresh browser snapshots each frame; never retain a live Gamepad object. */
export class GamepadControls {
  private index: number | null = null;
  private id = '';
  private gearHeld = true;
  private menuHeld = true;
  private flightArmed = false;

  constructor(private read: () => readonly (Gamepad | null)[] = () => navigator.getGamepads?.() ?? []) {}

  reset() {
    // Require release after a pause, modal, reconnect, or new game. Held buttons
    // must not toggle gear repeatedly or immediately undo an automatic pause.
    this.gearHeld = this.menuHeld = true;
    this.flightArmed = false;
  }

  poll(enabled = true) {
    let pads: readonly (Gamepad | null)[];
    try { pads = this.read(); }
    catch { pads = []; } // Unsupported or blocked by the browser's permissions policy.
    const connected = pads.filter((pad): pad is Gamepad => pad !== null && pad.connected);
    const previous = connected.find(pad => pad.index === this.index && pad.id === this.id);
    const pad = previous ?? connected[0];
    const disconnected = this.index !== null && !previous;
    if (!previous) this.reset();
    this.index = pad?.index ?? null;
    this.id = pad?.id ?? '';
    const result = { controls: neutral(), gear: false, menu: false, disconnected, name: this.id };
    if (!pad || !enabled) { this.reset(); return result; }

    const standard = pad.mapping === 'standard';
    const x = axis(pad.axes[0]), y = axis(pad.axes[1]);
    const input: Controls = {
      left: Math.max(0, -x, standard && pressed(pad, 14) ? 1 : 0),
      right: Math.max(0, x, standard && pressed(pad, 15) ? 1 : 0),
      up: Math.max(0, -y, standard && pressed(pad, 12) ? 1 : 0),
      down: Math.max(0, y, standard && pressed(pad, 13) ? 1 : 0),
      refuel: pressed(pad, 1)
    };
    const gear = pressed(pad, 0), menu = pressed(pad, standard ? 9 : 2);
    result.gear = gear && !this.gearHeld;
    result.menu = menu && !this.menuHeld;
    this.gearHeld = gear; this.menuHeld = menu;
    if (!input.left && !input.right && !input.up && !input.down && !input.refuel) this.flightArmed = true;
    if (this.flightArmed) result.controls = input;
    return result;
  }
}
