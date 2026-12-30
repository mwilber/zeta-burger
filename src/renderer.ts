import { WORLD_WIDTH, WORLD_HEIGHT, islandArtHeight, currentOffset, currentVelocity } from './world.js';
import type { Pad } from './world.js';
import { LEVELS, levelAssetNames, levelAssetPath, padBuildingAssetName } from './levels.js';
import type { Level } from './levels.js';
import { cloneArtwork, artPoint, artLength, animateTranslation } from './svg-art.js';
import type { ArtBox } from './svg-art.js';
import { CRASH_DURATION, FUEL, SEEKERS, verticalThrustDirection } from './engine.js';
import type { Game, Controls, GameEvent } from './engine.js';
import { LIGHTNING, lightningArcPulse, windVelocity, windOffset } from './storm.js';
import { LevelIntro } from './level-intro.js';

const SVG = 'http://www.w3.org/2000/svg';
interface Particle { x: number; y: number; vx: number; vy: number; age: number; life: number; color: string; size: number; node?: SVGGElement }
interface ArtManifest { background?: string; buildings?: Record<string, string> }
interface StationArt { pad: Pad; root: SVGGElement; island: SVGGElement; vines: SVGPathElement[]; idle: SVGGElement; active: SVGGElement; beacon: SVGElement }
const attr = (node: Element, values: Record<string, string | number>) => {
  for (const [key, value] of Object.entries(values)) node.setAttribute(key, String(value));
};
const visible = (node: SVGElement, show: boolean) => { node.style.display = show ? '' : 'none'; };
const move = (node: SVGElement, x: number, y: number) => node.setAttribute('transform', `translate(${x} ${y})`);
const find = <T extends SVGElement>(node: Element, selector: string) => node.querySelector<T>(selector)!;
const setText = (node: SVGElement, text: string) => { if (node.textContent !== text) node.textContent = text; };

/** SVG files own the artwork. This class only assembles and animates the scene. */
export class Renderer {
  particles: Particle[] = [];
  reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  readonly ready: Promise<boolean>;
  private level?: Level;
  private loading?: Promise<boolean>;
  private loadVersion = 0;
  private templates = new Map<string, Element>();
  private assetCache = new Map<string, Promise<Element>>();
  private images = new Map<string, SVGImageElement[]>();
  private scene = this.group();
  private introLayer = this.group();
  private intro?: LevelIntro;
  private stationLayer = this.group();
  private particleLayer = this.group();
  private fallingObstacleLayer = this.group();
  private fallingObstacleNodes = new Map<number, SVGGElement>();
  private boulderLayer = this.group();
  private boulderNodes = new Map<number, SVGGElement>();
  private seekerLayer = this.group();
  private seekerNodes = new Map<number, SVGGElement>();
  private stormLayer = this.group();
  private rainLayer = this.group();
  private lightningNodes = new Map<number, { root: SVGGElement; warning: SVGGElement; arcs: SVGGElement; bolt: SVGGElement }>();
  private rainPaths: SVGPathElement[] = [];
  private rainDrops: { x: number; y: number; speed: number; length: number }[] = [];
  private lightningFlash?: SVGGElement;
  private windLabel?: SVGTextElement;
  private stations: StationArt[] = [];
  private pads?: Pad[];
  private stars: { node: SVGGElement; phase: number; x: number; y: number }[] = [];
  private currentLabel?: SVGTextElement;
  private shadow!: SVGGElement;
  private vertical!: SVGGElement;
  private horizontal!: SVGGElement;
  private verticalWaves: SVGEllipseElement[] = [];
  private horizontalWaves: SVGEllipseElement[] = [];
  private ship!: SVGGElement;
  private gear!: SVGGElement;
  private carried!: SVGGElement;
  private waiting!: SVGGElement;
  private service!: SVGGElement;
  private crash!: SVGGElement;
  private loaded = false;
  private serial = 0;

