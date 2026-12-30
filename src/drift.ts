import { createSolids, translatePad, WORLD_HEIGHT, WORLD_WIDTH } from './world.js';
import type { Pad, Point } from './world.js';

type Drifter = Pad & { motion: { vx: number; vy: number } };
export function drifts(pad: Pad): pad is Drifter {
  return !!pad.motion && 'vx' in pad.motion;
}

// Shortest separating vector for two convex parts, pointing from b toward a.
function separation(a: Point[], b: Point[]): Point | undefined {
  let depth = Infinity, normal;
  for (const shape of [a, b]) for (let i = 0; i < shape.length; i++) {
    const p = shape[i], q = shape[(i + 1) % shape.length];
    const length = Math.hypot(p.x - q.x, p.y - q.y);
    const x = (p.y - q.y) / length, y = (q.x - p.x) / length;
    const project = (v: Point) => v.x * x + v.y * y;
    const u = a.map(project), v = b.map(project);
    const forward = Math.max(...v) - Math.min(...u), back = Math.max(...u) - Math.min(...v);
    if (forward <= 0 || back <= 0) return;
    if (Math.min(forward, back) < depth) {
      depth = Math.min(forward, back);
      // A subpixel gap keeps roundoff from retriggering contact on angled faces.
      const signed = (forward < back ? 1 : -1) * (depth + 1e-8);
      normal = { x: x * signed, y: y * signed };
    }
  }
  return normal;
}

function advance(pad: Drifter, x: number, y: number, vx: number, vy: number): Drifter {
  return { ...translatePad(pad, { x, y }), motion: { vx, vy } };
}

function confine(pad: Drifter): Drifter {
  const vertices = createSolids([pad]).flatMap(s => s.points);
  const xs = vertices.map(p => p.x), ys = vertices.map(p => p.y);
  const x = Math.max(0, -Math.min(...xs)) + Math.min(0, WORLD_WIDTH - Math.max(...xs));
  const y = Math.max(0, -Math.min(...ys)) + Math.min(0, WORLD_HEIGHT - 12 - Math.max(...ys));
  const { vx, vy } = pad.motion;
  if (!x && !y) return pad;
  return advance(pad, x, y, x * vx < 0 ? -vx : vx, y * vy < 0 ? -vy : vy);
}

// At 120 Hz a station moves less than a tenth of a unit per step. Resolve
// contacts on actual hulls, exchanging only the normal component of velocity.
export function driftStations(pads: Pad[], dt: number): Pad[] {
  const next = pads.map(p => drifts(p)
    ? advance(p, p.motion.vx * dt, p.motion.vy * dt, p.motion.vx, p.motion.vy) : p);
  for (let i = 0; i < next.length; i++) for (let j = i + 1; j < next.length; j++) {
    const a = next[i], b = next[j];
    if (!drifts(a) || !drifts(b)) continue;
    const partsA = createSolids([a]), partsB = createSolids([b]);
    let contact: Point | undefined;
    for (const u of partsA) for (const v of partsB) {
      const d = separation(u.points, v.points);
      if (d && (!contact || Math.hypot(d.x, d.y) > Math.hypot(contact.x, contact.y))) contact = d;
    }
    if (!contact) continue;
    const { x, y } = contact;
    const va = a.motion, vb = b.motion;
    const impulse = Math.min(0, ((va.vx - vb.vx) * x + (va.vy - vb.vy) * y) / (x * x + y * y));
    next[i] = advance(a, x / 2, y / 2, va.vx - impulse * x, va.vy - impulse * y);
    next[j] = advance(b, -x / 2, -y / 2, vb.vx + impulse * x, vb.vy + impulse * y);
  }
  return next.map(pad => drifts(pad) ? confine(pad) : pad);
}
