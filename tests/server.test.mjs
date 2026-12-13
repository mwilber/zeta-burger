import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm, copyFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { request } from 'node:http';
import { spawn } from 'node:child_process';
import { createStaticServer } from '../scripts/serve.mjs';

test('startup replaces this checkout’s old dev and production servers while preserving another checkout’s server', { timeout: 15000 }, async t => {
  const folder = await mkdtemp(path.join(tmpdir(), 'zeta server-'));
  const other = await mkdtemp(path.join(tmpdir(), 'other-zeta-server-'));
  const children = [];
  t.after(async () => {
    for (const child of children) {
      if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
      await child.exited;
    }
    await Promise.all([folder, other].map(directory => rm(directory, { recursive: true, force: true })));
  });
  for (const directory of [folder, other]) {
    await mkdir(path.join(directory, 'scripts')); await mkdir(path.join(directory, 'dist'));
    await writeFile(path.join(directory, 'dist/index.html'), 'Zeta Burger startup test');
    for (const script of ['serve.mjs', 'server-processes.mjs']) {
      await copyFile(new URL(`../scripts/${script}`, import.meta.url), path.join(directory, 'scripts', script));
    }
  }
  // A previous dev server predates the new startup helper and uses a relative command.
  await writeFile(path.join(folder, 'scripts/dev.mjs'), `
    import { createServer } from 'node:http';
    const server = createServer((req, res) => res.end('old dev server'));
    server.listen(Number(process.env.PORT), '0.0.0.0', () => console.log('ready'));
    process.on('SIGTERM', () => server.close());
  `);
  async function freePort() {
    const socket = createStaticServer();
    await new Promise(resolve => socket.listen(0, '127.0.0.1', resolve));
    const port = socket.address().port;
    await new Promise(resolve => socket.close(resolve));
    return port;
  }
  async function launch(directory, port, script = 'serve.mjs') {
    const child = spawn(process.execPath, [`scripts/${script}`], {
      cwd: directory, env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe']
    });
    child.exited = new Promise(resolve => child.once('exit', (code, signal) => resolve({ code, signal })));
    children.push(child);
    let output = '';
    child.stdout.on('data', chunk => { output += chunk; });
    child.stderr.on('data', chunk => { output += chunk; });
    await new Promise((resolve, reject) => {
      child.on('error', reject);
      child.stdout.on('data', () => { if (/ready|listening on port/.test(output)) resolve(); });
      child.once('exit', () => reject(new Error(`Server exited before listening: ${output}`)));
    });
    return child;
  }
  const otherPort = await freePort(), unrelated = await launch(other, otherPort);
  const port = await freePort(), dev = await launch(folder, port, 'dev.mjs');
  const first = await launch(folder, port);
  assert.equal((await dev.exited).code, 0);
  const second = await launch(folder, port);
  assert.equal((await first.exited).code, 0);
  assert.equal(second.exitCode, null);
  assert.equal(unrelated.exitCode, null); assert.equal(unrelated.signalCode, null);
  assert.equal(await (await fetch(`http://127.0.0.1:${port}`)).text(), 'Zeta Burger startup test');
  assert.equal(await (await fetch(`http://127.0.0.1:${otherPort}`)).text(), 'Zeta Burger startup test');
});

test('production server serves the game and protects the static root', async (t) => {
  const folder = await mkdtemp(path.join(tmpdir(), 'zeta-server-'));
  const base = path.join(folder, 'dist');
  await mkdir(base);
  await writeFile(path.join(folder, 'secret.txt'), 'private');
  await writeFile(path.join(base, 'index.html'), '<h1>Zeta Burger</h1>');
  await writeFile(path.join(base, 'main.js'), 'export {};');
  await writeFile(path.join(base, 'manifest.json'), '{}');
  await writeFile(path.join(base, 'seeker.svg'), '<svg/>');
  const server = createStaticServer(base);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await rm(folder, { recursive: true, force: true });
  });
  const get = (url, method = 'GET') => new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port: server.address().port, path: url, method }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString() }));
    });
    req.on('error', reject);
    req.end();
  });
  const index = await get('/?level=4');
  assert.equal(index.status, 200);
  assert.equal(index.body, '<h1>Zeta Burger</h1>');
  assert.equal(index.headers['cache-control'], 'no-cache');
  for (const [url, type] of [['/main.js', 'text/javascript'], ['/manifest.json', 'application/json'], ['/seeker.svg', 'image/svg+xml']]) {
    const asset = await get(url);
    assert.equal(asset.status, 200);
    assert.ok(asset.headers['content-type'].startsWith(type));
  }
  const head = await get('/', 'HEAD');
  assert.equal(head.status, 200);
  assert.equal(head.body, '');
  assert.equal(head.headers['content-length'], index.headers['content-length']);
  assert.equal((await get('/missing.svg')).status, 404);
  assert.equal((await get('/%2e%2e%2fsecret.txt')).status, 403);
  assert.equal((await get('/%ZZ')).status, 400);
  assert.equal((await get('/%00')).status, 400);
  const post = await get('/', 'POST');
  assert.equal(post.status, 405);
  assert.equal(post.headers.allow, 'GET, HEAD');
});
