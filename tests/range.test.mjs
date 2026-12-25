import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequest } from '../functions/media/[[path]].js';

const film = Uint8Array.from({ length: 1000 }, (_, i) => i % 251);
const env = { ASSETS: { fetch: async r => {
  assert.equal(r.headers.get('Range'), null);
  return r.url.endsWith('/no.mp4') ? new Response('gone', { status: 404 }) : new Response(film, { headers: { 'Content-Type': 'video/mp4', ETag: '"a"' } });
} } };
const ask = (headers = {}, name = 'a.mp4') => onRequest({ env, request: new Request('https://x.dev/media/' + name, { headers }) });

for (const [range, start, end] of [['bytes=0-1', 0, 1], ['bytes=0-', 0, 999], ['bytes=900-5000', 900, 999], ['bytes=-10', 990, 999]]) {
  test('a film answers ' + range, async () => {
    const r = await ask({ Range: range });
    assert.equal(r.status, 206);
    assert.equal(r.headers.get('Content-Range'), `bytes ${start}-${end}/1000`);
    assert.equal(r.headers.get('Content-Type'), 'video/mp4');
    assert.deepEqual(new Uint8Array(await r.arrayBuffer()), film.slice(start, end + 1));
  });
}
test('no range, several ranges, a reversed one or an old copy give the whole film', async () => {
  for (const h of [{}, { Range: 'bytes=0-1,5-6' }, { Range: 'bytes=9-3' }, { Range: 'bytes=0-1', 'If-Range': '"old"' }]) {
    const r = await ask(h);
    assert.equal(r.status, 200);
    assert.equal((await r.arrayBuffer()).byteLength, 1000);
  }
});
test('a range past the end is refused, a missing film stays missing', async () => {
  assert.equal((await ask({ Range: 'bytes=1000-' })).status, 416);
  assert.equal((await ask({ Range: 'bytes=0-1' }, 'no.mp4')).status, 404);
});
