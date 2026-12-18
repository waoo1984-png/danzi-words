// 蛋仔单词（小红花）+ 成长特训（点赞）计数器 —— Cloudflare Worker + Durable Object
// 蛋仔单词：GET  /api/likes        -> { count }
//           POST /api/like         -> { count, added }
// 成长特训：GET  /api/growth/likes -> { count, liked? }   (?check=1 时返回 liked)
//           POST /api/growth/like  -> { count, added }
// 同一个 IP 只 +1（存 IP 的 SHA-256 前 12 字节）

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'no-store'
};

function j(obj, status) {
  const headers = { 'Content-Type': 'application/json; charset=utf-8' };
  Object.keys(CORS).forEach(function (k) { headers[k] = CORS[k]; });
  return new Response(JSON.stringify(obj), { status: status || 200, headers: headers });
}

async function ipHex(ip, salt) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip + salt));
  return Array.from(new Uint8Array(buf)).slice(0, 12)
    .map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
}

export class Counter {
  constructor(state, env) { this.state = state; }

  async fetch(request) {
    const url = new URL(request.url);
    const ip = request.headers.get('cf-connecting-ip') || 'unknown';
    const isGrowth = url.pathname.indexOf('/api/growth/') === 0;
    const likePath = isGrowth ? '/api/growth/like' : '/api/like';
    const salt = isGrowth ? '|growth' : '|danzi-words';
    let d = (await this.state.storage.get('d')) || { n: 0, h: [] };

    if (url.pathname === likePath && request.method === 'POST') {
      const hex = await ipHex(ip, salt);
      let added = false;
      if (d.h.indexOf(hex) < 0) {
        d.h.push(hex);
        d.n = (d.n || 0) + 1;
        added = true;
        const cap = isGrowth ? 50000 : 30000;
        if (d.h.length > cap) d.h = d.h.slice(-cap);
        await this.state.storage.put('d', d);
      }
      return j({ count: d.n || 0, added: added });
    }

    const out = { count: d.n || 0 };
    if (url.searchParams.get('check')) out.liked = d.h.indexOf(await ipHex(ip, salt)) >= 0;
    return j(out);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.indexOf('/api/') === 0) {
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
      const name = url.pathname.indexOf('/api/growth/') === 0 ? 'growth2' : 'global';
      const id = env.COUNTER.idFromName(name);
      return env.COUNTER.get(id).fetch(request);
    }
    return env.ASSETS.fetch(request);
  }
};
