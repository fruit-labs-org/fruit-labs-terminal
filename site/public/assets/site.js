import { windowHTML, esc } from '/assets/term.js';
import { sprites, places, PIC, fit, rand } from '/assets/grapes.js';
import { THEMES } from '/assets/themes.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- download button for this computer ---------- */
{ const ua = navigator.userAgent, os = /Windows/.test(ua) ? 'win' : /Mac/.test(ua) && !navigator.maxTouchPoints ? 'mac' : /Linux/.test(ua) && !/Android/.test(ua) ? 'linux' : '';
  if (os) { const names = { win: 'Windows', mac: 'Mac', linux: 'Linux' }; $$('[data-get]').forEach((a) => { a.textContent = `Download for ${names[os]}`; }); const row = $(`[data-os="${os}"]`); row?.classList.add('mine'); } }

/* ---------- grape dots in the first screen ---------- */
{ const cv = $('#grapes'), g = cv.getContext('2d'), sp = sprites(72), N = innerWidth < 800 ? 230 : 420; let W, H, S, pics, at = 0, from, since = 0, mx = -999, my = -999, seen = true;
  const names = ['prompt', 'bunch', 'globe', 'phone', 'tick'];
  const make = () => { const rows = innerWidth < 800 ? 20 : 26; pics = names.map((n) => fit(places(PIC[n], rows, 1.35), N, (i) => rand(i, 4)).map(([x, y]) => [x, y])); };
  const size = () => { const d = Math.min(devicePixelRatio, 2); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); S = Math.min(H * .92, W * .72); };
  const pos = Array.from({ length: N }, (_, i) => [rand(i) * 2 - 1, rand(i, 2) * 2 - 1.8, 0, 0]);
  const draw = (t) => {
    g.clearRect(0, 0, W, H); const r = S / (innerWidth < 800 ? 20 : 26) * .52;
    for (let i = 0; i < N; i++) { const p = pos[i], [tx, ty] = pics[at][i], w = Math.max(0, Math.min(1, (t - since - rand(i, 3) * 500) / 60)), bob = calm ? 0 : Math.sin(t / 900 + tx * 5 + ty * 3) * .006;
      if (calm) { p[0] = tx; p[1] = ty; } else { p[2] += ((tx - p[0]) * .045 + (ty * 0)) * w; p[3] += (ty + bob - p[1]) * .045 * w; const dx = W / 2 + p[0] * S - mx, dy = H / 2 + p[1] * S - my, q = dx * dx + dy * dy, R = 90; if (q < R * R) { const k = (1 - Math.sqrt(q) / R) * .006; p[2] += dx / R * k * 2; p[3] += dy / R * k * 2; } p[2] *= .8; p[3] *= .8; p[0] += p[2]; p[1] += p[3]; }
      const k = (i * 7 + Math.round(tx * 9)) % 5, s = r * (1.9 + rand(i, 8) * .24); g.drawImage(sp[(k + 5) % 5], W / 2 + p[0] * S - s / 2, H / 2 + p[1] * S - s / 2, s, s); } };
  const loop = (t) => { if (!seen) return; if (t - since > 4200) { at = (at + 1) % names.length; since = t; } draw(t); requestAnimationFrame(loop); };
  make(); size(); addEventListener('resize', () => { size(); if (calm) draw(0); });
  $('.hero').addEventListener('pointermove', (e) => { const b = cv.getBoundingClientRect(); mx = e.clientX - b.left; my = e.clientY - b.top; });
  if (calm) draw(0); else { requestAnimationFrame(loop); new IntersectionObserver(([e]) => { const was = seen; seen = e.isIntersecting; if (seen && !was) requestAnimationFrame(loop); }).observe(cv); } }

