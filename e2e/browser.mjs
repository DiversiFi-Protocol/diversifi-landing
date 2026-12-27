// Shared by the end-to-end tests: opens pages in an installed Chromium over its DevTools protocol, for tests of how a
// page is laid out. Node's own WebSocket is enough for that, so the site needs no browser automation package.

import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/** CHROMIUM_PATH, or the newest Chromium that Playwright has downloaded for this user, or an installed Chrome. */
function chromiumPath() {
  if (process.env.CHROMIUM_PATH) return process.env.CHROMIUM_PATH;
  const downloads = path.join(os.homedir(), process.platform === 'darwin' ? 'Library/Caches' : '.cache', 'ms-playwright');
  const versionOf = folder => Number(folder.split('-').at(-1));
  const downloaded = (existsSync(downloads) ? readdirSync(downloads) : [])
    .filter(folder => folder.startsWith('chromium_headless_shell-'))
    .sort((a, b) => versionOf(b) - versionOf(a))
    .flatMap(folder => readdirSync(path.join(downloads, folder)).map(build => path.join(downloads, folder, build, 'chrome-headless-shell')));
  const installed = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'];
  const found = [...downloaded, ...installed].find(file => existsSync(file));
  if (!found) throw new Error('No Chromium found: set CHROMIUM_PATH to one, or run `npx playwright install chromium-headless-shell`');
  return found;
}

/** Starts Chromium. `open` gives a page of its own for each address; `close` ends the browser. */
export async function startBrowser() {
  const profile = mkdtempSync(path.join(os.tmpdir(), 'site-chromium-'));
  const chromium = spawn(chromiumPath(), [
    '--headless', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--hide-scrollbars',
    // An installed Chrome would otherwise ask for the keychain on macOS.
    '--use-mock-keychain', '--password-store=basic',
    'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  const exited = new Promise(resolve => { chromium.once('exit', resolve); });
  const address = await new Promise((resolve, reject) => {
    let log = '';
    chromium.stderr.on('data', chunk => {
      log += chunk;
      const listening = log.match(/DevTools listening on (ws:\S+)/);
      if (listening) resolve(listening[1]);
    });
    chromium.once('error', reject);
    chromium.once('exit', () => reject(new Error(`Chromium ended before it was ready:\n${log}`)));
  });

  const socket = new WebSocket(address);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', () => reject(new Error('Chromium refused the DevTools connection')), { once: true });
  });
  let lastId = 0;
  const waiting = new Map();
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);
    if (!message.id) return; // An event, which no caller asks for.
    const { method, resolve, reject } = waiting.get(message.id);
    waiting.delete(message.id);
    if (message.error) reject(new Error(`${method}: ${message.error.message}`)); else resolve(message.result);
  });
  socket.addEventListener('close', () => {
    for (const { method, reject } of waiting.values()) reject(new Error(`${method}: Chromium closed`));
    waiting.clear();
  });
  const send = (method, params = {}, sessionId = undefined) => new Promise((resolve, reject) => {
    waiting.set(++lastId, { method, resolve, reject });
    socket.send(JSON.stringify({ id: lastId, method, params, sessionId }));
  });

  return {
    /** Opens `url` in a window of the given size, with less motion asked for, so nothing on the page is mid-animation. */
    async open(url, { width, height, phone = false }) {
      const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
      const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
      const tell = (method, params) => send(method, params, sessionId);
      await tell('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: phone });
      await tell('Emulation.setTouchEmulationEnabled', { enabled: phone });
      await tell('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
      const { errorText } = await tell('Page.navigate', { url });
      if (errorText) throw new Error(`${url}: ${errorText}`);

      const page = {
        /** Runs `read` in the page, where it sees nothing of the test's own scope, and returns its result as JSON. */
        async evaluate(read) {
          const { result, exceptionDetails } = await tell('Runtime.evaluate', { expression: `(${read})()`, awaitPromise: true, returnByValue: true });
          if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
          return result.value;
        },
        /** Waits up to 20 seconds until `read` returns true in the page. */
        async until(read) {
          const deadline = Date.now() + 20_000;
          while (!await page.evaluate(read)) {
            if (Date.now() > deadline) throw new Error(`${url} at ${width}px never came to: ${read}`);
            await page.evaluate(() => new Promise(resolve => { setTimeout(resolve, 50); }));
          }
        },
        close: () => send('Target.closeTarget', { targetId }),
      };
      return page;
    },
    async close() {
      // Its answer can be lost as the browser goes, so the end of the process is what counts.
      send('Browser.close').catch(() => {});
      await exited;
      // Its helper processes can write to the profile for a moment longer.
      rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    },
  };
}
