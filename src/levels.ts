import { createPad, createSolids } from './world.js';
import { LEVEL_CONFIG } from './level-config.js';
import type { LevelConfig } from './level-config.js';
import type { Pad, Solid, Point } from './world.js';

export const SKILLS = {
  casual: { name: 'Side Gig', orders: 4, arrivalMin: 12, arrivalMax: 22, tipRate: .06 },
  normal: { name: 'Full Time', orders: 6, arrivalMin: 8, arrivalMax: 16, tipRate: .08 },
  expert: { name: 'Lifer', orders: 6, arrivalMin: 5, arrivalMax: 10, tipRate: .12 },
  tester: { name: 'Tester', orders: 1, arrivalMin: 8, arrivalMax: 16, tipRate: .08 }
} as const;
export type Skill = keyof typeof SKILLS;
export interface Level {
  number: number;
  id: string;
  name: string;
  skillLevel: LevelConfig['skillLevel'];
  theme: string;
  assets?: LevelConfig['assets'];
  gravity: number;
  current?: LevelConfig['current'];
  storm?: LevelConfig['storm'];
  blackHole?: LevelConfig['blackHole'];
  star?: LevelConfig['star'];
  gravityWell?: LevelConfig['star'];
  thrustScale?: number;
  padCount: number;
  pads: Pad[];
  solids: Solid[];
  start: Point;
  restaurant: number;
  refueling?: LevelConfig['refueling'];
  fallingObstacleLimit: number;
  fallingObstacleConfig?: LevelConfig['fallingObstacleConfig'];
  boulders?: LevelConfig['boulders'];
  seekerCount: number;
  terrain?: LevelConfig['terrain'];
  structures: NonNullable<LevelConfig['structures']>;
  destinations: number[];
}
export function createLevel(config: LevelConfig, options: { editing?: boolean } = {}): Level {
  const fail = (message: string): never => { throw new Error(`Level ${config.number}: ${message}`); };
  if (!Number.isInteger(config.number) || config.number < 1) fail('number must be a positive integer');
  if (![1, 2, 3].includes(config.skillLevel)) fail('skillLevel must be 1, 2, or 3');
  if (!Number.isFinite(config.gravity) || config.gravity < 0) fail('gravity must be a finite nonnegative number');
  if (config.current && (![config.current.speed, config.current.period, config.current.drag].every(Number.isFinite)
    || config.current.speed < 0 || config.current.period <= 0 || config.current.drag <= 0)) fail('invalid current');
  if (config.storm && (![config.storm.windSpeed, config.storm.gustDuration, config.storm.drag, config.storm.rainCount].every(Number.isFinite)
    || config.storm.windSpeed <= 0 || config.storm.gustDuration <= 0 || config.storm.drag <= 0
    || !Number.isInteger(config.storm.rainCount) || config.storm.rainCount < 0 || config.storm.rainCount > 2000
    || (config.storm.lightning !== undefined && typeof config.storm.lightning !== 'boolean')
    || (config.storm.precipitation !== undefined && !['rain', 'sleet'].includes(config.storm.precipitation)))) fail('invalid storm');
  if (config.blackHole && config.star) fail('configure only one gravity well');
  for (const kind of ['blackHole', 'star'] as const) {
    const hole = config[kind];
    if (!hole) continue;
    if (![hole.x, hole.y, hole.radius, hole.strength, hole.maxAcceleration].every(Number.isFinite)
      || hole.radius <= 0 || hole.strength <= 0 || hole.maxAcceleration <= 0) fail(`invalid ${kind}`);
  }
  if (config.thrustScale !== undefined && (!Number.isFinite(config.thrustScale) || config.thrustScale < 0)) fail('thrustScale must be a finite nonnegative number');
  if (!Number.isInteger(config.fallingObstacleLimit) || config.fallingObstacleLimit < 0) fail('fallingObstacleLimit must be a nonnegative integer');
  const falling = config.fallingObstacleConfig;
  if (falling && (![falling.speedMin, falling.speedMax, falling.radiusMin, falling.radiusMax].every(Number.isFinite)
    || falling.speedMin <= 0 || falling.speedMax < falling.speedMin
    || falling.radiusMin <= 0 || falling.radiusMax < falling.radiusMin)) fail('invalid fallingObstacleConfig');
  if (!Number.isInteger(config.seekerCount) || config.seekerCount < 0) fail('seekerCount must be a nonnegative integer');
  if (config.boulders) {
    const { spawnIntervalMin = 1, spawnIntervalMax } = config.boulders;
    if (!Number.isFinite(spawnIntervalMin) || spawnIntervalMin < 1) fail('boulders.spawnIntervalMin must be finite and at least 1 second');
    if (!Number.isFinite(spawnIntervalMax) || spawnIntervalMax < spawnIntervalMin) fail('boulders.spawnIntervalMax must be finite and at least spawnIntervalMin');
  }
  if (config.refueling && Object.values(config.refueling).some(value => !Number.isFinite(value) || value <= 0)) fail('refueling values must be finite and positive');
  const ids = new Set<number>();
  for (const pad of config.pads) {
    if (!Number.isInteger(pad.id) || pad.id < 0 || ids.has(pad.id)) fail('pad IDs must be unique nonnegative integers');
    ids.add(pad.id);
    if (![pad.x, pad.y, pad.width].every(Number.isFinite)
      || pad.width < 38 || (pad.building && (![pad.building.x, pad.building.width, pad.building.height].every(Number.isFinite)
        || pad.building.width <= 0 || pad.building.height <= 0))
      || (pad.island && (![pad.island.x, pad.island.width].every(Number.isFinite) || pad.island.width <= 18
        || !Number.isFinite(pad.island.depth ?? 73) || (pad.island.depth ?? 73) <= 0))) fail(`invalid geometry for pad ${pad.id}`);
    if (pad.building && !/^[a-z][a-z0-9-]*$/.test(pad.building.kind)) fail(`invalid building asset name for pad ${pad.id}`);
    const motion = pad.motion;
    if (motion && ('vx' in motion ? ![motion.vx, motion.vy].every(Number.isFinite)
      : ![motion.x, motion.y, motion.period, motion.phase ?? 0].every(Number.isFinite)
        || motion.x < 0 || motion.y < 0 || motion.period <= 0)) fail(`invalid motion for pad ${pad.id}`);
  }
  if (!options.editing && !ids.has(config.restaurant)) fail('restaurant must reference an existing pad');
  const destinations = config.pads.filter(pad => pad.id !== config.restaurant).map(pad => pad.id);
  if (!options.editing && !destinations.length) fail('at least one delivery pad is required');
  if (config.assets && Object.values(config.assets).some(name => !/^[a-z][a-z0-9-]*$/.test(name))) fail('invalid asset basename');
  if (![config.start.x, config.start.y].every(Number.isFinite)) fail('invalid starting position');
  const structures = config.structures ?? [], structureIds = new Set<string>();
  for (const structure of structures) {
    if (!structure.id || structureIds.has(structure.id)) fail('structure IDs must be unique and nonempty');
    structureIds.add(structure.id);
    if (![structure.x, structure.y, structure.width, structure.height].every(Number.isFinite)
      || structure.width <= 0 || structure.height <= 0) fail(`invalid geometry for structure ${structure.id}`);
    if (!/^[a-z][a-z0-9-]*$/.test(structure.kind)) fail(`invalid structure asset name for ${structure.id}`);
    if (structure.outline) {
      const points = structure.outline;
      if (points.length < 3 || points.some(p => !Number.isFinite(p.x) || !Number.isFinite(p.y)
        || p.x < 0 || p.y < 0 || p.x > structure.width || p.y > structure.height)) fail(`invalid outline for structure ${structure.id}`);
      // SAT requires convex polygons. Every other vertex must lie on the same
      // side of every edge, with a nonzero area and no repeated vertices.
      const area = points.reduce((sum, p, i) => { const q = points[(i + 1) % points.length]; return sum + p.x * q.y - q.x * p.y; }, 0);
      if (!area || new Set(points.map(p => `${p.x},${p.y}`)).size !== points.length
        || points.some((p, i) => {
          const q = points[(i + 1) % points.length];
          return points.some(r => ((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x)) * Math.sign(area) < -1e-8);
        })) fail(`outline must be convex for structure ${structure.id}`);
    }
  }
  const pads = config.pads.map(createPad);
  return { ...config, gravityWell: config.blackHole ?? config.star, structures, pads, padCount: pads.length, solids: createSolids(pads, structures, config.terrain), destinations };
}
/** Preserve the development order; numbers stay stable for assets. */
export function createLevels(configs: LevelConfig[]): Level[] {
  const levels = configs.map(config => createLevel(config));
  if (!levels.length) throw new Error('At least one level must be configured');
  if (new Set(levels.map(level => level.number)).size !== levels.length || new Set(levels.map(level => level.id)).size !== levels.length) {
    throw new Error('Level numbers and IDs must be unique');
  }
  return levels;
}
export const LEVELS: Level[] = createLevels(LEVEL_CONFIG);
const LEVEL_SKILL_COUNTS = {
  casual: [3, 3, 0],
  normal: [2, 2, 2],
  expert: [1, 2, 3]
} as const;

