// 새 측정 주가 끝났으면 질문 여섯 개를 읽어 data/weeks/<주>.json 에 남긴다.
// 처음 돌릴 때는 지난 세 주도 함께 읽는다. 실패하면 있던 자료를 그대로 두고 data/status.json 에 까닭을 적는다.
import { readFile, writeFile, readdir, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { client, slim } from '../src/lib/genrank.mjs';

const root = new URL('../', import.meta.url);
const at = (p) => new URL(p, root);
const tools = JSON.parse(await readFile(at('data/tools.json'), 'utf8'));
await mkdir(at('data/weeks/'), { recursive: true });
const have = new Set((await readdir(at('data/weeks/'))).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, 10)));
// 여섯 개가 다 차지 않은 주는 다음에 다시 받는다.
for (const w of [...have]) if (Object.keys(JSON.parse(await readFile(at(`data/weeks/${w}.json`), 'utf8')).tools).length < tools.length) have.delete(w);
const force = process.argv.includes('--force');
const status = (o) => writeFile(at('data/status.json'), JSON.stringify({ checked_at: new Date().toISOString(), ...o }, null, 1) + '\n');
const back = (week, n) => { const d = new Date(`${week}T00:00:00Z`); d.setUTCDate(d.getUTCDate() - 7 * n); return d.toISOString().slice(0, 10); };

try {
  const get = client({ key: process.env.GENRANK_API_KEY });
  const { body } = await get('/runs', { scope: 'national', weeks: 4 });
  // 한 주에 측정이 여러 번 나뉘어 돈다. 하나라도 도는 중이면 그 주는 아직 끝난 것이 아니다.
  const busy = new Set(body.runs.filter((r) => r.status === 'running').map((r) => r.week_start));
  const done = body.runs.filter((r) => !busy.has(r.week_start)).filter((r) => r.status === 'completed' && r.scope === 'national' && (!r.language || r.language === 'ko')).map((r) => r.week_start).sort();
  const newest = done.at(-1);
  if (!newest) throw Object.assign(new Error('끝난 측정 주가 없습니다'), { code: 'NO_WEEK' });
  const want = [newest, back(newest, 1), back(newest, 2), back(newest, 3)].filter((w, i) => force || !have.has(w));
  let calls = 1, stale = false, left = null;
  for (const week of want) {
    const out = { week, source: 'https://www.genrank.com', read_at: new Date().toISOString(), tools: {} };
    for (const t of tools) {
      try {
        // 받은 원문은 .cache/ 에만 둔다(저장소에 올리지 않는다). 세는 규칙을 고쳐도 다시 부르지 않는다.
        const keep = at(`.cache/${week}/${t.id}.json`);
        let r;
        const old = !force && existsSync(keep) ? JSON.parse(await readFile(keep, 'utf8')) : null;
        if (old?.question?.slug === t.slug) r = { body: old };
        else {
          r = await get(`/questions/${encodeURIComponent(t.slug)}/results`, { week });
          calls++; left = r.left; stale ||= !!r.stale;
          if (!r.stale && r.body.week_start === week) { await mkdir(at(`.cache/${week}/`), { recursive: true }); await writeFile(keep, JSON.stringify(r.body)); }
        }
        const s = slim(r.body);
        if (s.week === week) out.tools[t.id] = s;
      } catch (e) {
        // 지난 주를 못 받은 것은 알리기만 한다. 이번 주 자료까지 늦은 것으로 보이면 안 된다.
        if (week === newest && e.code !== 'WEEK_NOT_MEASURED' && e.code !== 'NOT_FOUND') throw e;
        console.warn(`${week} ${t.id}: ${e.code}`);
      }
    }
    // 새 주는 여섯 개가 다 있어야 쓴다. 반쪽짜리로 지난 주를 덮지 않는다.
    if (Object.keys(out.tools).length === tools.length || week !== newest) {
      if (Object.keys(out.tools).length) await writeFile(at(`data/weeks/${week}.json`), JSON.stringify(out, null, 1) + '\n');
    } else throw Object.assign(new Error(`${week} 자료가 ${Object.keys(out.tools).length}/${tools.length}개뿐입니다`), { code: 'PARTIAL' });
  }
  await status({ ok: true, newest, stale });
  console.log(`끝: ${newest}, 새로 받은 주 ${want.length}개, 호출 ${calls}번, 남은 몫 오늘 ${left?.day ?? '?'} 이달 ${left?.month ?? '?'}`);
} catch (e) {
  await status({ ok: false, code: e.code || 'ERROR' });
  console.error(`자료를 받지 못했습니다: ${e.code || ''} ${e.message}`);
  process.exitCode = 1;
}
