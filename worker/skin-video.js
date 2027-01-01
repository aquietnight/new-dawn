// Cloudflare Worker "dawn-video": finds the first YouTube skin spotlight for a skin.
// The YouTube API key is stored as a Worker secret called YT_KEY. It is never in the repo or in index.html.
const ORIGIN = 'https://aquietnight.github.io';
export default {
  async fetch(req, env, ctx) {
    const cors = { 'access-control-allow-origin': ORIGIN, 'vary': 'Origin', 'access-control-allow-methods': 'GET' };
    const json = (o, s = 200, extra = {}) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', ...cors, ...extra } });
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (req.headers.get('origin') && req.headers.get('origin') !== ORIGIN) return json({ error: 'forbidden' }, 403);
    const q = (new URL(req.url).searchParams.get('q') || '').trim().slice(0, 120);
    if (!q) return json({ error: 'missing q' }, 400);
    if (!env.YT_KEY) return json({ error: 'no key' }, 500);
    const cache = caches.default, ckey = new Request('https://cache.local/yt?q=' + encodeURIComponent(q.toLowerCase()));
    const hit = await cache.match(ckey);
    if (hit) return new Response(hit.body, { headers: { 'content-type': 'application/json', ...cors, 'x-cache': 'hit' } });
    const api = 'https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoEmbeddable=true&maxResults=5&q=' + encodeURIComponent(q + ' skin spotlight') + '&key=' + env.YT_KEY;
    const r = await fetch(api);
    if (!r.ok) return json({ error: 'youtube ' + r.status }, 502);
    const items = (await r.json()).items || [];
    const pick = items.find(i => /skin spotlights/i.test(i.snippet.channelTitle)) || items[0];
    if (!pick) return json({ error: 'none' }, 404);
    const body = JSON.stringify({ id: pick.id.videoId, title: pick.snippet.title });
    const res = new Response(body, { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=2592000' } });
    ctx.waitUntil(cache.put(ckey, res.clone()));
    return new Response(body, { headers: { 'content-type': 'application/json', ...cors } });
  }
};
