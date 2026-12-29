// A drawing of the Fruit Terminal window, made from plain data. The website and the film both use it.
const I = (d, w = 1.6) => `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const ICON = {
  plus: I('<path d="M10 4v12M4 10h12"/>'), globe: I('<circle cx="10" cy="10" r="6.5"/><path d="M3.5 10h13M10 3.5c4 4 4 9 0 13M10 3.5c-4 4-4 9 0 13"/>'),
  right: I('<rect x="3.5" y="4" width="13" height="12" rx="2"/><path d="M10 4v12"/>'), down: I('<rect x="3.5" y="4" width="13" height="12" rx="2"/><path d="M3.5 10h13"/>'),
  expand: I('<path d="M11.5 4H16v4.5M8.500 16H4v-4.500M16 4l-5 5M4 16l5-5"/>'), cmd: I('<path d="M7.500 7.500h5v5h-5zM7.500 7.500H5.800A1.800 1.800 0 1 1 7.500 5.700zM12.500 7.500V5.700a1.800 1.800 0 1 1 1.700 1.800zM12.500 12.500h1.700a1.800 1.800 0 1 1-1.700 1.800zM7.500 12.500v1.800a1.800 1.800 0 1 1-1.700-1.800z"/>'),
  gear: I('<circle cx="10" cy="10" r="2.400"/><path d="M10 3.200v2M10 14.800v2M3.200 10h2M14.800 10h2M5.200 5.200l1.400 1.400M13.400 13.400l1.400 1.400M5.200 14.800l1.400-1.400M13.400 6.600l1.400-1.400"/>'),
  side: I('<rect x="3" y="4" width="14" height="12" rx="2"/><path d="M8 4v12M5 7h1M5 9.500h1"/>'), grid: I('<rect x="4" y="4" width="5" height="5" rx="1"/><rect x="11" y="4" width="5" height="5" rx="1"/><rect x="4" y="11" width="5" height="5" rx="1"/><rect x="11" y="11" width="5" height="5" rx="1"/>'),
  folder: I('<path d="M3 6.500V15h13V7.500H9.500L8 5.500H3z"/>'), find: I('<circle cx="9" cy="9" r="4.500"/><path d="m12.500 12.500 3.500 3.500"/>'),
  pen: I('<path d="m5 15 1-3 7.500-7.500 2 2L8 14z"/>'), x: I('<path d="m6 6 8 8M14 6l-8 8"/>'), chev: I('<path d="m6 8 4 4 4-4"/>'), back: I('<path d="m12 5-5 5 5 5"/>'), fwd: I('<path d="m8 5 5 5-5 5"/>'), again: I('<path d="M15.500 10a5.500 5.500 0 1 1-1.600-3.900M15.500 3.500v3h-3"/>'),
};
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const LABEL = { run: 'Working', done: 'Done', ask: 'Needs you', idle: 'Idle', on: '' };
export const mark = (st) => st === 'run' ? '<i class="spin"></i>' : `<i class="dot ${st}"></i>`;
const card = (s, sel) => `<button class="ses ${s.id === sel ? 'sel' : ''} st-${s.st}" data-act="ses" data-v="${s.id}"><b class="ic ${s.ic}">${{ C: 'C', X: 'X', O: 'O', R: 'R' }[s.ic] || '&gt;'}</b><span class="nm">${esc(s.name)}</span><span class="mem">${s.mem || ''}</span><span class="sub">${mark(s.st)}<em>${esc(s.label || LABEL[s.st])}</em>${s.dir ? `<span class="dir">· ${esc(s.dir)}</span>` : ''}${s.n > 1 ? `<span class="dir">· ${s.n} tabs</span>` : ''}</span></button>`;

/** @param st {{groups, sel, tabs, tab, body, find, side, over, shorts, cpu, mem, cls}} */
export function windowHTML(st) {
  const q = (st.find || '').toLowerCase();
  const hit = (g) => g.items.filter((s) => !q || s.name.toLowerCase().includes(q) || g.name.toLowerCase().includes(q));
  const groups = st.groups.map((g) => {
    const items = hit(g); if (!items.length && (q || g.items.length)) return '';
    const n = g.items.filter((s) => s.st === 'ask').length;
    return `<div class="grp"><div class="gh">${ICON.chev}<i class="dot" style="background:${g.color}"></i><span>${esc(g.name)}</span><em class="${n ? 'warn' : ''}">${n || g.items.length}</em></div>${items.map((s) => card(s, st.sel)).join('')}</div>`;
  }).join('');
  const tabs = st.tabs && st.tabs.length > 1
    ? `<div class="tabs">${st.tabs.map((t, i) => `<button class="${i === st.tab ? 'on' : ''}" data-act="tab" data-v="${i}">${esc(t)}${i ? `<u data-act="shut" data-v="${i}">${ICON.x}</u>` : ''}</button>`).join('')}</div>`
    : `<div class="ttl">${esc(st.tabs?.[0] || 'Fruit Terminal')}</div>`;
  const B = (a, i, l) => `<button data-act="${a}" aria-label="${l}" title="${l}">${ICON[i]}</button>`;
  return `<div class="bar"><span class="lights"><i></i><i></i><i></i></span>${tabs}<div class="tools">${B('new', 'plus', 'New session')}${B('web', 'globe', 'Open browser')}${B('right', 'right', 'Split right')}${B('downs', 'down', 'Split down')}${B('big', 'expand', 'Expand window')}${B('cmd', 'cmd', 'Commands')}${B('theme', 'gear', 'Next theme')}</div></div>
