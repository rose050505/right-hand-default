import test from 'node:test'; import assert from 'node:assert/strict'; import http from 'node:http';
import { client, slim } from '../src/lib/genrank.mjs';
const serve = (handler) => new Promise((ok) => { const s = http.createServer(handler).listen(0, () => ok({ base: `http://127.0.0.1:${s.address().port}`, close: () => s.close() })); });
const json = (res, code, body, h = {}) => { res.writeHead(code, { 'content-type': 'application/json', ...h }); res.end(JSON.stringify(body)); };
const opt = (base, slept) => ({ key: 'grk_test', base, gapMs: 0, sleep: async (ms) => slept.push(ms) });
test('429면 Retry-After 만큼 쉬고 다시 읽는다', async () => {
  let n = 0; const slept = [];
  const s = await serve((q, r) => (++n === 1 ? json(r, 429, { error: 'x', code: 'RATE_LIMITED' }, { 'retry-after': '23' }) : json(r, 200, { ok: q.headers.authorization, url: q.url })));
  const { body } = await client(opt(s.base, slept))('/runs'); s.close();
  assert.equal(body.ok, 'Bearer grk_test'); assert.match(body.url, /language=ko/); assert.ok(slept.includes(23000));
});
test('하루 몫을 다 썼으면 바로 멈춘다', async () => {
  let n = 0; const s = await serve((q, r) => { n++; json(r, 429, { error: 'quota', code: 'QUOTA_EXCEEDED' }, { 'retry-after': '9999' }); });
  await assert.rejects(client(opt(s.base, []))('/runs'), { code: 'QUOTA_EXCEEDED' }); s.close(); assert.equal(n, 1);
});
test('404는 되풀이하지 않는다', async () => { let n = 0; const s = await serve((q, r) => { n++; json(r, 404, { error: 'no', code: 'NOT_FOUND' }); }); await assert.rejects(client(opt(s.base, []))('/x'), { status: 404 }); s.close(); assert.equal(n, 1); });
test('늦게 준 옛 답은 표시를 남긴다', async () => { const s = await serve((q, r) => json(r, 200, {}, { 'x-genrank-stale': '2026-12-27T00:00:00Z' })); assert.ok((await client(opt(s.base, []))('/x')).stale); s.close(); });
test('키가 없으면 알린다', () => assert.throws(() => client({ key: '' }), { code: 'NO_KEY' }));
test('답 전문을 남기지 않는다', () => {
  const long = '긴 답입니다. '.repeat(200) + '왼손잡이용도 있어요.';
  const s = slim({ question: { slug: 'a', text: 'q', categories: ['c'] }, week_start: '2026-12-27', models: [{ model_id: 'm', name: 'M' }], responses: [{ model_id: 'm', response_text: long, entities: [{ name: 'X', slug: 'x', rank: 1, role: 'answer' }], status: 'ok' }, { model_id: 'n', response_text: '', entities: [], status: 'empty' }] });
  assert.equal(s.answers[0].says, true); assert.equal(s.answers[1].ok, false); assert.ok(JSON.stringify(s).length < 600);
});
