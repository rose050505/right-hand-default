// 세는 규칙을 고친 뒤, 받아 둔 원문(.cache/)으로 다시 센다. API 를 부르지 않는다.
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { slim } from '../src/lib/genrank.mjs';
const at = (p) => new URL(`../${p}`, import.meta.url);
for (const week of await readdir(at('.cache/'))) {
  const out = JSON.parse(await readFile(at(`data/weeks/${week}.json`), 'utf8').catch(() => 'null')) || { week, source: 'https://www.genrank.com', read_at: new Date().toISOString(), tools: {} };
  for (const f of await readdir(at(`.cache/${week}/`))) out.tools[f.replace('.json', '')] = slim(JSON.parse(await readFile(at(`.cache/${week}/${f}`), 'utf8')));
  await writeFile(at(`data/weeks/${week}.json`), JSON.stringify(out, null, 1) + '\n');
  console.log(week, Object.entries(out.tools).map(([k, t]) => `${k} ${t.answers.filter((a) => a.says).length}/${t.answers.filter((a) => a.ok).length}`).join(', '));
}
