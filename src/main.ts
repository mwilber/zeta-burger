import { Game, PHYSICS, FUEL, START_DELAY } from './engine.js';
import type { Controls, Phase } from './engine.js';
import { LEVELS, SKILLS, nextLevel, selectGameLevels } from './levels.js';
import type { Level, Skill } from './levels.js';
import { Renderer } from './renderer.js';
import { Sound } from './audio.js';
import { LevelEditor } from './level-editor.js';
import { TouchControls } from './touch-controls.js';
import { GamepadControls } from './gamepad-controls.js';
import { ScreenWakeLock } from './screen-wake-lock.js';
const get = <T extends Element = HTMLElement>(id: string) => document.querySelector<T>(`#${id}`)!;
const stage = get<SVGSVGElement>('game');
const game = new Game();
const renderer = new Renderer(stage);
const sound = new Sound();
const overlay = get<HTMLDivElement>('overlay');
const dialog = get<HTMLDialogElement>('help-dialog');
const keys = new Set<string>();
const joystick = new GamepadControls();
const screenWakeLock = new ScreenWakeLock();
const mobileTouch = window.matchMedia('(pointer: coarse)');
const app = document.querySelector<HTMLElement>('.app')!;
const touchSurface = get('touch-controls');
const touch = new TouchControls(touchSurface, get('touch-joystick'), get('touch-knob'), toggleGear, get<HTMLButtonElement>('touch-fuel'));
const world = get('world-wrap');
// The flight UI uses the same 1280 × 760 coordinate space as the SVG on mobile.
new ResizeObserver(([entry]) => {
  world.style.setProperty('--flight-ui-scale', String(entry.contentRect.width / 1280));
}).observe(world);
// Keep the splash composition in the same logical rectangle as the game canvas.
const splashViewport = get('splash-viewport');
new ResizeObserver(([entry]) => {
  if (entry.contentRect.width > 0) splashViewport.style.setProperty('--splash-scale', String(entry.contentRect.width / 1280));
}).observe(splashViewport);
mobileTouch.addEventListener('change', () => { resetInputs(); updateHud(); });
const skillSelect = get<HTMLSelectElement>('skill');
const levelSelect = get<HTMLSelectElement>('level');
const designButton = get<HTMLButtonElement>('design');
for (const level of LEVELS) levelSelect.add(new Option(`${level.number} · ${level.name}`, level.id));
get('level-picker').hidden = LEVELS.length === 1;
let starting = false;
let startError = '';
let advanceFailed = false;
let gameLevels: Level[] = [];
interface StartAttempt { level: Level; levels: Level[]; skill: Skill; continuing: boolean; designMode: boolean }
let failedStart: StartAttempt | undefined;
levelSelect.addEventListener('change', () => {
  if (editor.active) { editor.open(levelSelect.value); return; }
  if (game.designMode && !starting) { void start(); return; }
  if (game.phase !== 'ready' || starting) return;
  game.level = editor.levelForPlay(levelSelect.value) ?? LEVELS.find(level => level.id === levelSelect.value)!;
  game.pads = game.level.pads; game.solids = game.level.solids; game.time = 0;
  game.ship = game.spawn();
  void renderer.setLevel(game.level);
  updateHud();
});
const fuelMeter = get<HTMLMeterElement>('fuel-meter');
const hud = { bank: get('bank'), tip: get('tip'), deliveries: get('deliveries'), lives: get('lives'), velocity: get('velocity'), best: get('best'), pause: get<HTMLButtonElement>('pause') };
let best = 0;
try { best = Math.max(0, Number(localStorage.getItem('zeta-burger-best')) || 0); } catch { /* Private browsing can disable storage. */ }
let toastTimer = 0;
let helpPaused = false;
let previousPhase: Phase = 'ready';
const money = (amount: number) => `${amount < 0 ? '−' : ''}$${Math.abs(amount).toFixed(2)}`;
function text(element: HTMLElement, value: string) { if (element.textContent !== value) element.textContent = value; }
function toast(message: string, order = false) {
  const element = get('toast');
  text(element, message);
  element.classList.remove('visible');
  element.classList.toggle('order-popup', order);
  // Restart the entrance even when a new order replaces an existing message.
  void element.offsetWidth;
  element.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => element.classList.remove('visible'), order ? 6400 : 4800);
}
function resetInputs() { keys.clear(); touch.reset(); joystick.reset(); }
function controls(stick: Controls): Controls {
  const swipe = touch.controls();
  return { left: keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : Math.max(Number(swipe.left), Number(stick.left)),
    right: keys.has('ArrowRight') || keys.has('KeyD') ? 1 : Math.max(Number(swipe.right), Number(stick.right)),
    up: keys.has('ArrowUp') || keys.has('KeyW') ? 1 : Math.max(Number(swipe.up), Number(stick.up)),
    down: keys.has('ArrowDown') || keys.has('KeyS') ? 1 : Math.max(Number(swipe.down), Number(stick.down)),
    refuel: keys.has('KeyF') || swipe.refuel === true || stick.refuel === true };
}
let designBeforeEditor = false;
const editor = new LevelEditor(stage, {
  preview: async level => {
    sound.stopAll(); resetInputs();
    if (game.editing && game.level.id === level.id && game.level.seekerCount === level.seekerCount
      && game.level.assets?.seeker === level.assets?.seeker && game.level.fallingObstacleLimit === level.fallingObstacleLimit) {
      game.level = level; game.pads = level.pads; game.solids = level.solids;
    } else {
      game.start(skillSelect.value as Skill, level, { designMode: true, editing: true });
      // Static samples make enabled falling hazards visible in the frozen preview.
      game.fallingObstacles = Array.from({ length: level.fallingObstacleLimit }, (_, id) => ({
        id, x: 100 + id * 1080 / Math.max(1, level.fallingObstacleLimit - 1), y: 115 + id % 2 * 45,
        vx: 0, vy: level.fallingObstacleConfig?.speedMin ?? 170, radius: level.fallingObstacleConfig?.radiusMin ?? 16
      }));
    }
    overlay.hidden = true; accumulator = 0;
    get('toast').classList.remove('visible');
    updateHud();
    return renderer.setLevel(level);
  },
  select: (id, name, number) => {
    let option = Array.from(levelSelect.options).find(option => option.value === id);
    if (!option) { option = new Option('', id); levelSelect.add(option); }
    option.textContent = `${number} · ${name}`; levelSelect.value = id;
    get('level-picker').hidden = false;
  },
  close: () => {
    // Incomplete blank drafts remain available in the editor while normal play
    // returns to the first configured level.
    try { editor.levelForPlay(levelSelect.value); }
    catch { levelSelect.value = LEVELS[0].id; }
    game.editing = false; game.designMode = designBeforeEditor;
    void start(false, designBeforeEditor);
  }
});
get('editor').addEventListener('click', () => {
  if (editor.active) editor.close();
  else { designBeforeEditor = game.designMode; editor.open(levelSelect.value); }
});
async function start(continuing = false, designMode = game.designMode) {
  if (starting) return;
  let attempt = continuing ? failedStart : undefined;
  try {
    if (!attempt) {
      const skill = continuing ? game.skill : skillSelect.value as Skill;
      const levels = continuing ? gameLevels : designMode ? [] : skill === 'tester' ? LEVELS
        : selectGameLevels(skill).map(level => editor.levelForPlay(level.id) ?? level);
      const selected = continuing ? nextLevel(game.level, levels)
        : !designMode && skill !== 'tester' ? levels[0]
        : editor.levelForPlay(levelSelect.value) ?? LEVELS.find(level => level.id === levelSelect.value);
      if (!selected) return;
      const level = editor.levelForPlay(selected.id) ?? selected;
      attempt = { level, levels, skill, continuing, designMode };
    }
  }
  catch { startError = 'This draft needs a restaurant and a delivery platform. Open the editor to finish it.'; toast(startError); updateHud(); return; }
  const { level, levels, skill, continuing: carryBank, designMode: designing } = attempt;
  levelSelect.value = level.id;
  advanceFailed = false;
  starting = true; startError = ''; updateHud();
  const loaded = await renderer.setLevel(level);
  starting = false;
  if (!loaded) { failedStart = attempt; advanceFailed = true; startError = `Could not load ${level.name} artwork. Please try again.`; toast(startError); updateHud(); return; }
  failedStart = undefined; gameLevels = levels;
  sound.stopAll(carryBank);
  game.start(skill, level, { carryBank, designMode: designing }); resetInputs(); overlay.hidden = true;
  accumulator = 0; last = performance.now(); renderer.particles = [];
  if (designing) toast('Design mode · Saucer idle, tips frozen, world running.');
  else { text(get('toast'), `Warping to ${level.name}. Your shift starts in ${START_DELAY} seconds.`); get('toast').classList.remove('visible'); }
  if (carryBank && (document.hidden || dialog.open)) {
    game.pause(); sound.stopAll(); helpPaused = dialog.open;
  } else if (!designing) playWarpIntro(carryBank);
  updateHud(); stage.focus({ preventScroll: true });
}
function playWarpIntro(keepSpeech = false) {
  try { sound.startWarpIntro(START_DELAY - game.countdownTime, keepSpeech); }
  catch { /* The animation still runs when audio is unavailable. */ }
}
function playLevelJingle() {
  try { sound.startJingle(game.time, true); }
  catch { /* Flight still starts when audio is unavailable. */ }
}
function pause() {
  game.pause(); resetInputs();
  if (game.phase === 'paused') sound.stopAll();
  else if (game.phase === 'countdown') playWarpIntro();
  else if (game.phase === 'playing') playLevelJingle();
  updateHud();
}
function toggleGear() { game.toggleGear(); }
function showStartScreen() {
  sound.stopAll(); resetInputs();
  game.phase = 'ready'; game.designMode = false; game.endReason = null;
  failedStart = undefined; advanceFailed = false; startError = ''; gameLevels = [];
  overlay.hidden = true; get('toast').classList.remove('visible');
  updateHud(); get('start').focus({ preventScroll: true });
}
function openHelp() {
  helpPaused = !editor.active && (game.phase === 'playing' || game.phase === 'idle' || game.phase === 'countdown' || game.phase === 'crashed');
  if (helpPaused) pause();
  resetInputs(); dialog.showModal();
}
get('help').addEventListener('click', openHelp);
get('start-help').addEventListener('click', openHelp);
get('start').addEventListener('click', () => { void start(); });
get('result-home').addEventListener('click', showStartScreen);
get('result-retry').addEventListener('click', () => { void start(true); });
designButton.addEventListener('click', () => { void start(false, !game.designMode); });
skillSelect.addEventListener('change', () => { if (game.designMode && !starting) void start(); else updateHud(); });
get('close-help').addEventListener('click', () => dialog.close());
get('help-done').addEventListener('click', () => dialog.close());
dialog.addEventListener('close', () => { if (helpPaused && game.phase === 'paused') pause(); helpPaused = false; });
get('sound').addEventListener('click', () => {
  try {
    const enabled = sound.toggle(), button = get('sound');
    button.innerHTML = enabled ? '♫' : '♫<span class="sound-slash">/</span>';
    button.setAttribute('aria-label', enabled ? 'Mute sound' : 'Enable sound');
    button.setAttribute('aria-pressed', String(enabled)); button.title = enabled ? 'Mute sound' : 'Enable sound';
    if (enabled && game.phase === 'countdown') playWarpIntro();
    else if (enabled && game.phase === 'playing') playLevelJingle();
  } catch { toast('Audio is unavailable in this browser.'); sound.enabled = false; }
});
hud.pause.addEventListener('click', pause);
overlay.addEventListener('click', event => {
  const button = (event.target as HTMLElement).closest('button');
  if (button?.dataset.action === 'resume') pause();
});
const handled = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyG', 'KeyF', 'Space', 'KeyP', 'Escape', 'Enter']);
window.addEventListener('keydown', event => {
  if (dialog.open || get<HTMLDialogElement>('editor-export-dialog').open || editor.active
    || event.target instanceof HTMLSelectElement || event.target instanceof HTMLInputElement
    || event.target instanceof HTMLTextAreaElement || !handled.has(event.code)) return;
  if (event.target instanceof HTMLButtonElement && (event.code === 'Enter' || event.code === 'Space')) return;
  if (event.code === 'Enter') {
    if (game.phase === 'ready') { event.preventDefault(); void start(); }
    else if (game.phase === 'gameover') { event.preventDefault(); if (advanceFailed) void start(true); else showStartScreen(); }
    return;
  }
  if (game.phase === 'ready' || game.phase === 'gameover') return;
  event.preventDefault();
  if (event.repeat) return;
  if (event.code === 'KeyG' || event.code === 'Space') toggleGear();
  else if (event.code === 'KeyP' || event.code === 'Escape') pause();
  else if (game.phase === 'playing') keys.add(event.code);
});
window.addEventListener('keyup', event => keys.delete(event.code));
window.addEventListener('blur', () => { resetInputs(); if (game.phase === 'playing' || game.phase === 'idle' || game.phase === 'countdown' || game.phase === 'crashed') pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { screenWakeLock.setActive(false); resetInputs(); if (game.phase === 'playing' || game.phase === 'idle' || game.phase === 'countdown' || game.phase === 'crashed') pause(); } });
window.addEventListener('pagehide', () => screenWakeLock.setActive(false));
window.addEventListener('resize', resetInputs);
function updateHud() {
  screenWakeLock.setActive(!document.hidden && document.hasFocus() && !editor.active && !game.designMode && !starting
    && (game.phase === 'countdown' || game.phase === 'playing' || game.phase === 'crashed'));
  const atStart = game.phase === 'ready' && !editor.active;
  const next = game.phase === 'gameover' && game.endReason === 'delivered' ? nextLevel(game.level, gameLevels) : undefined;
  const atResults = game.phase === 'gameover' && !editor.active && (!next || advanceFailed);
  get('start-screen').hidden = !atStart; get('result-screen').hidden = !atResults;
  splashViewport.hidden = !atStart;
  get('gameplay').hidden = atStart || atResults;
  document.body.classList.toggle('at-start-screen', atStart);
  document.body.classList.toggle('at-result-screen', atResults);
  get<HTMLButtonElement>('result-home').disabled = starting;
  get<HTMLButtonElement>('result-retry').disabled = starting;
  text(get('result-status'), starting ? 'Preparing your next stop…' : '');
  const options = get('shift-options'), optionsHost = get(atStart ? 'start-settings' : 'header-game-options');
  if (options.parentElement !== optionsHost) optionsHost.append(options);
  get<HTMLButtonElement>('start').disabled = starting;
  text(get('start-label'), starting ? 'PREPARING YOUR SHIFT…' : 'START YOUR SHIFT');
  text(get('start-status'), starting ? 'Plotting your delivery route…' : startError);
  text(get('start-shift-description'), skillSelect.value === 'tester'
    ? 'Choose a level. One order per stop. Every route is yours to explore.'
    : `Six shuffled worlds · ${SKILLS[skillSelect.value as Skill].orders} orders per world · Three saucers`);
  world.classList.toggle('level-intro', game.introActive);
  const touchActive = mobileTouch.matches && !editor.active && !game.designMode && !dialog.open
    && (game.phase === 'countdown' || game.phase === 'playing' || game.phase === 'crashed');
  touch.setActive(touchActive, game.phase === 'playing', game.atRestaurant);
  const pump = game.refueling;
  text(get('touch-fuel'), game.fuel >= FUEL.capacity ? 'TANK FULL' : game.bank <= 0 ? 'NO FUNDS' : `HOLD TO FUEL · ${money(pump.pricePerUnit * 10)} / 10%`);
  app.inert = touchActive;
  document.body.classList.toggle('touch-playing', touchActive);
  skillSelect.disabled = editor.active || starting || (!game.designMode && game.phase !== 'ready' && game.phase !== 'gameover');
  levelSelect.disabled = skillSelect.disabled;
  get('level-picker').hidden = !editor.active && !game.designMode && skillSelect.value !== 'tester';
  designButton.disabled = starting || editor.active;
  get<HTMLButtonElement>('editor').disabled = starting;
  hud.pause.disabled = editor.active;
  designButton.setAttribute('aria-pressed', String(game.designMode));
  text(designButton, game.designMode ? 'DESIGN MODE · ON' : 'DESIGN MODE');
  overlay.querySelectorAll<HTMLButtonElement>('button').forEach(button => { button.disabled = starting; });
  const orderCount = game.phase === 'ready' ? SKILLS[skillSelect.value as Skill].orders : game.totalOrders;
  text(get('order-total'), String(orderCount));
  text(get('level-name'), `LEVEL ${game.level.number} · ${game.level.name.toUpperCase()}`);
  text(get('world-name'), game.level.name.toUpperCase());
  const cavern = game.level.structures.some(structure => structure.outline);
  text(get('help-dwell'), String(game.serviceDelay));
  text(get('help-restaurant'), `pad ${game.level.restaurant}`);
  text(get('help-gas'), `Land at the restaurant on pad ${game.level.restaurant} and hold F, or hold the FUEL button on the right on mobile. Fuel fills at ${pump.refillRate}% per second and costs ${money(pump.pricePerUnit * 10)} per 10% of the tank, deducted as you pump. Release to stop; pumping also stops when the tank is full or your bank runs out.`);
  get('falling-obstacle-help').hidden = game.level.fallingObstacleLimit === 0;
  get('seeker-help').hidden = game.level.seekerCount === 0 || !!game.level.current;
  get('city-help').hidden = game.level.structures.length === 0 || !!game.level.boulders || cavern;
  get('avalanche-help').hidden = !game.level.boulders;
  get('current-help').hidden = !game.level.current;
  get('storm-help').hidden = !game.level.storm || game.level.storm.lightning === false;
  get('blizzard-help').hidden = game.level.storm?.precipitation !== 'sleet';
  get('zero-g-help').hidden = game.level.id !== 'zero-g';
  get('black-hole-help').hidden = !game.level.blackHole;
  get('star-help').hidden = !game.level.star;
  fuelMeter.value = game.fuel;
  const fuelDescription = `${Math.floor(game.fuel)}% · Hold F at restaurant pad ${game.level.restaurant} · ${money(pump.pricePerUnit * 10)} / 10%`;
  fuelMeter.setAttribute('aria-valuetext', fuelDescription); fuelMeter.title = fuelDescription;
  fuelMeter.closest('.fuel-readout')!.classList.toggle('low-fuel', game.fuel <= FUEL.low);
  text(hud.bank, money(game.bank)); text(hud.tip, game.order ? money(game.tip) : '—');
  hud.tip.parentElement!.classList.toggle('negative', !!game.order && game.tip < 0);
  text(hud.deliveries, String(game.delivered).padStart(2, '0'));
  text(hud.lives, Array.from({ length: 3 }, (_, i) => i < game.lives ? '◒' : '◌').join(' ')); hud.lives.setAttribute('aria-label', `${game.lives} lives`);
  text(hud.velocity, `${game.ship.vy < 0 ? '↑' : '↓'} ${Math.round(Math.abs(game.ship.vy))}  ·  ↔ ${Math.round(Math.abs(game.ship.vx))}`);
  hud.velocity.classList.toggle('unsafe', game.ship.vy > PHYSICS.safeVertical || Math.abs(game.ship.vx) > PHYSICS.safeHorizontal);
  if (game.bank > best) {
    best = game.bank;
    try { localStorage.setItem('zeta-burger-best', String(best)); } catch { /* Nonessential persistence. */ }
  }
  text(hud.best, `BEST SHIFT ${money(best)}`);
  text(get('start-best'), `BEST SHIFT ${money(best)}`);
  hud.pause.setAttribute('aria-label', game.phase === 'paused' ? 'Resume game' : 'Pause game');
  text(hud.pause, game.phase === 'paused' ? '▷' : 'Ⅱ');
  if (editor.active) { overlay.hidden = true; previousPhase = game.phase; return; }
  if (game.phase !== previousPhase) {
    if (next && !advanceFailed) {
      // Keep the completed field visible while its successor loads, with no result dialog.
      overlay.hidden = true;
      if (!starting) { levelSelect.value = next.id; void start(true); }
      return;
    }
    if (game.phase === 'playing' && previousPhase === 'countdown') {
      playLevelJingle();
      toast(`${game.totalOrders} ${game.totalOrders === 1 ? 'order' : 'orders'} this shift. The first arrives at pad ${game.level.restaurant} in 5 seconds.`);
    }
    previousPhase = game.phase;
    overlay.hidden = game.phase !== 'paused';
    if (game.phase === 'paused') overlay.innerHTML = `<div class="overlay-card"><div class="card-tag">TAKE A BREATHER</div><h2>Parked in orbit.</h2><p>Your shift, fuel, arrivals, and tip timers are paused.</p><button class="primary-button" data-action="resume">${game.designMode ? 'BACK TO DESIGN MODE' : 'BACK TO THE SHIFT'} <span>→</span></button></div>`;
    if (game.phase === 'gameover') {
      resetInputs();
      const retry = !!next && advanceFailed, won = game.endReason === 'delivered' && !retry;
      get('result-screen').dataset.outcome = retry ? 'retry' : won ? 'win' : 'loss';
      text(get('result-stamp'), retry ? '↻' : won ? '✓' : '×');
      text(get('result-tag'), retry ? 'ROUTE INTERRUPTED' : won ? 'GAME COMPLETE' : 'SHIFT ENDED');
      text(get('result-title'), retry ? 'Next stop is waiting.' : won ? 'Shift complete.' : 'You’re fired!');
      text(get('result-message'), retry ? `${next!.name} artwork could not load. Retry to continue your game.`
        : won ? 'Every order delivered. Your route is complete. The galaxy thanks you.'
        : game.endReason === 'tips' ? 'No remaining delivery can cover your losses. Time to clock out.'
        : 'Your last saucer was lost. Even the best pilots have a rough shift.');
      text(get('result-route'), `LAST STOP · ${game.level.name.toUpperCase()}`);
      text(get('result-bank'), money(game.bank));
      text(get('result-deliveries'), `${game.delivered} / ${game.totalOrders}`);
      text(get('result-best'), money(best));
      get('result-retry').hidden = !retry;
      window.scrollTo(0, 0); get('result-home').focus({ preventScroll: true });
    }
  }
}
let last = performance.now(), accumulator = 0, visualTime = 0;
const fixedStep = 1 / 120;
function frame(now: number) {
  const elapsed = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now;
  const joystickEnabled = document.hasFocus() && !document.hidden && !dialog.open
    && !get<HTMLDialogElement>('editor-export-dialog').open && !editor.active && !starting;
  const stick = joystick.poll(joystickEnabled);
  text(get('joystick-status'), stick.name ? `Joystick connected: ${stick.name}` : 'USB joystick: connect, then press a button to enable.');
  let joystickAction = false;
  if (stick.disconnected && (game.phase === 'playing' || game.phase === 'idle' || game.phase === 'countdown' || game.phase === 'crashed')) {
    pause(); joystickAction = true;
  } else if (stick.menu) {
    if (game.phase === 'ready') void start();
    else if (game.phase === 'gameover') { if (advanceFailed) void start(true); else showStartScreen(); }
    else pause();
    joystickAction = true;
  } else if (stick.gear) toggleGear();
  const input = controls(joystickAction ? { left: 0, right: 0, up: 0, down: 0 } : stick.controls);
  const frozen = game.editing || game.phase === 'paused' || game.phase === 'gameover';
  if (!frozen) visualTime += elapsed;
  accumulator += frozen ? 0 : elapsed;
  while (accumulator >= fixedStep) { game.step(fixedStep, input); accumulator -= fixedStep; }
  if (frozen) accumulator = 0;
  for (const event of game.events.splice(0)) {
    if (event.type === 'gameover' && event.endReason === 'delivered' && nextLevel(game.level, gameLevels)) continue;
    if (event.type !== 'gear' && event.type !== 'gameover' && event.type !== 'falling-obstacle-impact' && event.type !== 'lightning' && event.type !== 'lightning-arc') toast(event.message, event.type === 'arrival' || event.type === 'pickup' || event.type === 'delivery');
    renderer.burst(event); sound.play(event);
  }
  sound.update(game, input);
  renderer.draw(game, input, frozen ? 0 : elapsed, visualTime); updateHud();
  requestAnimationFrame(frame);
}
updateHud(); requestAnimationFrame(frame);