/** Select without replacement, with skill-specific openers and easier tiers first. */
export function selectGameLevels(skill: Skill, levels: Level[] = LEVELS, random: () => number = Math.random): Level[] {
  if (skill === 'tester') return [...levels];
  const openingLevel = skill === 'expert' ? undefined : levels.find(level => level.id === 'luna' && level.skillLevel === 1);
  if (skill !== 'expert' && !openingLevel) throw new Error('Side Gig and Full Time games require Luna at skill level 1');
  return LEVEL_SKILL_COUNTS[skill].flatMap((count, index) => {
    const reserved = index === 0 && openingLevel ? [openingLevel] : [];
    const tier = levels.filter(level => level.skillLevel === index + 1 && level.id !== 'luna');
    if (tier.length + reserved.length < count) throw new Error(`Skill level ${index + 1} needs at least ${count} eligible levels`);
    for (let i = tier.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [tier[i], tier[j]] = [tier[j], tier[i]];
    }
    return [...reserved, ...tier.slice(0, count - reserved.length)];
  });
}

export function nextLevel(current: Pick<Level, 'id'>, levels: Level[] = LEVELS): Level | undefined {
  const index = levels.findIndex(level => level.id === current.id);
  return index < 0 ? undefined : levels[index + 1];
}
/** The saucer and warp intro are shared; other assets append the level number. */
export function levelAssetPath(name: string, level: Pick<Level, 'number' | 'assets'>, extension = 'svg'): string {
  const source = name === 'saucer' || name === 'warp-intro' ? name : level.assets?.[name] ?? `${name}-${level.number}`;
  return `./assets/${source}.${extension}`;
}
export function levelAssetNames(level: Pick<Level, 'pads' | 'terrain' | 'structures' | 'fallingObstacleLimit' | 'seekerCount' | 'blackHole' | 'star' | 'assets' | 'boulders'>): string[] {
  return [...new Set(['background', 'saucer', 'warp-intro', 'effects', ...(level.terrain ? ['terrain'] : []), ...level.structures.map(structure => structure.kind), ...(level.blackHole ? ['black-hole'] : []), ...(level.star ? ['star'] : []), ...(level.boulders ? ['boulder'] : []), ...(level.fallingObstacleLimit > 0 ? ['falling-obstacle'] : []), ...(level.seekerCount > 0 ? ['seeker'] : []), ...level.pads.flatMap(pad => [
    ...(pad.building ? [padBuildingAssetName(pad, level)] : []), ...(pad.island.length ? [`island-${pad.id}`] : []), `pad-${pad.id}`, `pad-${pad.id}-active`
  ])])];
}

/** Per-pad building slots allow the same building kind in multiple visual themes. */
export function padBuildingAssetName(pad: Pad, level: Pick<Level, 'assets'>): string {
  const slot = `building-${pad.id}`;
  return level.assets?.[slot] ? slot : pad.building!.kind;
}
