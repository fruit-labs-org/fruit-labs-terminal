// Grape dots: the logo's round dots as little grapes that travel from one picture to the next.
const TAU = Math.PI * 2;
export const HUES = ['#C77DFF', '#A855F7', '#7C3AED', '#E0B3FF', '#5B21B6'];
const mix = (a, b, k) => { const p = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16); return `rgb(${[0, 1, 2].map((i) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * k)).join(',')})`; };
export function sprites(size = 96, hues = HUES) {
  return hues.map((h) => {
    const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), r = size / 2 - 2, m = size / 2;
    const f = g.createRadialGradient(m - r * .32, m - r * .38, r * .08, m, m, r); f.addColorStop(0, mix(h, '#ffffff', .42)); f.addColorStop(.45, h); f.addColorStop(.86, mix(h, '#1a0636', .42)); f.addColorStop(1, mix(h, '#ffffff', .12));
    g.fillStyle = f; g.beginPath(); g.arc(m, m, r, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,.62)'; g.beginPath(); g.ellipse(m - r * .36, m - r * .46, r * .2, r * .11, -.7, 0, TAU); g.fill();
    return c;
  });
}
/** Turns a drawing into dot places. `paint(g, w, h)` draws in white; the result is centred on 0,0 with height 1. */
export function places(paint, rows = 26, ratio = 1.6) {
  const cols = Math.round(rows * ratio), s = 8, c = document.createElement('canvas'); c.width = cols * s; c.height = rows * s;
  const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round'; paint(g, c.width, c.height);
  const d = g.getImageData(0, 0, c.width, c.height).data, out = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { let a = 0; for (let j = 1; j < s; j += 2) for (let i = 1; i < s; i += 2) a += d[((y * s + j) * c.width + x * s + i) * 4 + 3]; if (a > 255 * 7) out.push([(x + .5 - cols / 2) / rows, (y + .5 - rows / 2) / rows]); }
  return out;
}
export const LOGO = [0, 1, 2, 3, 4].flatMap((y) => { const k = 2 - Math.abs(2 - y); return [0, 1, 2].map((x) => [(x + k - 2) * .2, (y - 2) * .2, k, x]); });
const line = (g, w, p) => { g.lineWidth = w; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
export const PIC = {
  prompt: (g, w, h) => { line(g, h * .17, [[w * .2, h * .14], [w * .47, h * .5], [w * .2, h * .86]]); g.fillRect(w * .55, h * .74, w * .28, h * .16); },
  tick: (g, w, h) => line(g, h * .17, [[w * .24, h * .54], [w * .43, h * .8], [w * .78, h * .2]]),
  globe: (g, w, h) => { g.lineWidth = h * .07; const m = [w / 2, h / 2], r = h * .43; g.beginPath(); g.arc(...m, r, 0, TAU); g.stroke(); g.beginPath(); g.ellipse(...m, r * .45, r, 0, 0, TAU); g.stroke(); line(g, h * .07, [[m[0] - r, m[1]], [m[0] + r, m[1]]]); },
  phone: (g, w, h) => { g.lineWidth = h * .075; g.beginPath(); g.roundRect(w / 2 - h * .25, h * .05, h * .5, h * .9, h * .1); g.stroke(); g.fillRect(w / 2 - h * .09, h * .8, h * .18, h * .05); line(g, h * .08, [[w / 2 - h * .1, h * .32], [w / 2 + h * .06, h * .45], [w / 2 - h * .1, h * .58]]); },
  lock: (g, w, h) => { g.beginPath(); g.roundRect(w / 2 - h * .32, h * .44, h * .64, h * .5, h * .08); g.fill(); g.lineWidth = h * .1; g.beginPath(); g.arc(w / 2, h * .44, h * .2, Math.PI, 0); g.stroke(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(w / 2, h * .66, h * .07, 0, TAU); g.fill(); g.fillRect(w / 2 - h * .025, h * .66, h * .05, h * .14); g.globalCompositeOperation = 'source-over'; },
  bunch: (g, w, h) => { const r = h * .098; [[4, .3], [5, .44], [4, .58], [3, .72], [2, .85]].forEach(([n, y]) => { for (let i = 0; i < n; i++) { g.beginPath(); g.arc(w / 2 + (i - (n - 1) / 2) * r * 2.15, h * y, r * .98, 0, TAU); g.fill(); } }); line(g, h * .05, [[w / 2, h * .22], [w / 2 + h * .05, h * .03]]); },
  text: (t, font = '800') => (g, w, h) => { let s = h * .9; g.textAlign = 'center'; g.textBaseline = 'middle'; do { g.font = `${font} ${s}px "DM Sans",sans-serif`; s *= .96; } while (g.measureText(t).width > w * .96); g.fillText(t, w / 2, h * .53); },
};
/** Same number of dots for every picture: missing ones are doubled up. */
export const fit = (p, n, rnd) => Array.from({ length: n }, (_, i) => p[i < p.length ? i : Math.floor(rnd(i) * p.length)]);
export const rand = (i, s = 1) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
