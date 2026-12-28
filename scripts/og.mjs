// 공유 그림을 크롬으로 찍어 og/ 에 둔다. dist/og.json 을 읽으므로 build 다음에 돌린다.
import { readFile, writeFile, mkdir, cp } from 'node:fs/promises'; import { execFile } from 'node:child_process'; import { promisify } from 'node:util'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { fileURLToPath } from 'node:url'; import { mkdtemp } from 'node:fs/promises';
import { art } from '../src/site/art.mjs';
const run = promisify(execFile), root = new URL('../', import.meta.url), chrome = process.env.CHROME || 'google-chrome';
const list = JSON.parse(await readFile(new URL('dist/og.json', root), 'utf8')), tmp = await mkdtemp(join(tmpdir(), 'og-')), out = fileURLToPath(new URL('og/', root));
await mkdir(out, { recursive: true });
const shoot = async (o, k) => {
  const f = join(tmp, `${o.id}.html`);
  await writeFile(f, `<!doctype html><meta charset="utf-8"><style>*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;overflow:hidden;color:#f4f1e2;font-family:"Pretendard Variable",Pretendard,"Noto Sans CJK KR",sans-serif;background:linear-gradient(#237565 1px,transparent 1px) 0 0/100% 150px,linear-gradient(90deg,#237565 1px,transparent 1px) 0 0/150px 100%,linear-gradient(#17695b 1px,transparent 1px) 0 0/100% 30px,linear-gradient(90deg,#17695b 1px,transparent 1px) 0 0/30px 100%,#0c5a4d}
.a{position:absolute;left:40px;top:70px;width:470px;height:470px;transform:scaleX(-1)}.t{position:absolute;left:540px;right:50px;top:120px;font-size:76px;line-height:1.16;font-weight:800;letter-spacing:-.04em;white-space:pre-line;word-break:keep-all}.s{position:absolute;left:544px;bottom:130px;font-size:35px;font-weight:700;color:#ffcf33}.f{position:absolute;left:544px;bottom:66px;font-size:25px;color:#c7ddd0}svg{width:100%;height:100%;overflow:visible}</style><div class="a">${art[o.art]}</div><div class="t">${o.big}</div><div class="s">${o.sub}</div><div class="f">오른손 기준 &nbsp; ${o.fake ? "시험용 가짜 숫자" : "출처: GenRank.com"}</div>`);
  await run(chrome, ['--headless=new', '--no-sandbox', '--hide-scrollbars', '--disable-gpu', '--window-size=1200,630', `--user-data-dir=${join(tmp, `p${k}`)}`, `--screenshot=${join(out, `${o.id}.png`)}`, `file://${f}`], { timeout: 60000 });
};
await Promise.all([0, 1, 2].map(async (k) => { for (let i = k; i < list.length; i += 3) await shoot(list[i], k); }));
await cp(new URL('og/', root), new URL('dist/og/', root), { recursive: true });
console.log(`공유 그림 ${list.length}장`);
