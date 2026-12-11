import { START_DELAY } from './engine.js';
import type { Level } from './levels.js';

const SVG = 'http://www.w3.org/2000/svg';
const set = (node: Element, values: Record<string, string | number>) => {
  for (const [key, value] of Object.entries(values)) node.setAttribute(key, String(value));
};

/** A shared space flight, driven by countdown time so pause and restart stay in sync. */
export class LevelIntro {
  private content: SVGGElement;
  private ship: SVGGElement;
  private progress: SVGPathElement;
  private streaks: { node: SVGPathElement; angle: number; phase: number; speed: number }[];

  constructor(readonly root: SVGGElement, saucer: SVGGElement, level: Level) {
    this.content = root.querySelector<SVGGElement>('[data-warp-content]')!;
    this.ship = root.querySelector<SVGGElement>('[data-warp-ship]')!;
    this.progress = root.querySelector<SVGPathElement>('[data-warp-progress]')!;
    this.ship.append(saucer);
    root.setAttribute('data-level-intro', '');
    root.setAttribute('role', 'img');
    this.setLevel(level);
    const stars = root.querySelector('[data-warp-stars]')!;
    this.streaks = Array.from({ length: 100 }, (_, i) => {
      const node = document.createElementNS(SVG, 'path');
      set(node, { stroke: i % 5 === 0 ? '#bdf77d' : i % 3 === 0 ? '#7cbbff' : '#dbeaff', 'stroke-width': i % 4 === 0 ? 2 : 1 });
      stars.append(node);
      return { node, angle: i * 2.399963, phase: (i * .618034) % 1, speed: .38 + (i % 7) * .045 };
    });
  }

  setLevel(level: Level) {
    this.root.setAttribute('aria-label', `Warping to level ${level.number}: ${level.name}`);
    this.root.querySelector('[data-warp-number]')!.textContent = `LEVEL ${level.number}`;
    const title = this.root.querySelector('[data-warp-title]')!;
    title.textContent = level.name.toUpperCase();
    // Draft level names can be longer than the built-in names.
    set(title, { 'font-size': Math.min(62, 1500 / Math.max(1, level.name.length)) });
  }

  draw(remaining: number, reducedMotion: boolean) {
    const elapsed = Math.max(0, Math.min(START_DELAY, START_DELAY - remaining));
    const fade = Math.min(1, elapsed / .3, remaining / .3);
    set(this.content, { opacity: Math.max(0, fade) });
    set(this.progress, { 'stroke-dashoffset': 1 - elapsed / START_DELAY });
    for (const streak of this.streaks) {
      const depth = reducedMotion ? streak.phase : (streak.phase + elapsed * streak.speed) % 1;
      const radius = 35 + depth * depth * 920;
      const tail = Math.max(25, radius - (reducedMotion ? 2 : 8 + depth * depth * 145));
      const x = Math.cos(streak.angle), y = Math.sin(streak.angle) * .72;
      set(streak.node, {
        d: `M${640 + x * tail} ${420 + y * tail}L${640 + x * radius} ${420 + y * radius}`,
        opacity: Math.min(1, depth * 3) * .75
      });
    }
    const arrival = Math.min(1, elapsed / .8), departure = Math.max(0, (elapsed - 4.4) / .6);
    const scale = reducedMotion ? 3.8 : (.3 + 3.5 * (1 - (1 - arrival) ** 3)) * (1 - departure * .9);
    const bob = reducedMotion ? 0 : Math.sin(elapsed * 3) * 6;
    const tilt = reducedMotion ? 0 : -8 + Math.sin(elapsed * 1.8) * 4;
    set(this.ship, { transform: `translate(640 ${440 + bob - departure * 90}) rotate(${tilt}) scale(${scale})` });
  }
}
