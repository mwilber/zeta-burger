import { execFile } from 'node:child_process';
import { readlink, realpath } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { setTimeout } from 'node:timers/promises';
import path from 'node:path';

const exec = promisify(execFile);
const root = fileURLToPath(new URL('../', import.meta.url));

async function workingDirectory(pid) {
  if (process.platform === 'linux') return realpath(await readlink(`/proc/${pid}/cwd`));
  const { stdout } = await exec('lsof', ['-a', '-p', String(pid), '-d', 'cwd', '-Fn']);
  const directory = stdout.split('\n').find(line => line.startsWith('n'))?.slice(1);
  return directory ? realpath(directory) : undefined;
}

function alive(pid) {
  try { process.kill(pid, 0); return true; }
  catch (error) { if (error.code === 'ESRCH') return false; throw error; }
}

async function waitForExit(pid, timeout) {
  const deadline = Date.now() + timeout;
  while (alive(pid) && Date.now() < deadline) await setTimeout(50);
  return !alive(pid);
}

/** Match both old relative npm commands and absolute script paths, within this checkout. */
export async function stopProjectServers(projectRoot = root) {
  projectRoot = await realpath(projectRoot);
  const commands = new Set(['serve.mjs', 'dev.mjs'].flatMap(script =>
    ['node', process.execPath].flatMap(executable =>
      [`scripts/${script}`, `./scripts/${script}`, path.join(projectRoot, 'scripts', script)]
        .map(entry => `${executable} ${entry}`))));
  const { stdout } = await exec('ps', ['-ax', '-o', 'pid=,args=']);
  for (const line of stdout.split('\n')) {
    const match = line.match(/^\s*(\d+)\s+(.+?)\s*$/);
    if (!match) continue;
    const pid = Number(match[1]);
    if (pid === process.pid || !commands.has(match[2])) continue;
    let directory;
    try { directory = await workingDirectory(pid); }
    catch (error) { if (!alive(pid)) continue; throw error; }
    if (directory !== projectRoot) continue;
    console.log(`Stopping previous Zeta Burger server (PID ${pid})`);
    try { process.kill(pid, 'SIGTERM'); }
    catch (error) { if (error.code === 'ESRCH') continue; throw error; }
    if (await waitForExit(pid, 2000)) continue;
    try { process.kill(pid, 'SIGKILL'); }
    catch (error) { if (error.code === 'ESRCH') continue; throw error; }
    if (!await waitForExit(pid, 1000)) throw new Error(`Previous Zeta Burger server ${pid} did not exit`);
  }
}
