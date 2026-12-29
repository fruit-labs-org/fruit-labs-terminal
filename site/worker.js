// Cloudflare's static files ignore Range requests, and Safari does not play a video without them. This answers them for the film; all other files are served without it.
const PART = 4 * 1024 * 1024;
export default {
  async fetch(request, env) {
    const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get('range') || '');
    const file = await env.ASSETS.fetch(new Request(request.url, { method: 'GET' }));
    if (!file.ok) return file;
    const headers = new Headers(file.headers);
    headers.set('accept-ranges', 'bytes');
    if (request.method === 'HEAD') return new Response(null, { headers });
    if (!range) return new Response(file.body, { headers });
    const all = await file.arrayBuffer(), size = all.byteLength, from = +range[1], to = Math.min(range[2] ? +range[2] : from + PART - 1, from + PART - 1, size - 1);
    if (from >= size || to < from) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${size}` } });
    headers.set('content-range', `bytes ${from}-${to}/${size}`);
    headers.set('content-length', to - from + 1);
    return new Response(all.slice(from, to + 1), { status: 206, headers });
  },
};