/* ---------- the working demo ---------- */
const cur = '<i class="cur"></i>', PS = '<span class="d">~/work/shop</span> <span class="p">main</span>\n<span class="g">❯</span> ';
const CARD = '<span class="r">Card fee missing in checkout total</span>';
const S = {
  live: true, sel: 'a', tab: 0, cpu: 4, mem: '1.1 GB', find: '', side: true,
  groups: [
    { name: 'Website', color: '#f0525f', items: [
      { id: 'a', ic: 'C', name: 'Checkout page', st: 'run', dir: 'shop', mem: '412 MB', tabs: ['Checkout page'], out: [`${PS}claude\n\n<b>&gt; Make the checkout page load faster</b>\n\n<span class="y">●</span> The page loads every product image at full size.\n  I will resize them and load the rest when they scroll in.\n\n<span class="g">●</span> Edited <b>src/checkout.tsx</b>   <span class="g">+18</span> <span class="r">−7</span>\n<span class="g">●</span> Edited <b>src/image.tsx</b>      <span class="g">+31</span>\n\n<span class="b">✳</span> Running the tests…`] },
      { id: 'b', ic: 'X', name: 'Codex', st: 'ask', dir: 'shop', mem: '188 MB', tabs: ['Codex'], out: [`${PS}codex\n\n<b>&gt; Remove the old payment code</b>\n\n  I found 3 files nobody uses any more.\n\n<span class="y">?</span> Delete <b>pay-old.ts</b>, <b>pay-old.css</b> and <b>pay-old.test.ts</b>?\n\n  <button class="key" data-act="yes">Yes, delete</button>  <button class="key" data-act="no">No, keep them</button>`] },
      { id: 'c', ic: 'S', name: 'Dev server', st: 'on', label: 'node', dir: 'shop', mem: '240 MB', tabs: ['Dev server'], out: [`${PS}npm run dev\n\n  ready in <b>312 ms</b>\n  <span class="b">http://localhost:3000</span>\n\n<span class="d">GET /          200  8 ms\nGET /checkout  200 11 ms</span>`] }] },
    { name: 'API', color: '#f5a524', items: [
      { id: 'd', ic: 'O', name: 'Fix login', st: 'done', dir: 'api', mem: '301 MB', tabs: ['Fix login'], out: [`<span class="d">~/work/api</span> <span class="p">main</span>\n<span class="g">❯</span> opencode\n\n<b>&gt; People get logged out after one minute</b>\n\n<span class="g">●</span> The session time was in seconds, not milliseconds.\n<span class="g">●</span> Edited <b>src/session.ts</b>  <span class="g">+1</span> <span class="r">−1</span>\n\n  42 tests passed. Done.`] },
      { id: 'e', ic: 'S', name: 'Shell', st: 'idle', dir: 'api', mem: '9 MB', tabs: ['Shell'], out: [''], hist: 'Type <b>help</b> and press Enter.\n' }] }],
};
const el = $('#demo'), all = () => S.groups.flatMap((g) => g.items), now = () => all().find((s) => s.id === S.sel);
const PAGE = { web: `<div class="web"><div class="ad">‹ › ↻ <span>localhost:3000/checkout</span></div><div class="pg shop"><b>Peach &amp; Plum</b><h5>Your basket</h5><p>2 × Alphonso mango <i>₹480</i></p><p>1 × Black grapes <i>₹160</i></p><p class="t">Total <i>₹640</i></p><u>Pay now</u></div></div>` };
let typed = '', n = 0;
const pane = (s) => { const o = s.out[s.t || 0] ?? ''; if (o.startsWith('<div class="web"')) return o.replace('class="web"', 'class="pane web"'); return `<div class="pane" ${s.hist != null && !s.t ? 'tabindex="0" data-shell aria-label="Demo shell. Type a command."' : ''}>${s.hist != null && !s.t ? s.hist + `<span class="d">~/work/api</span> <span class="g">❯</span> ${esc(typed)}` : o}${s.st === 'ask' ? '' : cur}</div>`; };
const show = () => {
  const s = now(), keep = document.activeElement, f = keep?.matches?.('#demo [data-find]') ? keep.selectionStart : -1, sh = keep?.matches?.('#demo [data-shell]');
  S.tabs = s.tabs; S.tab = s.t || 0; all().forEach((x) => { x.n = x.tabs.length; });
  S.body = pane(s) + (S.split ? '<div class="pane"><span class="d">~/work/shop</span> <span class="g">❯</span> </div>' : '');
  el.innerHTML = windowHTML(S); if (f >= 0) { const i = $('[data-find]', el); i.focus(); i.setSelectionRange(f, f); } if (sh) $('[data-shell]', el)?.focus({ preventScroll: true });
  const w = all().filter((x) => x.st === 'ask').length; $('#hint').textContent = w ? 'One session is orange. It is waiting for you. Click it.' : S.hint || 'Nothing is waiting for you now. Try the globe, the split buttons or Mission Control.';
};
const toast = (t) => { S.toast = t; show(); clearTimeout(toast.t); toast.t = setTimeout(() => { S.toast = ''; show(); }, 1800); };
const theme = (i) => { const [name, fg, bg, cu, a] = THEMES[i], d = $$('.ft'); d.forEach((e) => { const v = { bg: '#' + bg, fg: '#' + fg, cur: '#' + cu, red: '#' + a[1], ok: '#' + a[2], warn: '#' + a[3], blue: '#' + a[4], vio: '#' + a[5], side: `color-mix(in srgb,#${fg} 6%,#${bg})`, sel: `color-mix(in srgb,#${fg} 15%,#${bg})`, dim: `color-mix(in srgb,#${fg} 62%,#${bg})` }; for (const k in v) e.style.setProperty('--' + k, v[k]); }); theme.i = i; $('#tname').textContent = name; $$('#themes button').forEach((b, k) => b.setAttribute('aria-pressed', k === i)); };
const open = (ic, name, out) => { const s = { id: 'n' + ++n, ic, name, st: ic === 'S' ? 'idle' : 'ask', dir: 'shop', mem: '6 MB', tabs: [name], out: [out], hist: ic === 'S' ? '' : undefined }; (S.groups.findLast((g) => !g.items.length) || S.groups[0]).items.push(s); S.sel = s.id; S.over = false; S.find = ''; show(); };
const ACT = {
  ses: (v) => { S.sel = v; S.over = false; const s = now(); if (s.st === 'done') { s.st = 'idle'; } show(); },
  tab: (v) => { now().t = +v; show(); }, shut: (v) => { const s = now(); s.tabs.splice(+v, 1); s.out.splice(+v, 1); s.t = 0; show(); },
  yes: () => answer('Deleted 3 files.'), no: () => answer('Kept them. Nothing changed.'),
  new: () => open('S', 'New session'), agent: (v) => { const N = { C: 'Claude Code', X: 'Codex', O: 'OpenCode', R: 'Cursor Agent' }; open(v, N[v], `<span class="d">~/work/shop</span> <span class="p">main</span>\n<span class="g">❯</span> ${N[v]}\n\n  Hello. What shall we build today?`); },
  web: () => { const s = now(); s.tabs.push('Browser'); s.out.push(PAGE.web); s.t = s.tabs.length - 1; show(); },
  right: () => { S.split = S.split === 'h' ? '' : 'h'; show(); }, downs: () => { S.split = S.split === 'v' ? '' : 'v'; show(); },
  big: () => el.parentElement.classList.toggle('big'), side: () => { S.side = !S.side; show(); }, grid: () => { S.over = !S.over; show(); },
  grp: () => { S.groups.push({ name: `Group ${S.groups.length + 1}`, color: ['#5fcb7a', '#5aa9ff', '#c77dff'][S.groups.length % 3], items: [] }); S.over = false; toast('Groups keep projects apart'); }, cmd: () => toast('Every command, one search'), theme: () => theme(((theme.i || 0) + 1) % THEMES.length),
};
const answer = (t) => { const s = now(); s.out[0] = s.out[0].replace(/<span class="y">\?[\s\S]*/, `<span class="g">●</span> ${t}\n`); s.st = 'run'; show(); setTimeout(() => { s.st = S.sel === s.id ? 'idle' : 'done'; s.out[0] += '\n  All tests pass. Done.'; S.hint = 'That is the whole idea: orange, you answer, it carries on.'; show(); }, 2200); };
const SAY = { help: 'Try: ls, open grapes.png, browse, theme, clear', ls: 'grapes.png  menu.pdf  notes.md  src', 'fruit-terminal --version': 'fruit-terminal 0.1.0', whoami: 'you' };
const run = (c) => { const s = now(); const p = `<span class="d">~/work/api</span> <span class="g">❯</span> ${esc(c)}\n`; typed = ''; if (c === 'clear') s.hist = ''; else if (c === 'browse') { s.hist += p; return ACT.web(); } else if (c === 'theme') { s.hist += p; ACT.theme(); s.hist += `<span class="d">${THEMES[theme.i][0]}</span>\n`; } else if (/^open /.test(c)) { s.hist += p; s.tabs.push(esc(c.slice(5))); s.out.push('<div class="web"><div class="pg art"><img src="/favicon.svg" alt="The Fruit Terminal logo"></div></div>'); s.t = s.tabs.length - 1; } else s.hist += p + (c ? (SAY[c] ? SAY[c] : `<span class="r">not in this demo:</span> ${esc(c)}`) + '\n' : ''); show(); };
el.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b) { e.preventDefault(); ACT[b.dataset.act]?.(b.dataset.v); } });
el.addEventListener('input', (e) => { if (e.target.matches('[data-find]')) { S.find = e.target.value; show(); } });
el.addEventListener('keydown', (e) => { if (!e.target.matches('[data-shell]') || e.metaKey || e.ctrlKey || e.altKey) return; if (e.key === 'Enter') run(typed.trim()); else if (e.key === 'Backspace') { typed = typed.slice(0, -1); show(); } else if (e.key.length === 1) { typed += e.key; show(); } else return; e.preventDefault(); });
$('#themes').innerHTML = THEMES.map(([name, fg, bg, , a], i) => `<button style="background:#${bg};color:#${fg}" data-i="${i}" aria-pressed="false" title="${name}"><span>${name}</span><i>${[1, 2, 3, 4, 5].map((k) => `<b style="background:#${a[k]}"></b>`).join('')}</i></button>`).join('');
$('#themes').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) theme(+b.dataset.i); });
show(); theme(0);

/* ---------- fifty at once ---------- */
{ const c = $('#fifty'), L = ['build', 'test', 'agent', 'server', 'logs']; c.innerHTML = Array.from({ length: 50 }, (_, i) => `<i class="${i === 23 ? 'ask' : i % 9 === 4 ? 'done' : ''}"><b></b><u style="width:${30 + rand(i) * 60}%"></u><u style="width:${20 + rand(i, 2) * 70}%"></u><u style="width:${10 + rand(i, 3) * 60}%"></u></i>`).join(''); }

/* ---------- copy buttons, page theme ---------- */
document.addEventListener('click', async (e) => { const b = e.target.closest('[data-copy]'); if (!b) return; const t = $(b.dataset.copy).textContent; try { await navigator.clipboard.writeText(t); b.textContent = 'Copied'; } catch { b.textContent = 'Press ⌘C'; getSelection().selectAllChildren($(b.dataset.copy)); } setTimeout(() => { b.textContent = 'Copy'; }, 1600); });
$('#mode').addEventListener('click', () => { const r = document.documentElement, d = r.dataset.theme ? r.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; r.dataset.theme = d ? 'light' : 'dark'; try { localStorage.setItem('theme', r.dataset.theme); } catch {} });