  constructor(stage: SVGSVGElement, level: Level = LEVELS[0]) {
    attr(stage, { viewBox: `0 0 ${WORLD_WIDTH} ${WORLD_HEIGHT}` });
    stage.replaceChildren(this.scene, this.introLayer);
    visible(this.introLayer, false);
    this.ready = this.setLevel(level);
  }
  private group(): SVGGElement { return document.createElementNS(SVG, 'g'); }
  private asset(name: string, box: ArtBox = [-80, -90, 160, 180]): SVGGElement {
    const source = this.templates.get(name);
    if (!source) throw new Error(`Missing SVG artwork: ${name}`);
    const group = cloneArtwork(source, box);
    // Each clone gets its own gradient/clip IDs, including copies of a station.
    const prefix = `art-${this.serial++}-`;
    const ids = new Map<string, string>();
    for (const node of group.querySelectorAll('[id]')) { const id = node.id; ids.set(id, prefix + id); node.id = prefix + id; }
    for (const node of group.querySelectorAll('*')) for (const attribute of Array.from(node.attributes)) {
      let value = attribute.value;
      for (const [id, replacement] of ids) value = value.replaceAll(`url(#${id})`, `url(#${replacement})`);
      if ((attribute.localName === 'href') && value.startsWith('#') && ids.has(value.slice(1))) value = '#' + ids.get(value.slice(1));
      if (value !== attribute.value) node.setAttributeNS(attribute.namespaceURI, attribute.name, value);
    }
    return group;
  }
  private image(key: string, fallback: SVGGElement, x: number, y: number, width: number, height: number): SVGGElement {
    const group = this.group(), image = document.createElementNS(SVG, 'image');
    attr(image, { x, y, width, height, preserveAspectRatio: 'none' });
    visible(image, false); group.append(fallback, image);
    const instances = this.images.get(key) ?? []; instances.push(image); this.images.set(key, instances);
    return group;
  }
  private artworkKey(level: Level): string {
    return JSON.stringify({
      number: level.number,
      sources: levelAssetNames(level).map(name => [name, levelAssetPath(name, level)]),
      structures: level.structures.map(({ id, kind, width, height }) => [id, kind, width, height]),
      gravityWell: level.gravityWell, storm: level.storm
    });
  }
  setLevel(level: Level): Promise<boolean> {
    if (this.level === level && this.loading) return this.loading;
    if (this.level === level && this.loaded) return Promise.resolve(true);
    if (this.loaded && this.level && this.artworkKey(this.level) === this.artworkKey(level)) {
      this.level = level;
      this.intro?.setLevel(level);
      this.buildStations(level.pads);
      for (const structure of level.structures) {
        const node = this.scene.querySelector<SVGGElement>(`[data-structure="${structure.id}"]`);
        if (node) move(node, structure.x, structure.y);
      }
      return Promise.resolve(true);
    }
    this.level = level;
    this.loaded = false;
    const version = ++this.loadVersion;
    this.loading = this.loadArt(level, version).finally(() => {
      if (version === this.loadVersion) this.loading = undefined;
    });
    return this.loading;
  }
  private async loadArt(level: Level, version: number): Promise<boolean> {
    const templates = new Map<string, Element>();
    try {
      await Promise.all(levelAssetNames(level).map(async name => {
        const path = levelAssetPath(name, level);
        let artwork = this.assetCache.get(path);
        if (!artwork) {
          artwork = fetch(path).then(async response => {
            if (!response.ok) throw new Error(`Could not load ${path}`);
            const document = new DOMParser().parseFromString(await response.text(), 'image/svg+xml');
            if (document.querySelector('parsererror')) throw new Error(`Invalid SVG: ${path}`);
            return document.documentElement;
          }).catch(error => { this.assetCache.delete(path); throw error; });
          this.assetCache.set(path, artwork);
        }
        templates.set(name, await artwork);
      }));
      if (version !== this.loadVersion) return false;
      this.templates = templates;
      this.intro = new LevelIntro(this.asset('warp-intro', [0, 0, WORLD_WIDTH, WORLD_HEIGHT]), this.asset('saucer', [-24, -17, 48, 25]), level);
      this.introLayer.replaceChildren(this.intro.root);
      this.scene.replaceChildren(); this.stationLayer.replaceChildren(); this.particleLayer.replaceChildren();
      this.fallingObstacleLayer.replaceChildren(); this.fallingObstacleNodes.clear();
      this.boulderLayer.replaceChildren(); this.boulderNodes.clear();
      this.seekerLayer.replaceChildren(); this.seekerNodes.clear();
      this.stormLayer.replaceChildren(); this.rainLayer.replaceChildren(); this.lightningNodes.clear();
      this.rainPaths = []; this.rainDrops = []; this.lightningFlash = undefined; this.windLabel = undefined;
      this.images.clear(); this.overrides.clear(); this.stars = []; this.stations = []; this.pads = undefined; this.particles = [];
      const effects = this.templates.get('effects')!;
      this.scene.append(effects.querySelector('defs')!.cloneNode(true), effects.querySelector('style')!.cloneNode(true));
      for (const template of effects.querySelectorAll('g[id]')) this.templates.set(template.id, template);
      const background = this.asset('background', [0, 0, WORLD_WIDTH, WORLD_HEIGHT]);
      const sky = this.asset('background', [0, 0, WORLD_WIDTH, WORLD_HEIGHT]);
      const skyLayer = find<SVGGElement>(sky, '[data-sky]');
      const retainSky = (node: Element) => {
        for (const child of Array.from(node.children)) {
          if (child === skyLayer || child.localName === 'defs' || child.localName === 'style') continue;
          if (child.contains(skyLayer)) retainSky(child); else child.remove();
        }
      };
      retainSky(sky); find(background, '[data-sky]').remove(); this.scene.append(sky);
      this.currentLabel = background.querySelector<SVGTextElement>('[data-current-label]') ?? undefined;
      this.windLabel = background.querySelector<SVGTextElement>('[data-wind-label]') ?? undefined;
      let seed = 4827;
      const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      // Keep the original star positions and twinkle phases.
      for (let i = 0; i < (level.storm || level.boulders ? 0 : 145); i++) {
        const x = random() * WORLD_WIDTH, y = random() * 650, large = random() > .9, phase = random() * 6.28;
        const node = this.asset(large ? 'star-large' : 'star-small'); move(node, x, y);
        this.stars.push({ node, phase, x, y }); this.scene.append(node);
      }
      this.scene.append(this.image('background', background, 0, 0, WORLD_WIDTH, WORLD_HEIGHT));
      if (level.gravityWell) {
        const { x, y, radius } = level.gravityWell;
        const hole = this.asset(level.star ? 'star' : 'black-hole', [-radius * 4, -radius * 3, radius * 8, radius * 6]);
        move(hole, x, y); hole.setAttribute(level.star ? 'data-star' : 'data-black-hole', ''); this.scene.append(hole);
      }
      for (const structure of level.structures) {
        const node = this.asset(structure.kind, [0, 0, structure.width, structure.height]);
        move(node, structure.x, structure.y); node.setAttribute('data-structure', structure.id); this.scene.append(node);
      }
      if (level.terrain) this.scene.append(this.asset('terrain', [0, 0, WORLD_WIDTH, WORLD_HEIGHT]));
      this.scene.append(this.stationLayer);
      this.waiting = this.asset('waiting-order'); this.shadow = this.asset('ship-shadow');
      this.vertical = this.asset('vertical-thrust'); this.horizontal = this.asset('horizontal-thrust');
      this.verticalWaves = Array.from(this.vertical.querySelectorAll('[data-wave]'));
      this.horizontalWaves = Array.from(this.horizontal.querySelectorAll('[data-wave]'));
      this.ship = this.group(); this.gear = this.asset('gear');
      this.ship.append(this.gear, this.asset('saucer', [-24, -17, 48, 25]));
      this.carried = this.asset('carried-order'); this.service = this.asset('service'); this.crash = this.asset('crash-message');
      this.scene.append(this.waiting, this.shadow, this.vertical, this.horizontal, this.ship, this.carried, this.service, this.fallingObstacleLayer, this.boulderLayer, this.seekerLayer, this.particleLayer, this.crash);
      if (level.storm) {
        const sleet = level.storm.precipitation === 'sleet';
        this.rainDrops = Array.from({ length: level.storm.rainCount }, () => ({
          x: random() * (WORLD_WIDTH + 50), y: random() * (WORLD_HEIGHT + 35),
          speed: 460 + random() * 290, length: sleet ? 4 + random() * 5 : 10 + random() * 12
        }));
        if (level.storm.lightning !== false) {
          this.lightningFlash = this.asset('lightning-flash');
          this.stormLayer.append(this.lightningFlash);
        }
        for (let i = 0; i < 3; i++) {
          const rain = this.asset('storm-rain');
          attr(rain, { opacity: .32 + i * .16, 'data-rain-layer': i });
          this.rainPaths.push(find<SVGPathElement>(rain, 'path')); this.rainLayer.append(rain);
        }
        this.stormLayer.setAttribute('data-storm', ''); this.rainLayer.setAttribute('data-rain', '');
        this.scene.append(this.stormLayer, this.rainLayer);
      }
      this.buildStations(level.pads);
      this.loaded = true;
      if (LEVELS.some(existing => existing.number === level.number)) void this.loadOverrides(level, version);
      return true;
    } catch (error) {
      if (version !== this.loadVersion) return false;
      console.error(error);
      visible(this.introLayer, false); visible(this.scene, true);
      this.scene.replaceChildren();
      const message = document.createElementNS(SVG, 'text');
      attr(message, { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2, fill: 'white', 'text-anchor': 'middle' });
      message.textContent = `${level.name} artwork could not load. Refresh to try again.`; this.scene.append(message);
      return false;
    }
  }
  private overrides = new Map<string, string>();
  private async loadOverrides(level: Level, version: number) {
    try {
      const response = await fetch(levelAssetPath('manifest', level, 'json'));
      if (!response.ok) return;
      const art = await response.json() as ArtManifest;
      await Promise.all(Object.entries({ background: art.background, ...art.buildings }).map(async ([key, source]) => {
        if (typeof source !== 'string' || !source) return;
        const image = new Image();
        image.src = source;
        try { await image.decode(); } catch { return; }
        if (version !== this.loadVersion) return;
        this.overrides.set(key, source); this.applyOverride(key);
      }));
    } catch { /* Optional manifest: the SVG defaults remain visible. */ }
  }
  private applyOverride(key: string) {
    const source = this.overrides.get(key);
    if (!source) return;
    for (const image of this.images.get(key) ?? []) {
      image.setAttribute('href', source);
      // Transparent background overrides retain the default scenery underneath.
      if (key !== 'background') visible(image.previousElementSibling as SVGElement, false);
      visible(image, true);
    }
  }
  private buildStations(pads: Pad[]) {
    this.pads = pads; this.images.forEach((_, key) => { if (key !== 'background') this.images.delete(key); });
    this.stationLayer.replaceChildren();
    this.stations = pads.map(pad => {
      const root = this.group(), base = pad.island[0];
      const island = base ? this.asset(`island-${pad.id}`, [0, 0, pad.island[1].x - base.x, islandArtHeight(pad.island[3].y - base.y)]) : this.group();
      if (base) move(island, base.x, base.y);
      const building = pad.building ? this.image(pad.building.kind, this.asset(padBuildingAssetName(pad, this.level!), [0, 0, pad.building.width, pad.building.height]), 0, 0, pad.building.width, pad.building.height) : this.group();
      if (pad.building) move(building, pad.building.x, pad.building.y);
      const box: ArtBox = [-5, -90, pad.width + 10, 160];
      const idle = this.asset(`pad-${pad.id}`, box), active = this.asset(`pad-${pad.id}-active`, box);
      move(idle, pad.x, pad.y); move(active, pad.x, pad.y); root.append(island, building, idle, active); root.setAttribute('data-editor-pad', String(pad.id));
      // Reused SVG templates keep their appearance, but labels reflect the actual pad.
      for (const state of [idle, active]) {
        const plate = state.querySelector('[data-plate]');
        if (!plate) continue;
        if (pad.id === this.level!.restaurant) {
          if (!plate.querySelector('[data-burger]')) plate.remove();
        } else {
          plate.querySelector('[data-burger]')?.remove();
          const number = plate.querySelector('text') ?? document.createElementNS(SVG, 'text');
          if (!number.parentNode) attr(number, { y: 33, 'font-size': 22, fill: state === active ? '#100c32' : '#fffaff' });
          number.textContent = String(pad.id);
          plate.append(number);
        }
      }
      this.stationLayer.append(root);
      if (pad.building) this.applyOverride(pad.building.kind);
      return { pad, root, island, vines: Array.from(island.querySelectorAll<SVGPathElement>('[data-vine]')), idle, active, beacon: find<SVGElement>(active, '[data-beacon]') };
    });
  }
  burst(event: GameEvent) {
    const rock = event.type === 'boulder-impact';
    const crash = event.type === 'crash' || event.type === 'falling-obstacle-impact' || rock;
    if (!crash && event.type !== 'delivery' && event.type !== 'pickup') return;
    const template = this.templates.get('particle');
    const colors = (template?.getAttribute('data-crash-colors') ?? '').split(',');
    const serviceColor = template?.getAttribute('data-service-color') ?? '';
    for (let i = 0; i < (crash ? 65 : 24); i++) {
      const angle = Math.random() * Math.PI * 2, speed = 25 + Math.random() * (crash ? 155 : 65);
      this.particles.push({ x: event.x, y: event.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, age: 0, life: .5 + Math.random() * (CRASH_DURATION - .5), color: rock ? ['#daba7c', '#b08f5e', '#765940'][i % 3] : crash ? colors[i % colors.length] : serviceColor, size: 2 + Math.random() * (rock ? 7 : 3) });
    }
  }
  update(dt: number) {
    for (const p of this.particles) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 25 * dt; }
    this.particles = this.particles.filter(p => p.age < p.life);
  }
  private renderParticles() {
    const living = new Set<SVGElement>();
    for (const p of this.particles) {
      if (!p.node) { p.node = this.asset('particle'); this.particleLayer.append(p.node); }
      const rect = find<SVGRectElement>(p.node, 'rect');
      attr(rect, { width: artLength(rect, p.size, 'x'), height: artLength(rect, p.size, 'y'), rx: artLength(rect, 1, 'x'), fill: p.color });
      move(p.node, p.x, p.y); attr(p.node, { opacity: Math.max(0, 1 - p.age / p.life) }); living.add(p.node);
    }
    for (const node of Array.from(this.particleLayer.children)) if (!living.has(node as SVGElement)) node.remove();
  }
  private tip(node: Element, amount: number) {
    const text = find<SVGTextElement>(node, '[data-tip]');
    setText(text, `${amount < 0 ? '−' : ''}$${Math.abs(amount).toFixed(2)}`);
    text.setAttribute('data-negative', String(amount < 0));
  }
  private renderFallingObstacles(game: Game) {
    const living = new Set(game.fallingObstacles.map(obstacle => obstacle.id));
    for (const [id, node] of this.fallingObstacleNodes) {
      if (!living.has(id)) { node.remove(); this.fallingObstacleNodes.delete(id); }
    }
    for (const obstacle of game.fallingObstacles) {
      let node = this.fallingObstacleNodes.get(obstacle.id);
      if (!node) {
        node = this.asset('falling-obstacle', [-24, -76, 48, 100]);
        node.setAttribute('data-falling-obstacle', String(obstacle.id));
        this.fallingObstacleLayer.append(node); this.fallingObstacleNodes.set(obstacle.id, node);
      }
      const angle = -Math.atan2(obstacle.vx, obstacle.vy) * 180 / Math.PI;
      node.setAttribute('transform', `translate(${obstacle.x} ${obstacle.y}) rotate(${angle}) scale(${obstacle.radius / 16})`);
    }
  }
  private renderSeekers(game: Game) {
    const living = new Set(game.seekers.map(seeker => seeker.id));
    for (const [id, node] of this.seekerNodes) {
      if (!living.has(id)) { node.remove(); this.seekerNodes.delete(id); }
    }
    for (const seeker of game.seekers) {
      let node = this.seekerNodes.get(seeker.id);
      if (!node) {
        node = this.group(); node.setAttribute('data-seeker', String(seeker.id));
        const pulse = this.group(); pulse.setAttribute('data-seeker-pulse', '');
        pulse.append(this.asset('seeker', [-40, -40, 80, 80])); node.append(pulse);
        this.seekerLayer.append(node); this.seekerNodes.set(seeker.id, node);
      }
      const swimming = node.querySelector('[data-swimmer]') !== null;
      node.setAttribute('transform', `translate(${seeker.x} ${seeker.y})${swimming ? ` rotate(${Math.atan2(seeker.vy, seeker.vx) * 180 / Math.PI}) scale(1 ${seeker.vx < 0 ? -1 : 1})` : ''}`);
      // Simulation age freezes both motion and the cloud's breathing while paused.
      const beat = this.reducedMotion ? 0 : seeker.age * Math.PI * 2 / SEEKERS.pulsePeriod + seeker.phase;
      const pulse = find(node, '[data-seeker-pulse]');
      const breath = this.reducedMotion ? 0 : Math.sin(beat);
      pulse.setAttribute('transform', `scale(${seeker.radius / SEEKERS.radius * (1 + breath * .05)} ${seeker.radius / SEEKERS.radius * (1 - breath * .05)})`);
      for (const wisp of node.querySelectorAll<SVGElement>('[data-wisp]')) {
        const phase = Number(wisp.dataset.wisp);
        animateTranslation(wisp, this.reducedMotion ? 0 : Math.sin(beat + phase) * 2, this.reducedMotion ? 0 : Math.cos(beat * .7 + phase) * 2);
      }
    }
  }
  private renderBoulders(game: Game) {
    const living = new Set(game.boulders.map(boulder => boulder.id));
    for (const [id, node] of this.boulderNodes) {
      if (!living.has(id)) { node.remove(); this.boulderNodes.delete(id); }
    }
    for (const boulder of game.boulders) {
      let node = this.boulderNodes.get(boulder.id);
      if (!node) {
        node = this.asset('boulder', [-40, -40, 80, 80]);
        node.setAttribute('data-boulder', String(boulder.id));
        this.boulderLayer.append(node); this.boulderNodes.set(boulder.id, node);
      }
      node.setAttribute('transform', `translate(${boulder.x} ${boulder.y}) rotate(${boulder.angle * 180 / Math.PI}) scale(${boulder.radius / 40})`);
    }
  }
  private renderStorm(game: Game) {
    const storm = game.level.storm;
    if (!storm) return;
    const wind = windVelocity(storm, game.time);
    if (this.windLabel) setText(this.windLabel, `WIND ${wind > 0 ? '→ EAST' : '← WEST'} · ${Math.round(Math.abs(wind))}`);
    const living = new Set(game.lightning.map(strike => strike.id));
    for (const [id, nodes] of this.lightningNodes) {
      if (!living.has(id)) { nodes.root.remove(); this.lightningNodes.delete(id); }
    }
    let flashing = false;
    for (const strike of game.lightning) {
      let nodes = this.lightningNodes.get(strike.id);
      if (!nodes) {
        const root = this.group(), warning = this.asset('lightning-warning'), bolt = this.asset('lightning-bolt');
        const arcs = this.asset('lightning-arcs');
        root.setAttribute('data-lightning', String(strike.id));
        move(warning, strike.x, strike.y);
        setText(find(warning, '[data-warning-label]'), strike.padId === game.level.restaurant ? 'RESTAURANT · LIGHTNING' : `PAD ${strike.padId} · LIGHTNING`);
        for (const path of bolt.querySelectorAll('path')) {
          const points = strike.points.map(p => artPoint(path, p.x, p.y));
          path.setAttribute('d', points.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' '));
        }
        root.append(warning, arcs, bolt); this.stormLayer.append(root);
        nodes = { root, warning, arcs, bolt }; this.lightningNodes.set(strike.id, nodes);
      }
      const active = strike.age >= LIGHTNING.warningDuration;
      visible(nodes.warning, !active); visible(nodes.bolt, active); flashing ||= active;
      const progress = Math.min(1, strike.age / LIGHTNING.warningDuration);
      attr(nodes.warning, { opacity: .8 + progress * .2 });
      const pulse = lightningArcPulse(strike.age);
      visible(nodes.arcs, !active && (this.reducedMotion || pulse !== null));
      const expansion = this.reducedMotion ? 1 : .25 + (pulse?.progress ?? 0) * 1.1;
      const angle = this.reducedMotion ? 0 : ((pulse?.index ?? 0) * 37 + strike.id * 19) % 60;
      attr(nodes.arcs, { transform: `translate(${strike.x} ${strike.y - 3}) rotate(${angle}) scale(${expansion})`,
        opacity: this.reducedMotion ? .8 : 1 - (pulse?.progress ?? 0) * .65 });
    }
    if (this.lightningFlash) visible(this.lightningFlash, flashing && !this.reducedMotion);
    const paths = ['', '', ''];
    const time = this.reducedMotion ? 0 : game.time;
    const drift = windOffset(storm, time) * 1.8;
    for (let i = 0; i < this.rainDrops.length; i++) {
      const drop = this.rainDrops[i], { speed, length } = drop;
      const x = ((drop.x + drift) % (WORLD_WIDTH + 50) + WORLD_WIDTH + 50) % (WORLD_WIDTH + 50) - 25;
      const y = (drop.y + time * speed) % (WORLD_HEIGHT + 35) - 20;
      const path = this.rainPaths[i % 3];
      const from = artPoint(path, x, y), to = artPoint(path, x + wind * 1.8 / speed * length, y + length);
      paths[i % 3] += `M${from.x.toFixed(1)} ${from.y.toFixed(1)}L${to.x.toFixed(1)} ${to.y.toFixed(1)}`;
    }
    this.rainPaths.forEach((path, i) => path.setAttribute('d', paths[i]));
  }
  draw(game: Game, controls: Controls, dt: number, time: number) {
    if (this.level !== game.level || !this.loaded) return;
    visible(this.introLayer, game.introActive);
    visible(this.scene, !game.introActive);
    if (game.introActive) {
      this.intro?.draw(game.countdownTime, this.reducedMotion);
      return;
    }
    if (this.pads !== game.level.pads) this.buildStations(game.level.pads);
    for (const star of this.stars) {
      attr(star.node, { opacity: .3 + (this.reducedMotion ? .25 : (Math.sin(time * .55 + star.phase) + 1) * .25) });
      if (game.level.current && !this.reducedMotion) {
        move(star.node, (star.x + currentOffset(game.level.current, game.time) + WORLD_WIDTH) % WORLD_WIDTH,
          (star.y - game.time * (2 + star.phase) % 700 + 700) % 700);
      }
    }
    if (this.currentLabel) {
      const speed = currentVelocity(game.level.current, game.time);
      setText(this.currentLabel, `CURRENT ${Math.abs(speed) < 1 ? '· TURNING' : speed > 0 ? '→ EAST' : '← WEST'}`);
    }
    for (const station of this.stations) {
      const live = game.pads.find(pad => pad.id === station.pad.id)!;
      const offset = { x: live.x - station.pad.x, y: live.y - station.pad.y };
      move(station.root, offset.x, offset.y);
      const active = station.pad.id === (game.order?.target ?? game.level.restaurant) || (game.fuel <= 25 && station.pad.id === game.level.restaurant);
      visible(station.idle, !active); visible(station.active, active);
      if (active) {
        // Clear the approach marker when the ship or its order label crosses it.
        const dx = game.ship.x - (station.pad.x + offset.x + station.pad.width / 2);
        const dy = game.ship.y - (station.pad.y + offset.y);
        visible(station.beacon, Math.abs(dx) > 50 || dy < -115 || dy > 12);
        animateTranslation(station.beacon, 0, this.reducedMotion ? 0 : Math.sin(time * 4) * 5);
      }
      for (const vine of station.vines) {
        const { x, y1, y2, vine: index } = vine.dataset;
        const start = artPoint(vine, Number(x), Number(y1));
        const end = artPoint(vine, Number(x) + Math.sin(time + Number(index)) * 1.5, Number(y2));
        vine.setAttribute('d', `M${start.x} ${start.y}L${end.x} ${end.y}`);
      }
    }
    const waiting = game.waitingOrders[0]; visible(this.waiting, !!waiting);
    if (waiting) {
      const restaurant = game.pads.find(pad => pad.id === game.level.restaurant)!;
      const bob = this.reducedMotion ? 0 : Math.sin(time * 3) * 3;
      const anchor = restaurant.building ?? restaurant;
      move(this.waiting, anchor.x + anchor.width / 2, anchor.y - (restaurant.building ? 28 : 70) + bob);
      this.tip(this.waiting, game.tipFor(waiting)); setText(find(this.waiting, '[data-count]'), `${game.waitingOrders.length} READY`);
    }
    this.saucer(game, controls, time);
    this.renderFallingObstacles(game);
    this.renderBoulders(game);
    this.renderSeekers(game);
    this.renderStorm(game);
    this.update(dt); this.renderParticles(); visible(this.crash, game.phase === 'crashed');
    setText(find(this.crash, '[data-message]'), game.lives > 0 ? 'DISPATCHING A REPLACEMENT…' : 'NO SAUCERS REMAINING');
  }
  saucer(game: Game, controls: Controls, time: number) {
    const s = game.ship, showShip = game.phase !== 'crashed' && game.phase !== 'gameover';
    visible(this.ship, showShip); visible(this.shadow, showShip && s.landed !== null); move(this.shadow, s.x, s.y);
    const vertical = verticalThrustDirection(controls);
    visible(this.vertical, showShip && vertical !== 0 && game.fuel > 0 && game.phase === 'playing' && (vertical > 0 || s.landed === null || game.needsLandingThrust));
    const side = vertical > 0 ? 1 : -1;
    this.vertical.style.opacity = String(Math.abs(vertical));
    this.vertical.setAttribute('transform', `translate(${s.x} ${s.y}) scale(1 ${side})`);
    this.verticalWaves.forEach((wave, i) => {
      const progress = this.reducedMotion ? (i + .5) / 4 : (time * 2 + i / 4) % 1;
      const center = artPoint(wave, 0, 12 + progress * 36);
      attr(wave, { cx: center.x, cy: center.y, rx: artLength(wave, 12 + progress * 25, 'x'), ry: artLength(wave, 3 + progress * 5, 'y'), opacity: (1 - progress) * .8, 'stroke-width': artLength(wave, 2 - progress, 'x') });
    });
    const direction = Number(controls.right) - Number(controls.left);
    this.horizontal.style.opacity = String(Math.abs(direction));
    visible(this.horizontal, showShip && !s.gear && game.fuel > 0 && game.phase === 'playing' && direction !== 0);
    move(this.horizontal, s.x, s.y);
    this.horizontalWaves.forEach((wave, i) => {
      const progress = this.reducedMotion ? (i + .5) / 3 : (time * 3 + i / 3) % 1;
      const center = artPoint(wave, -Math.sign(direction) * (25 + progress * 18), 1);
      attr(wave, { cx: center.x, cy: center.y, rx: artLength(wave, 2 + progress * 3, 'x'), ry: artLength(wave, 5 + progress * 5, 'y'), opacity: (1 - progress) * .7 });
    });
    this.ship.setAttribute('transform', `translate(${s.x} ${s.y + game.landingBounceOffset}) rotate(${game.tilt * 180 / Math.PI})`);
    visible(this.gear, s.gear); move(this.carried, s.x, s.y); visible(this.carried, showShip && !!game.order);
    if (game.order) { this.tip(this.carried, game.tip); setText(find(this.carried, '[data-destination]'), `→ PAD ${game.order.target}`); }
    move(this.service, s.x, s.y); visible(this.service, showShip);
    const dwell = s.landed !== null && game.dwell < game.serviceDelay && (game.needsLandingThrust || s.landed === game.level.restaurant || s.landed === game.order?.target);
    visible(find(this.service, '[data-dwell]'), dwell);
    const progress = find<SVGRectElement>(this.service, '[data-progress]');
    attr(progress, { width: artLength(progress, 36 * Math.min(1, game.dwell / game.serviceDelay), 'x') });
    const refuel = find<SVGTextElement>(this.service, '[data-refuel]');
    visible(refuel, s.landed !== null && (s.landed === game.level.restaurant || game.level.gravity === 0));
    setText(refuel, game.needsLandingThrust ? 'HOLD ↓ TO CLAMP' : s.landed === game.level.restaurant ? game.fuel >= FUEL.capacity ? 'TANK FULL' : game.bank <= 0 ? 'NO FUNDS FOR FUEL' : controls.refuel ? `FUELING ${Math.floor(game.fuel)}%` : 'HOLD F / FUEL TO REFILL' : game.level.gravityWell ? 'DOCKED · ↑ TO LIFT OFF' : 'CLAMPED · ↑ TO LIFT OFF');
  }
}
