// Cloudflare Pages answers a range request with the whole file (200). Safari plays a film only when it gets the part it asked for (206).
// _routes.json sends only films and sounds here.
export function parseRange(header, size) {
  const m = /^bytes=(\d*)-(\d*)$/.exec((header || '').trim());
  if (!m || (!m[1] && !m[2])) return null;                       // no range, or several: the whole file is a valid answer
  const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  if (m[1] && m[2] && Number(m[2]) < start) return null;
  return start < size && !(m[1] === '' && Number(m[2]) === 0) ? { start, end } : { bad: true };
}

export async function onRequest({ request, env }) {
  const range = request.headers.get('Range');
  const plain = new Headers(request.headers);
  plain.delete('Range');
  const ranged = request.method === 'GET' && range;
  if (ranged) for (const h of ['If-None-Match', 'If-Modified-Since']) plain.delete(h);
  const file = await env.ASSETS.fetch(new Request(request.url, { method: request.method, headers: plain }));
  const headers = new Headers(file.headers);
  headers.set('Accept-Ranges', 'bytes');
  const whole = () => new Response(file.body, { status: file.status, headers });
  const same = request.headers.get('If-Range');
  if (!ranged || file.status !== 200 || (same && same !== file.headers.get('ETag'))) return whole();
  if (!/^bytes=(\d+-\d*|-\d+)$/.test(range.trim())) return whole();
  const bytes = await file.arrayBuffer();
  const part = parseRange(range, bytes.byteLength);
  headers.delete('Content-Length');
  if (!part) return new Response(bytes, { status: 200, headers });
  if (part.bad) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${bytes.byteLength}` } });
  headers.set('Content-Range', `bytes ${part.start}-${part.end}/${bytes.byteLength}`);
  return new Response(bytes.slice(part.start, part.end + 1), { status: 206, headers });
}
