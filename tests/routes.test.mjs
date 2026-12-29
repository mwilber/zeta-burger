import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, PHYSICS, START_DELAY } from '../dist/src/engine.js';
import { LEVELS } from '../dist/src/levels.js';
const luna = LEVELS.find(level => level.id === 'luna');
const PADS = luna.pads;
const dt = 1/120;
function seek(game, x, y, landId = null) {
  const gear = landId !== null;
  if (game.ship.gear !== gear) game.toggleGear();
  for (let i = 0; i < 3600; i++) {
    const s = game.ship, dx = x - s.x, dy = y - s.y;
    const desiredX = Math.max(-110, Math.min(110, dx * 1.5));
    const desiredY = Math.max(-100, Math.min(55, (gear ? dy + 15 : dy) * 1.4));
    const controls = { left: !gear && s.vx > desiredX + .6, right: !gear && s.vx < desiredX - .6, up: s.vy > desiredY, down: false };
    game.step(dt, controls);
    if (game.phase !== 'playing') throw Error(`${game.events.at(-1)?.message} heading to ${x},${y}; ship ${JSON.stringify(s)}`);
    if (landId !== null && s.landed === landId) return;
    if (landId === null && Math.abs(dx) < 1.5 && Math.abs(dy) < 1.5 && Math.abs(s.vx) < 3 && Math.abs(s.vy) < 3) return;
  }
  throw Error(`Navigation timeout to ${x},${y}; ${JSON.stringify(game.ship)}`);
}
for (const target of luna.destinations) test(`Fly top center → restaurant → pad ${target} → restaurant without teleporting or losing a life`, () => {
  const game = new Game(() => target === 1 ? .75 : .25, luna); game.start('casual');
  for (let i = 0; i < START_DELAY / dt; i++) game.step(dt, { up: false, down: false, left: false, right: false });
  // Cross above the peaks before descending onto each deck.
  seek(game,640,125); seek(game,248,125); seek(game,248,300); seek(game,248,381,0);
  for(let i=0;i<3600 && !game.order;i++) game.step(dt,{up:false,down:false,left:false,right:false});
  if(game.order.target !== target) throw Error('Unexpected destination');
  for(let i=0;i<60;i++) game.step(dt,{up:true,down:false,left:false,right:false});
  seek(game,248,125);
  const pad=PADS.find(p=>p.id===target), px=pad.x+pad.width/2;
  seek(game,px,Math.min(125,pad.y-100));
  seek(game,px,pad.y-PHYSICS.footY,target);
  for(let i=0;i<120;i++) game.step(dt,{up:false,down:false,left:false,right:false});
  if(game.delivered!==1 || game.lives!==3) throw Error('Delivery did not complete');
  for(let i=0;i<60;i++) game.step(dt,{up:true,down:false,left:false,right:false});
  seek(game,px,125);
  seek(game,248,125); seek(game,248,381,0);
  for(let i=0;i<120;i++) game.step(dt,{up:false,down:false,left:false,right:false});
  assert.equal(game.lives, 3);
  assert.equal(game.delivered, 1);
  assert.ok(game.bank > 0);
  assert.ok(game.order, 'The restaurant loads another order after the round trip');
});
