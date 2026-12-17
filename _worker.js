// 蛋仔单词 —— 小红花计数器（Cloudflare Worker + Durable Object）
// GET  /api/likes  -> { count }
// POST /api/like   -> { count, added }   同一个 IP 只 +1（存 IP 的 SHA-256 前 12 字节）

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

export class Counter {
  constructor(state, env) { this.state = state; }

  async fetch(request) {
    const url = new URL(request.url);
    const ip = request.headers.get('cf-connecting-ip') || 'unknown';
    let d = (await this.state.storage.get('d')) || { n: 0, h: [] };

    if (url.pathname === '/api/like' && request.method === 'POST') {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip + '|danzi-words'));
      const hex = Array.from(new Uint8Array(buf)).slice(0, 12)
        .map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
      let added = false;
      if (d.h.indexOf(hex) < 0) {
        d.h.push(hex);
        d.n = (d.n || 0) + 1;
        added = true;
        if (d.h.length > 30000) d.h = d.h.slice(-30000);
        await this.state.storage.put('d', d);
      }
      return j({ count: d.n || 0, added: added });
    }

    return j({ count: d.n || 0 });
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.indexOf('/api/') === 0) {
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
      const id = env.COUNTER.idFromName('global');
      return env.COUNTER.get(id).fetch(request);
    }
    return env.ASSETS.fetch(request);
  }
};
