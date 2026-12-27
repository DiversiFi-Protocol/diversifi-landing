// Shared by the end-to-end tests: builds the site and serves the build through the real Worker under `wrangler dev`.
// Every build writes the same out/ folder, so `npm run test:e2e` runs the test files one at a time.

import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

export const ROOT = path.resolve(import.meta.dirname, '..');

/** `npm run build` with `settings` added to the environment, and BLOG_CONTENT_DIR and NEXT_PUBLIC_SITE_URL only from them. */
export function build(settings = {}) {
  const { BLOG_CONTENT_DIR, NEXT_PUBLIC_SITE_URL, ...env } = process.env;
  const run = spawnSync('npm', ['run', 'build'], { cwd: ROOT, env: { ...env, ...settings }, encoding: 'utf8' });
  return { status: run.status, output: `${run.stdout}\n${run.stderr}` };
}

function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

/** One request to the local server, naming `host` in the Host header as a browser at that address would. */
function request(port, host, pathname, method = 'GET') {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path: pathname, method, headers: { host } }, res => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', chunk => { body += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
    });
    req.on('error', reject);
    req.end();
  });
}

/** Builds the site with the settings `settingsFor(port)` returns and serves it until `stop()`. */
export async function serveSite(settingsFor = () => ({})) {
  const port = await freePort();
  const result = build(settingsFor(port));
  assert.equal(result.status, 0, result.output);

  // --infer-origin-from-routes=false keeps each request's own Host header; without it wrangler dev rewrites every
  // request to the first custom domain in wrangler.jsonc. A fresh --persist-to folder starts the Worker's cache empty,
  // so no llms.txt built for an earlier run's port is served from it.
  const state = mkdtempSync(path.join(os.tmpdir(), 'site-wrangler-state-'));
  const args = ['wrangler', 'dev', '--port', String(port), '--ip', '127.0.0.1', '--inspector-port', '0', '--infer-origin-from-routes=false', '--persist-to', state];
  const server = spawn('npx', args, { cwd: ROOT, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
  const stop = () => {
    // wrangler dev runs its runtime as child processes; the group holds them all.
    if (server.exitCode === null) process.kill(-server.pid, 'SIGTERM');
    rmSync(state, { recursive: true, force: true });
  };
  let log = '';
  server.stdout.on('data', chunk => { log += chunk; });
  server.stderr.on('data', chunk => { log += chunk; });
  try {
    for (let attempt = 0; ; attempt++) {
      if (server.exitCode !== null) assert.fail(`wrangler dev exited:\n${log}`);
      const ready = await request(port, `127.0.0.1:${port}`, '/robots.txt').then(() => true, () => false);
      if (ready) break;
      if (attempt > 120) assert.fail(`wrangler dev did not start:\n${log}`);
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  } catch (error) {
    stop();
    throw error;
  }
  return { port, stop, request: (host, pathname, method) => request(port, host, pathname, method) };
}
