import test from 'node:test';
import assert from 'node:assert/strict';
import { ScreenWakeLock } from '../dist/src/screen-wake-lock.js';

const settle = () => new Promise(resolve => setImmediate(resolve));
function sentinel() {
  const lock = new EventTarget();
  lock.releases = 0;
  lock.release = async () => { lock.releases++; lock.dispatchEvent(new Event('release')); };
  return lock;
}
function deferred() {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
}

test('active play holds one screen lock, pause releases it, and resume requests a new one', async () => {
  const locks = [];
  const wake = new ScreenWakeLock(() => ({ request: async type => {
    assert.equal(type, 'screen');
    const lock = sentinel(); locks.push(lock); return lock;
  } }));
  wake.setActive(false); assert.equal(locks.length, 0);
  wake.setActive(true); await settle();
  for (let frame = 0; frame < 120; frame++) wake.setActive(true);
  assert.equal(locks.length, 1); assert.equal(locks[0].releases, 0);
  wake.setActive(false); await settle();
  wake.setActive(false); assert.equal(locks[0].releases, 1);
  wake.setActive(true); await settle();
  assert.equal(locks.length, 2); assert.equal(locks[1].releases, 0);
  wake.setActive(false);
});

test('a request completing after pause or hiding the page is released immediately', async () => {
  const pending = deferred(), lock = sentinel();
  const wake = new ScreenWakeLock(() => ({ request: () => pending.promise }));
  wake.setActive(true); wake.setActive(false);
  pending.resolve(lock); await settle();
  assert.equal(lock.releases, 1);
});

test('a stale request cannot replace or release the lock acquired after resume', async () => {
  const first = deferred(), second = deferred(), oldLock = sentinel(), newLock = sentinel();
  const requests = [first, second];
  const wake = new ScreenWakeLock(() => ({ request: () => requests.shift().promise }));
  wake.setActive(true); wake.setActive(false); wake.setActive(true);
  second.resolve(newLock); await settle();
  first.resolve(oldLock); await settle();
  assert.equal(oldLock.releases, 1); assert.equal(newLock.releases, 0);
  wake.setActive(false); await settle();
  assert.equal(newLock.releases, 1);
});

test('unsupported or denied wake locks do not interrupt play or retry each frame', async () => {
  const unsupported = new ScreenWakeLock(() => undefined);
  unsupported.setActive(true); await settle(); unsupported.setActive(false);
  for (const request of [() => { throw new Error('Blocked'); }, async () => { throw new Error('Power saving'); }]) {
    let calls = 0;
    const wake = new ScreenWakeLock(() => ({ request: () => { calls++; return request(); } }));
    wake.setActive(true); await settle();
    for (let frame = 0; frame < 120; frame++) wake.setActive(true);
    assert.equal(calls, 1);
    wake.setActive(false); wake.setActive(true); await settle();
    assert.equal(calls, 2);
    wake.setActive(false);
  }
});

test('browser releases are respected until the next resume', async () => {
  const locks = [];
  const wake = new ScreenWakeLock(() => ({ request: async () => {
    const lock = sentinel(); locks.push(lock); return lock;
  } }));
  wake.setActive(true); await settle();
  await locks[0].release();
  wake.setActive(true); await settle(); assert.equal(locks.length, 1);
  wake.setActive(false); assert.equal(locks[0].releases, 1);
  wake.setActive(true); await settle(); assert.equal(locks.length, 2);
  wake.setActive(false);
});

test('release failures are contained and do not prevent the next request', async () => {
  let calls = 0;
  const wake = new ScreenWakeLock(() => ({ request: async () => {
    calls++;
    const lock = sentinel(); lock.release = async () => { throw new Error('Already released'); };
    return lock;
  } }));
  wake.setActive(true); await settle(); wake.setActive(false); await settle();
  wake.setActive(true); await settle(); assert.equal(calls, 2);
  wake.setActive(false); await settle();
});
