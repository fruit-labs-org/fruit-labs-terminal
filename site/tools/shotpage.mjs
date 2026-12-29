// node shotpage.mjs url out width height [fullpage] : page picture through Chrome's own protocol (ENGINE=path of a headless shell; never the installed Chrome)
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const [url, out, w, h, full, dark] = process.argv.slice(2); const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ftshot-'));
const p = spawn(process.env.ENGINE, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + dir, '--no-first-run', '--hide-scrollbars', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const ws = await new Promise((r) => p.stderr.on('data', (d) => { const m = /ws:\/\/\S+/.exec(d); if (m) r(m[0]); }));
const port = new URL(ws).port; const t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === 'page'); const s = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (s.onopen = r));
let id = 0; const wait = new Map(), errs = []; s.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) wait.get(d.id)?.(d.result ?? d.error); else if (d.method === 'Runtime.exceptionThrown') errs.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); else if (d.method === 'Log.entryAdded') errs.push(d.params.entry.text + ' ' + (d.params.entry.url || '')); };
const cdp = (method, params = {}) => new Promise((r) => { const i = ++id; wait.set(i, r); s.send(JSON.stringify({ id: i, method, params })); });
await cdp('Runtime.enable'); await cdp('Log.enable'); await cdp('Page.enable'); await cdp('Emulation.setDeviceMetricsOverride', { width: +w, height: +h, deviceScaleFactor: 1, mobile: +w < 600 });
if (dark) await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
await cdp('Page.navigate', { url }); await new Promise((r) => setTimeout(r, 4500));
const js = process.env.JS; if (js) { console.log(JSON.stringify((await cdp('Runtime.evaluate', { expression: js, awaitPromise: true, returnByValue: true })).result?.value)); await new Promise((r) => setTimeout(r, 1200)); }
const H = (await cdp('Runtime.evaluate', { expression: 'document.documentElement.scrollHeight+","+document.documentElement.scrollWidth' })).result.value; console.log('size', H);
const pic = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: !!+full, clip: +full ? { x: 0, y: 0, width: +w, height: +H.split(',')[0], scale: +full } : undefined }); fs.writeFileSync(out, Buffer.from(pic.data, 'base64')); console.log(errs.join('\n') || 'no errors'); p.kill(); setTimeout(() => { fs.rmSync(dir, { recursive: true, force: true }); process.exit(); }, 500);
