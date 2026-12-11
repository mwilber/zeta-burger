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
  private streaks: { node: SVGPathElement; x: number; y: number; phase: number; speed: number }[];

  constructor(readonly root: SVGGElement, saucer: SVGGElement, level: Level) {
    this.content = root.querySelector<SVGGElement>('[data-warp-content]')!;
    this.ship = root.querySelector<SVGGElement>('[data-warp-ship]')!;
    this.progress = root.querySelector<SVGPathElement>('[data-warp-progress]')!;
    this.ship.append(saucer);
    root.setAttribute('data-level-intro', '');
    root.setAttribute('role', 'img');
    this.setLevel(level);
    const stars = root.querySelector('[data-warp-stars]')!;
    let seed = 4827;
    const random = () => { seed = seed * 16807 % 2147483647; return seed / 2147483647; };
    const colors = ['#dbeaff', '#dbeaff', '#dbeaff', '#b5d78b', '#8ab8f3', '#f2d9ac', '#a9e8dd'];
    this.streaks = Array.from({ length: 420 }, () => {
      const node = document.createElementNS(SVG, 'path');
      set(node, { stroke: colors[Math.floor(random() * colors.length)] });
      stars.append(node);
      // Independent positions and depths avoid the rotating arms of a spiral distribution.
      return { node, x: (random() - .5) * 2560, y: (random() - .5) * 1520, phase: random(), speed: 1.8 + random() * .6 };
    });
  }

  setLevel(level: Level) {
    this.root.setAttribute('aria-label', `Warping to ${level.name}. ${level.theme}`);
    const title = this.root.querySelector('[data-warp-title]')!;
    title.textContent = level.name.toUpperCase();
    // Draft level names can be longer than the built-in names.
    set(title, { 'font-size': Math.min(62, 1500 / Math.max(1, level.name.length)) });
    const lines = [''];
    for (const word of level.theme.trim().split(/\s+/)) {
      const index = lines.length - 1;
      const next = lines[index] ? `${lines[index]} ${word}` : word;
      if (next.length > 64 && lines[index]) lines.push(word);
      else lines[index] = next;
    }
    this.root.querySelector('[data-warp-theme]')!.replaceChildren(...lines.map((line, index) => {
      const span = document.createElementNS(SVG, 'tspan');
      set(span, { x: 240, dy: index ? 28 : 0 });
      span.textContent = line;
      return span;
    }));
  }

  draw(remaining: number, reducedMotion: boolean) {
    const elapsed = Math.max(0, Math.min(START_DELAY, START_DELAY - remaining));
    const fade = Math.min(1, elapsed / .3, remaining / .3);
    set(this.content, { opacity: Math.max(0, fade) });
    set(this.progress, { 'stroke-dashoffset': 1 - elapsed / START_DELAY });
    for (const streak of this.streaks) {
      // Move toward the camera in depth. Perspective makes each star accelerate
      // straight past the viewer; the tail is its position a moment earlier.
      const travel = streak.phase * 5 - (reducedMotion ? 0 : elapsed * streak.speed);
      const depth = .15 + ((travel % 5) + 5) % 5;
      const x = streak.x / depth, y = streak.y / depth;
      const tailScale = reducedMotion ? Math.max(0, 1 - 2 / Math.max(1, Math.hypot(x, y))) : depth / (depth + streak.speed * .16);
      set(streak.node, {
        d: `M${640 + x * tailScale} ${420 + y * tailScale}L${640 + x} ${420 + y}`,
        opacity: Math.min(.85, (5.15 - depth) * .45),
        'stroke-width': Math.min(1.8, .45 + .7 / depth)
      });
    }
    const arrival = Math.min(1, elapsed / .8), departure = Math.max(0, (elapsed - 4.4) / .6);
    const scale = reducedMotion ? 3.8 : (.3 + 3.5 * (1 - (1 - arrival) ** 3)) * (1 - departure * .9);
    const bob = reducedMotion ? 0 : Math.sin(elapsed * 3) * 6;
    const tilt = reducedMotion ? 0 : -8 + Math.sin(elapsed * 1.8) * 4;
    set(this.ship, { transform: `translate(640 ${440 + bob - departure * 90}) rotate(${tilt}) scale(${scale})` });
  }
}