<div class="mid ${st.side === false ? 'noside' : ''}"><aside><div class="sh"><b>Sessions</b>${B('side', 'side', 'Shrink sidebar')}${B('grid', 'grid', 'Mission Control')}${B('grp', 'folder', 'New group')}${B('new', 'plus', 'New session')}</div>
<label class="find">${ICON.find}${st.live ? `<input data-find placeholder="Search sessions" value="${esc(st.find || '')}" aria-label="Search sessions in the demo">` : `<span class="${q ? '' : 'ph'}">${esc(st.find || 'Search sessions')}</span>`}</label>
<div class="list">${groups || '<p class="none">No session found</p>'}</div>
<div class="foot"><div class="sc">${(st.shorts || ['C', 'X', 'O', 'R']).map((k) => `<button class="ic ${k}" data-act="agent" data-v="${k}" aria-label="Start ${{ C: 'Claude Code', X: 'Codex', O: 'OpenCode', R: 'Cursor Agent' }[k] || k}">${k}</button>`).join('')}<button class="ic add" data-act="new" aria-label="Add shortcut">+</button></div><div class="cm">CPU ${st.cpu ?? 3}% &nbsp; Memory ${st.mem || '1.1 GB'}<span>${ICON.pen}</span></div></div></aside>
<main>${st.over ? overHTML(st) : `<div class="body ${st.split || ''}">${st.body || ''}</div>`}</main></div>${st.toast ? `<div class="toast">${esc(st.toast)}</div>` : ''}`;
}
const PRE = { C: ['Edited src/checkout.tsx', '+18 −7', 'Running the tests…'], X: ['Read 12 files', 'Plan ready', ''], O: ['login.ts fixed', '42 tests passed', ''], R: ['Searching docs', '…', ''], S: ['npm run dev', 'ready in 312 ms', 'GET / 200'] };
function overHTML(st) {
  const q = (st.find || '').toLowerCase();
  return `<div class="over"><h4>Mission Control</h4>${st.groups.map((g) => {
    const it = g.items.filter((s) => !q || s.name.toLowerCase().includes(q) || g.name.toLowerCase().includes(q)); if (!it.length) return '';
    return `<div class="og"><i class="dot" style="background:${g.color}"></i>${esc(g.name)}<em>${it.length}</em></div><div class="oc">${it.map((s) => `<button class="oi st-${s.st} ${s.id === st.sel ? 'sel' : ''}" data-act="ses" data-v="${s.id}"><span class="on">${mark(s.st)}${esc(s.name)}</span><pre>${(s.pre || PRE[s.ic] || PRE.S).map(esc).join('\n')}</pre></button>`).join('')}</div>`;
  }).join('')}</div>`;
}
