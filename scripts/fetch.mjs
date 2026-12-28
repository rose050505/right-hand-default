// 새 측정 주가 끝났으면 질문 여섯 개를 읽어 data/weeks/<주>.json 에 남긴다.
// 처음 돌릴 때는 지난 세 주도 함께 읽는다. 실패하면 있던 자료를 그대로 두고 data/status.json 에 까닭을 적는다.
import { readFile, writeFile, readdir, mkdir } from 'node:fs/promises';
import { client, slim } from '../src/lib/genrank.mjs';

const root = new URL('../', import.meta.url);
const at = (p) => new URL(p, root);
const tools = JSON.parse(await readFile(at('data/tools.json'), 'utf8'));
await mkdir(at('data/weeks/'), { recursive: true });
const have = new Set((await readdir(at('data/weeks/'))).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, 10)));
const force = process.argv.includes('--force');
const status = (o) => writeFile(at('data/status.json'), JSON.stringify({ checked_at: new Date().toISOString(), ...o }, null, 1) + '\n');
const back = (week, n) => { const d = new Date(`${week}T00:00:00Z`); d.setUTCDate(d.getUTCDate() - 7 * n); return d.toISOString().slice(0, 10); };

try {
  const get = client({ key: process.env.GENRANK_API_KEY });
  const { body } = await get('/runs', { scope: 'national', weeks: 4 });
  const done = body.runs.filter((r) => r.status === 'completed' && r.scope === 'national' && (!r.language || r.language === 'ko')).map((r) => r.week_start).sort();
  const newest = done.at(-1);
  if (!newest) throw Object.assign(new Error('끝난 측정 주가 없습니다'), { code: 'NO_WEEK' });
  const want = [newest, back(newest, 1), back(newest, 2), back(newest, 3)].filter((w, i) => (force && i === 0) || !have.has(w));
  let calls = 1, stale = false;
  for (const week of want) {
    const out = { week, source: 'https://www.genrank.com', read_at: new Date().toISOString(), tools: {} };
    for (const t of tools) {
      try {
        const r = await get(`/questions/${encodeURIComponent(t.slug)}/results`, { week });
        calls++; stale ||= !!r.stale;
        const s = slim(r.body);
        if (s.week === week) out.tools[t.id] = s;
      } catch (e) {
        if (e.code !== 'WEEK_NOT_MEASURED' && e.code !== 'NOT_FOUND') throw e;
        console.warn(`${week} ${t.id}: ${e.code}`);
      }
    }
    // 새 주는 여섯 개가 다 있어야 쓴다. 반쪽짜리로 지난 주를 덮지 않는다.
    if (Object.keys(out.tools).length === tools.length || week !== newest) {
      if (Object.keys(out.tools).length) await writeFile(at(`data/weeks/${week}.json`), JSON.stringify(out, null, 1) + '\n');
    } else throw Object.assign(new Error(`${week} 자료가 ${Object.keys(out.tools).length}/${tools.length}개뿐입니다`), { code: 'PARTIAL' });
  }
  await status({ ok: true, newest, stale });
  console.log(`끝: ${newest}, 새로 받은 주 ${want.length}개, 호출 ${calls}번`);
} catch (e) {
  await status({ ok: false, code: e.code || 'ERROR' });
  console.error(`자료를 받지 못했습니다: ${e.code || ''} ${e.message}`);
  process.exitCode = 1;
}
