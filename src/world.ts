import { terrainSolids } from './terrain.js';
import { LEVEL_CONFIG } from './level-config.js';
import type { LevelConfig, PadConfig, StructureConfig } from './level-config.js';
export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 760;
export interface Point { x: number; y: number }
export interface Pad { id: number; name: string; x: number; y: number; width: number; color: string; motion?: PadConfig['motion']; island: Point[]; building?: { x: number; y: number; width: number; height: number; kind: string } }
// Island artboards include ten units of transparent space below the 73-unit base.
export const islandArtHeight = (depth = 73) => depth * 83 / 73;
export function createPad(config: PadConfig): Pad {
  const { id, name, x, y, width, color, island, building } = config;
  const ix = x + (island?.x ?? 0), iw = island?.width ?? 0;
  const depth = island?.depth ?? 73, top = y + 10;
  const outline = island ? [
    { x: ix, y: top }, { x: ix + iw, y: top },
    { x: ix + iw - 18, y: top + 33 * depth / 73 },
    { x: ix + iw * .62, y: top + depth },
    { x: ix + iw * .3, y: top + 54 * depth / 73 },
    { x: ix + 15, y: top + 29 * depth / 73 }
  ] : [];
  return { id, name, x, y, width, color, motion: config.motion, island: outline,
    building: building && { x: x + building.x, y: y - building.height, width: building.width, height: building.height + 10, kind: building.kind } };
}
type Current = LevelConfig['current'];
/** Integrate the same reversing flow for stations, fish, and water particles. */
export function currentOffset(current: Current, time: number): number {
  if (!current) return 0;
  const rate = Math.PI * 2 / current.period;
  return Math.sin(time * rate) * current.speed / rate;
}
export function currentVelocity(current: Current, time: number): number {
  return current ? Math.cos(time * Math.PI * 2 / current.period) * current.speed : 0;
}
/** Move the whole station, keeping artwork and all collision shapes together. */
export function padOffset(pad: Pad, time: number, current?: Current): Point {
  const drift = currentOffset(current, time);
  if (!pad.motion || 'vx' in pad.motion) return { x: drift, y: 0 };
  const phase = pad.motion.phase ?? 0;
  const angle = phase + time * Math.PI * 2 / pad.motion.period;
  return { x: drift + (Math.sin(angle) - Math.sin(phase)) * pad.motion.x, y: (Math.cos(angle) - Math.cos(phase)) * pad.motion.y };
}
export function padVelocity(pad: Pad, time: number, current?: Current): Point {
  const drift = currentVelocity(current, time);
  if (!pad.motion) return { x: drift, y: 0 };
  if ('vx' in pad.motion) return { x: pad.motion.vx, y: pad.motion.vy };
  const rate = Math.PI * 2 / pad.motion.period, angle = (pad.motion.phase ?? 0) + time * rate;
  return { x: drift + Math.cos(angle) * pad.motion.x * rate, y: -Math.sin(angle) * pad.motion.y * rate };
}
export function padAtTime(pad: Pad, time: number, current?: Current): Pad {
  if (!pad.motion && !current) return pad;
  return translatePad(pad, padOffset(pad, time, current));
}
export function translatePad(pad: Pad, offset: Point): Pad {
  return { ...pad, x: pad.x + offset.x, y: pad.y + offset.y,
    island: pad.island.map(p => ({ x: p.x + offset.x, y: p.y + offset.y })),
    building: pad.building && { ...pad.building, x: pad.building.x + offset.x, y: pad.building.y + offset.y } };
}
// Default-level exports retained for physics and route consumers.
export const PADS: Pad[] = LEVEL_CONFIG[0].pads.map(createPad);
export interface Solid { points: Point[]; kind: 'pad' | 'island' | 'building' | 'structure'; padId: number | null; structureId?: string }
export function rectangle(x: number, y: number, w: number, h: number): Point[] {
  return [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];
}
export function createSolids(pads: Pad[], structures: StructureConfig[] = [], terrain?: LevelConfig['terrain']): Solid[] { return [...terrainSolids(terrain), ...pads.flatMap(pad => [
  { points: rectangle(pad.x, pad.y, pad.width, 10), kind: 'pad' as const, padId: pad.id },
  ...(pad.island.length ? [{ points: pad.island, kind: 'island' as const, padId: pad.id }] : []),
  ...(pad.building ? [{ points: rectangle(pad.building.x, pad.building.y, pad.building.width, pad.building.height), kind: 'building' as const, padId: pad.id }] : [])
]), ...structures.map(structure => ({ points: structure.outline
  ? structure.outline.map(p => ({ x: structure.x + p.x, y: structure.y + p.y }))
  : rectangle(structure.x, structure.y, structure.width, structure.height), kind: 'structure' as const, padId: null, structureId: structure.id }))]; }
export const SOLIDS = createSolids(PADS, LEVEL_CONFIG[0].structures, LEVEL_CONFIG[0].terrain);
/** Continuous SAT: earliest contact in [0, 1] for two moving convex polygons. */
export function sweepContact(a: Point[], b: Point[], deltaA: Point, deltaB: Point = { x: 0, y: 0 }): number | null {
  let entry = 0, exit = 1;
  for (const polygon of [a, b]) {
    for (let i = 0; i < polygon.length; i++) {
      const p = polygon[i], q = polygon[(i + 1) % polygon.length];
      const ax = -(q.y - p.y), ay = q.x - p.x;
      if (ax === 0 && ay === 0) continue;
      const ap = a.map(v => v.x * ax + v.y * ay), bp = b.map(v => v.x * ax + v.y * ay);
      const amin = Math.min(...ap), amax = Math.max(...ap), bmin = Math.min(...bp), bmax = Math.max(...bp);
      const velocity = (deltaA.x - deltaB.x) * ax + (deltaA.y - deltaB.y) * ay;
      if (velocity === 0) { if (amax < bmin || bmax < amin) return null; }
      else {
        const t1 = (bmin - amax) / velocity, t2 = (bmax - amin) / velocity;
        entry = Math.max(entry, Math.min(t1, t2)); exit = Math.min(exit, Math.max(t1, t2));
        if (entry > exit) return null;
      }
    }
  }
  return entry;
}
// Convex polygon SAT. The visible terrain silhouette is also its collision shape.
export function intersects(a: Point[], b: Point[]): boolean {
  for (const polygon of [a, b]) {
    for (let i = 0; i < polygon.length; i++) {
      const p = polygon[i], q = polygon[(i + 1) % polygon.length];
      const ax = -(q.y - p.y), ay = q.x - p.x;
      let amin = Infinity, amax = -Infinity, bmin = Infinity, bmax = -Infinity;
      for (const v of a) { const d = v.x * ax + v.y * ay; amin = Math.min(amin, d); amax = Math.max(amax, d); }
      for (const v of b) { const d = v.x * ax + v.y * ay; bmin = Math.min(bmin, d); bmax = Math.max(bmax, d); }
      if (amax <= bmin || bmax <= amin) return false;
    }
  }
  return true;
}
