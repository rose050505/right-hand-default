// data/ 를 읽어 dist/ 에 정적 쪽을 만든다. 진짜 자료가 없으면 멈춘다. --fake 를 주면 가짜 응답으로 만들고 모든 쪽에 띠를 단다.
import { readFile, writeFile, mkdir, readdir, cp, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { art } from '../src/site/art.mjs';
import { rowsFor, norm } from '../src/lib/match.mjs';

const root = new URL('../', import.meta.url), at = (p) => new URL(p, root);
const FAKE = process.argv.includes('--fake');
const SITE = (process.env.SITE_URL || 'http://127.0.0.1:4173').replace(/\/$/, '');
if (!process.env.SITE_URL && !FAKE) console.warn('SITE_URL 이 없어 로컬 주소로 만듭니다. 배포할 때는 꼭 넣으세요.');
const BASE = `${new URL(SITE).pathname.replace(/\/$/, '')}/`;
const REPO = process.env.REPO_URL || '';
const json = async (p) => JSON.parse(await readFile(at(p), 'utf8'));
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const tools = await json('data/tools.json'), hands = await json('data/hands.json');
const dir = FAKE ? 'fixtures/weeks/' : 'data/weeks/';
const files = existsSync(at(dir)) ? (await readdir(at(dir))).filter((f) => f.endsWith('.json')).sort().reverse() : [];
if (!files.length) { console.error('측정 자료가 없습니다. npm run fetch 를 먼저 돌리거나, 시험이면 npm run build:fake 를 쓰세요.'); process.exit(1); }
const weeks = await Promise.all(files.slice(0, 4).map((f) => json(dir + f)));
const now = weeks[0];
if (!FAKE && weeks.some((w) => w.fake)) { console.error('data/weeks 에 가짜 자료가 섞여 있습니다.'); process.exit(1); }
const status = !FAKE && existsSync(at('data/status.json')) ? await json('data/status.json') : { ok: true };

const GR = 'https://www.genrank.com/ko-kr';
const md = (w) => { const [y, m, d] = w.split('-').map(Number); return `${y}년 ${m}월 ${d}일`; };
const short = (w) => { const [, m, d] = w.split('-').map(Number); return `${m}/${d}`; };
const qUrl = (t) => `${GR}/q/${t.slug}`;
const eUrl = (it, t) => (it.slug && !String(it.slug).startsWith('fake-') ? `${GR}/e/${encodeURIComponent(it.slug)}` : qUrl(t));
const slugOf = (row) => row.name.trim().toLowerCase().replace(/[^0-9a-z가-힣]+/g, '-').replace(/^-|-$/g, '');
const toolOf = (row) => tools.find((t) => t.group === row.group);
const SAY = { left_model: '왼손용이 따로 있어요', both: '어느 손으로든 쓸 수 있어요', try: '쥐어 보고 사세요', right_only: '이 모델은 오른손용이에요', unknown: '아직 확인하지 못했어요' };
const sayOf = (row) => row.say || (row.status === 'left_model' && row.kr === false ? '왼손용이 나와요. 국내에서 파는지는 확인하지 못했어요' : SAY[row.status]);
const askShop = (row) => (row.group === 'reel' ? `${row.name}, 핸들을 왼쪽과 오른쪽으로 바꿔 끼울 수 있나요?` : row.status === 'left_model' ? `${row.buy_name || row.name}, 국내에서 살 수 있나요? 주문하면 얼마나 걸리나요?` : `${row.name}, 왼손용이 따로 있나요? 있으면 정확한 모델명을 알려 주세요.`);
const count = (T) => { const ok = T.answers.filter((a) => a.ok); return { all: ok.length, says: ok.filter((a) => a.says).length }; };
// 숫자와 영문은 읽는 소리로 받침을 본다: 0 영, 1 일, 3 삼, 6 육, 7 칠, 8 팔, L 엘, M 엠, N 엔
const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return (c >= 0 && c <= 11171 ? c % 28 : /[013678lmnLMNR]$/.test(w)) ? a : b; };
const shop = (q) => `https://search.shopping.naver.com/search/all?query=${encodeURIComponent(q)}`;

// 한 주에 답이 여섯 개뿐이라 네 주를 모아 센다.
const span = (t) => weeks.filter((w) => w.tools[t.id]);
const pool = (t) => ({ answers: span(t).flatMap((w) => w.tools[t.id].answers.map((a) => ({ ...a, week: w.week }))) });
const N = ['', '한', '두', '세', '네'][weeks.length];
const range = weeks.length > 1 ? `${md(weeks.at(-1).week)}부터 ${md(now.week)}까지 ${N} 측정 주` : `${md(now.week)} 측정 주`;
const total = tools.reduce((s, t) => { const c = count(pool(t)); return { all: s.all + c.all, says: s.says + c.says }; }, { all: 0, says: 0 });

function page({ path, title, desc, og, body, ld, noindex }) {
  const url = SITE + '/' + path;
  return `<!doctype html>
<html lang="ko" data-base="${BASE}" data-week="${now.week}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(encodeURI(url))}">${noindex || FAKE ? '<meta name="robots" content="noindex">' : ''}
<meta property="og:type" content="website"><meta property="og:locale" content="ko_KR"><meta property="og:site_name" content="오른손 기준">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(encodeURI(url))}">
<meta property="og:image" content="${esc(encodeURI(`${SITE}/og/${og}.png`))}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0c5a4d"><link rel="icon" href="${BASE}icon.svg" type="image/svg+xml">
<script>try{var h=localStorage.getItem('hand');if(h==='left'||h==='right')document.documentElement.dataset.hand=h}catch(e){}</script>
<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin><link rel="stylesheet" href="${BASE}style.css"><script type="module" src="${BASE}app.js"></script>
${ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : ''}</head>
<body>${FAKE ? '<p class="fake" style="margin:0">시험 화면입니다. 숫자와 답은 지어낸 가짜 응답이고 실제 측정이 아닙니다.</p>' : ''}${status.ok ? '' : `<p class="late" style="margin:0"><span class="wrap" style="display:block">이번 주 자료를 받지 못해 ${md(now.week)} 주 자료를 보여 드려요.</span></p>`}
<div class="wrap"><header class="top"><a class="brand" href="${BASE}">오른손 기준</a><button class="flip" type="button" data-flip>왼손으로 보기</button></header>
<main>${body}</main></div>
<footer><div class="wrap"><p><strong>출처: GenRank.com</strong>, ${md(now.week)} 측정 주. <a href="${GR}">GenRank.com</a>은 여러 AI 서비스에 매주 같은 질문을 하고 답을 공개합니다. 이 사이트는 그 답 원문에서 왼손잡이를 위한 말이 있는지 셉니다.</p>
<p class="small">AI가 불러 준 이름은 품질이나 판매 순위가 아닙니다. 왼손용이 있는지는 GenRank.com 자료가 아니라 이 사이트가 제조사와 판매처 페이지를 열어 따로 확인했습니다. 사기 전에 모델명을 한 번 더 보세요.</p>
<p class="small"><a href="${BASE}about/">세는 방법과 한계</a>${REPO ? ` &nbsp; <a href="${esc(REPO)}">GitHub에서 코드 보기</a>` : ''}</p></div></footer>
<div class="toast" role="status" aria-live="polite"></div></body></html>`;
}

const pages = [];
const ogs = [];
const acts = (row, buy) => {
  const find = (y) => `<a class="btn ${y ? 'y' : 'o'}" href="${esc(shop(buy))}" rel="nofollow">이 이름으로 찾기</a>`, ask = (y) => `<button class="btn ${y ? 'y' : 'o'}" type="button" data-copy="${esc(askShop(row))}">가게에 물어볼 말 복사</button>`;
  if (row.status === 'right_only') return `<button class="btn o" type="button" data-copy="${esc(`${row.name}처럼 쓸 수 있는 왼손용이 있나요? 정확한 모델명을 알려 주세요.`)}">대신할 것 물어보기</button>`;
  if (row.status === 'unknown') return ask(true);
  if (row.finds) return row.finds.map(([label, q], i) => `<a class="btn ${i ? 'o' : 'y'}" href="${esc(shop(q))}" rel="nofollow">${esc(label)}</a>`).join('');
  if (row.status === 'try') return ask(true) + find(false);
  return row.kr === false ? ask(true) + find(false) : `${find(true)}<button class="btn o" type="button" data-copy="${esc(buy)}">이름 복사</button>`;
};
const toolLine = (t) => { const c = count(pool(t)); if (!c.all) return '답을 받지 못했어요'; return c.says ? `답 ${c.all}개 중 ${c.says}개만 왼손을 말해요` : `답 ${c.all}개 중 왼손 얘기 없음`; };
const mark = (q) => esc(q).replace(/(왼손\s*(?:잡이\s*용|잡이|전용|용)?|좌우\s*(?:대칭|교체)|양손\s*(?:잡이|용)|레프티|좌타|left[- ]hand(?:ed)?|lefty)/i, '<mark>$1</mark>');

const never = tools.filter((t) => { const c = count(pool(t)); return c.all && !c.says; });
// 첫 화면
pages.push({ path: '', og: 'home', title: 'AI가 고른 그 물건, 왼손에도 맞을까? | 오른손 기준', desc: `만년필, 통기타, 마우스처럼 손이 갈리는 물건을 AI에게 물은 답 ${total.all}개 가운데 왼손을 말한 답은 ${total.says}개. 왼손용의 정확한 이름을 찾아 드려요.`,
  ld: { '@context': 'https://schema.org', '@type': 'WebApplication', name: '오른손 기준', applicationCategory: 'ShoppingApplication', operatingSystem: 'Web', url: SITE + '/', inLanguage: 'ko', offers: { '@type': 'Offer', price: 0, priceCurrency: 'KRW' } },
  body: `<div class="front"><h1>AI가 고른 그 물건, 왼손에도 맞을까?</h1>
<div><div class="pad" role="img" aria-label="엄지로 긋는 자리. 아래 단추로 손을 골라도 됩니다."><i class="dot"></i><canvas></canvas><p class="say">폰을 한 손에 쥐고, 그 손 엄지로 여기를 쓱 그어 보세요. 어느 손인지 맞혀 볼게요.</p></div>
<div class="pick"><button class="flip" type="button" data-set="left">왼손이에요</button><button class="flip" type="button" data-set="right">오른손이에요</button></div></div></div>
<p class="lead">손 모양이 갈리는 물건 여섯 가지예요. ${N} 주 동안 AI의 답 ${total.all}개 중 왼손을 말한 답은 <b>${total.says}개</b>였어요.${never.length ? ` ${never.map((t) => t.label).join(', ')}${josa(never.at(-1).label, '은', '는')} 한 번도 없었고요.` : ''} </p><p class="lead2">왼손이라고 묻지 않았더니 이랬어요. 묻지 않으면 거의 말해 주지 않아요. <strong><span class="l">무엇을 사려고 하세요?</span><span class="r">왼손잡이에게 무엇을 주려고 하세요?</span></strong></p>
<ul class="tools">${tools.map((t) => { return `<li><a class="flipme" href="${BASE}q/${t.id}/">${art[t.art]}<strong>${t.label}</strong><span${count(pool(t)).says === 0 ? ' class="zero"' : ''}>${toolLine(t)}</span></a></li>`; }).join('')}</ul>
<p class="small" style="margin-top:22px">출처: GenRank.com, ${range}</p>
<section class="find"><label for="find">이미 봐 둔 물건이 있으면 이름을 넣어 보세요</label><input id="find" type="search" autocomplete="off" placeholder="예: 사파리, 리프트, AD810"><div class="found" aria-live="polite"></div></section>` });
ogs.push({ id: 'home', art: 'guitar', big: 'AI가 고른 그 물건,\n왼손에도 맞을까?', sub: `답 ${total.all}개 중 왼손을 말한 답 ${total.says}개` });

// AI 하나마다 가장 최근에 왼손을 말한 문장 하나, 그리고 네 주 내내 말하지 않은 곳
const quotes = (as) => as.filter((a, i) => a.says && as.findIndex((b) => b.says && b.model === a.model) === i);
const silent = (as) => [...new Set(as.filter((a) => a.ok).map((a) => a.model))].filter((m) => !as.some((a) => a.model === m && a.says));
// 물건 쪽
for (const t of tools) {
  const T = now.tools[t.id], others = tools.filter((o) => o !== t);
  const head = (v) => `<div class="hero"><div class="flipme">${art[t.art]}</div><div><h1>${t.label}</h1><p class="asked">AI가 받은 질문: <a href="${qUrl(t)}">${esc(T?.text || t.label)}</a></p>${v}<p class="why">${t.why}</p></div></div>`;
  const table = hands.filter((h) => h.group === t.group && h.status !== 'unknown');
  const next = `${table.length ? `<section class="next"><h2>확인해 둔 ${t.label} 이름</h2>${table.map((h) => `<a href="${BASE}i/${encodeURIComponent(slugOf(h))}/">${esc(h.name)}</a>`).join('')}</section>` : ''}<nav class="next" aria-label="다른 물건"><h2>다른 물건도 볼까요</h2>${others.map((o) => `<a href="${BASE}q/${o.id}/">${o.label}</a>`).join('')}</nav>`;
  if (!T || !count(pool(t)).all) { pages.push({ path: `q/${t.id}/`, og: t.id, title: `${t.label}, 왼손에도 맞을까? | 오른손 기준`, desc: t.why, body: head('<p class="verdict">이번 주 답을 받지 못했어요.</p>') + next }); ogs.push({ id: t.id, art: t.art, big: `${t.label},\n왼손에도 맞을까?`, sub: '오른손 기준' }); continue; }
  const P = pool(t), c = count(P), rows = rowsFor(P.answers, hands, t.group), known = rows.filter((r) => r.status !== 'unknown').sort((a, b) => (a.row.kr === false) - (b.row.kr === false)), unk = rows.filter((r) => r.status === 'unknown');
  const can = known.filter((r) => r.status === 'left_model' || r.status === 'both');
  const alt = hands.filter((h) => h.group === t.group && h.kr && h.status === 'left_model' && !h.generic && !rows.some((r) => r.row === h));
  const altFirst = alt.length && !can.some((r) => r.row.kr !== false);
  const altHtml = `${alt.length ? `<h2 style="margin-top:34px">답에는 없지만 국내에서 왼손용을 파는 것</h2><ul class="buy">${alt.map((h) => `<li><h3><a href="${BASE}i/${encodeURIComponent(slugOf(h))}/">${esc(h.buy_name)}</a></h3><p>${esc(h.note)}</p><p class="small"><a href="${esc(h.evidence_url)}" rel="nofollow">제조사 페이지에서 확인</a> (${short(h.checked)})</p><div class="acts">${acts(h, h.buy_name)}</div></li>`).join('')}</ul>` : ''}`;
  const verdict = c.says === 0 ? `${N} 주 동안 AI의 답 ${c.all}개 가운데 왼손을 말한 답은 <b>하나도 없어요.</b>` : `${N} 주 동안 AI의 답 ${c.all}개 가운데 왼손을 말한 답은 <b>${c.says}개</b>뿐이에요.`;
  const best = [...can].sort((x, y) => y.count - x.count)[0];
  const hidden = best ? `<p class="verdict">그런데 답 <b>${best.count}개</b>가 부른 ${esc(best.name)}${best.row.head || (best.status === 'left_model' ? '에는 <b>왼손용이 있어요.</b>' : `${josa(best.name, '은', '는')} <b>어느 손으로든</b> 쓸 수 있어요.`)}</p>` : '';
  const older = span(t).slice(1).length ? new Set(rowsFor(P.answers.filter((a) => a.week !== now.week), hands, t.group).map((r) => r.key)) : null, fresh = (r) => older && !older.has(r.key);
  const item = (r) => {
    const buy = r.row.buy_name || r.name, src = r.row.evidence_url;
    return `<li><h3><a href="${BASE}i/${encodeURIComponent(slugOf(r.row))}/">${esc(r.status === 'left_model' ? buy : r.name)}</a></h3><p class="st ${r.status}">${sayOf(r.row)}${fresh(r) ? ' <span class="new">이번 주에 새로 불렸어요</span>' : ''}</p><p>${esc(r.row.note || '')}</p>
<p class="small">답 ${c.all}개 중 ${r.count}개가 <a href="${esc(eUrl(r, t))}">${esc(r.name)}</a>${josa(r.name, '을', '를')} 불렀어요. ${src ? `<a href="${esc(src)}" rel="nofollow">${r.row.source_kind === 'maker' ? '제조사 페이지' : '판매처 페이지'}에서 확인</a> (${short(r.row.checked)})${['both', 'try'].includes(r.status) && r.row.kr === false ? '. 국내에서 파는지는 확인하지 못했어요.' : ''}` : ''}</p>
<div class="acts">${acts(r.row, buy)}</div></li>`;
  };
  const reask = `나는 왼손잡이야. ${T.text.replace(/\s*\(가짜 질문\)/, '').replace(/([^.?!])$/, '$1.')} 왼손용이 따로 있으면 정확한 모델명까지 알려 줘. 오른손용밖에 없으면 그렇다고 말해 줘.`;
  const share = `${t.label} 사려는 왼손잡이라면: ${best ? `AI의 답 ${c.all}개 중 ${best.count}개가 부른 ${best.name}, ${sayOf(best.row)}. ` : ''}왼손을 말한 답은 ${c.says}개뿐이었어요.`;
  pages.push({ path: `q/${t.id}/`, og: t.id, title: `왼손잡이 ${t.label}, 무엇을 사야 할까? | 오른손 기준`, desc: `AI의 답 ${c.all}개 중 왼손을 말한 답은 ${c.says}개. ${can.slice(0, 3).map((r) => (r.status === 'left_model' && r.row.buy_name) || r.name).join(', ')}${can.length ? '처럼 왼손으로 쓸 수 있는 이름과 확인한 곳을 적었어요.' : t.why}`,
    ld: { '@context': 'https://schema.org', '@type': 'ItemList', name: `왼손으로 쓸 수 있는 ${t.label}`, itemListOrder: 'https://schema.org/ItemListUnordered', itemListElement: can.map((r, i) => ({ '@type': 'ListItem', position: i + 1, name: r.row.buy_name || r.name, url: `${SITE}/i/${encodeURIComponent(slugOf(r.row))}/` })) },
    body: `${head(`<p class="verdict">${verdict}</p>${hidden}`)}
<section class="sheet"><h2><span class="l">왼손으로 사려면 이 이름으로</span><span class="r">왼손잡이에게 주려면 이 이름으로</span></h2>${altFirst ? altHtml : ''}${known.length ? `<ul class="buy">${known.slice(0, 4).map(item).join('')}</ul>${known.length > 4 ? `<details class="more"><summary>${known.length - 4}가지 더 보기</summary><ul class="buy">${known.slice(4).map(item).join('')}</ul></details>` : ''}` : '<p>답에 나온 이름 가운데 왼손용을 확인한 것이 아직 없어요. 아래 말을 가게에 물어보세요.</p>'}

${altFirst ? '' : altHtml}
${unk.length ? `<h2 style="margin-top:34px">확인하지 못한 이름</h2><p>왼손용이 없다는 뜻은 아니에요. 사기 전에 물어보세요.</p><ul class="rest">${unk.slice(0, 10).map((r) => `<li><a href="${esc(eUrl(r, t))}">${esc(r.name)}</a></li>`).join('')}</ul><div class="acts"><button class="btn o" type="button" data-copy="${esc(`이 ${t.label}, 왼손용이 따로 있나요? 있으면 정확한 모델명을 알려 주세요.`)}">가게에 물어볼 말 복사</button></div>` : ''}
<p class="small" style="margin:20px 0 0">이름 출처: GenRank.com, ${range}. 왼손용 확인: 오른손 기준</p></section>
<section class="ask"><h2>AI에게는 이렇게 다시 물어보세요</h2><blockquote>${esc(reask)}</blockquote><div class="acts"><button class="btn y" type="button" data-copy="${esc(reask)}">질문 복사</button><button class="btn o" type="button" data-share="${esc(share)}"><span class="l">친구에게 보내기</span><span class="r">왼손잡이에게 보내기</span></button></div></section>
<section class="said"><h2>AI마다 왼손을 뭐라고 했나</h2><dl>${quotes(P.answers).map((a) => `<dt>${esc(a.model)}, ${short(a.week)} 주</dt><dd class="y">${mark(a.quote)}</dd>`).join('')}${silent(P.answers).length ? `<dt>${silent(P.answers).map(esc).join(', ')}</dt><dd>${N} 주 동안 왼손 얘기가 없어요.</dd>` : ''}${T.answers.some((a) => !a.ok) ? `<dt>${T.answers.filter((a) => !a.ok).map((a) => esc(a.model)).join(', ')}</dt><dd>이번 주에는 답을 주지 않았어요.</dd>` : ''}</dl>
<table class="weeks"><caption class="vh">주마다 왼손을 말한 답의 수</caption>${weeks.filter((w) => w.tools[t.id]).map((w) => { const k = count(w.tools[t.id]); return `<tr><th scope="row">${short(w.week)} 주</th><td>${w.tools[t.id].answers.map((a) => `<i class="${!a.ok ? 'no' : a.says ? 'on' : ''}"></i>`).join('')}${k.says}개</td></tr>`; }).join('')}</table>
<p class="small" style="margin-top:12px">동그라미 하나가 답 하나, 노란 것이 왼손을 말한 답이에요. 출처: <a href="${qUrl(t)}">GenRank.com에서 답 전문 보기</a>, ${md(T.week)} 측정 주${T.category && T.category !== 'fake' ? `, <a href="${GR}/c/${esc(T.category)}">이 물건의 순위</a>` : ''}</p></section>${next}` });
  ogs.push({ id: t.id, art: t.art, big: `${t.label},\n왼손에도 맞을까?`, sub: `답 ${c.all}개 중 왼손을 말한 답 ${c.says}개` });
}

// 이름 하나마다
const names = [];
for (const row of hands) {
  const t = toolOf(row); if (!t) continue;
  const id = slugOf(row), T = now.tools[t.id], buy = row.buy_name || row.name;
  const P = pool(t), r = T ? rowsFor(P.answers, hands, t.group).find((x) => x.row === row) : null;
  names.push({ name: row.name, say: `${t.label}. ${sayOf(row)}`, url: `${BASE}i/${encodeURIComponent(id)}/`, keys: [...new Set([row.name, ...(row.aliases || []), row.buy_name].filter(Boolean).map(norm))] });
  let v = { left_model: row.kr === false ? '네, <b>왼손용이 나와요.</b> 국내에서 파는지는 확인하지 못했어요.' : '네, <b>왼손용이 따로 있어요.</b>', both: `<b>어느 손으로든</b> 쓸 수 있어요.`, try: '<b>쥐어 보고</b> 사세요.', right_only: '이 모델은 <b>오른손용</b>이에요.', unknown: '<b>아직 확인하지 못했어요.</b>' }[row.status];
  if (row.say) v = `<b>${esc(row.say)}.</b>`;
  const plain = v.replace(/<[^>]+>/g, '');
  ogs.push({ id: `i-${id}`, art: t.art, big: `${row.name},\n왼손용 있나요?`, sub: plain });
  pages.push({ path: `i/${id}/`, og: `i-${id}`, title: `${row.name} 왼손용 있나요? | 오른손 기준`, desc: `${plain} ${row.status === 'left_model' ? `가게에서 찾을 이름은 ${buy}. ` : ''}${row.note || ''}`.slice(0, 150),
    ld: { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: [{ '@type': 'Question', name: `${row.name} 왼손용이 있나요?`, acceptedAnswer: { '@type': 'Answer', text: `${plain} ${row.note || ''}` } }] },
    body: `<div class="hero"><div class="flipme">${art[t.art]}</div><div><h1>${esc(row.name)}, 왼손용 있나요?</h1><p class="verdict">${v}</p><p class="why">${esc(row.note || '')}</p>
<div class="acts">${acts(row, buy)}</div>
<p class="small" style="margin-top:18px">${row.evidence_url ? `<a href="${esc(row.evidence_url)}" rel="nofollow">${row.source_kind === 'maker' ? '제조사 페이지' : '판매처 페이지'}에서 확인</a> (${short(row.checked)}). ` : ''}${r ? `${range}에 AI의 답 ${count(P).all}개 중 ${r.count}개가 이 이름을 불렀어요. <a href="${esc(eUrl(r, t))}">출처: GenRank.com</a>` : `${range}의 답에는 이 이름이 없었어요. <a href="${qUrl(t)}">출처: GenRank.com</a>`}</p></div></div>
<nav class="next"><a href="${BASE}q/${t.id}/">왼손으로 쓸 수 있는 ${t.label} 모두 보기</a></nav>` });
}

// 이름 찾기에는 물건 이름과, 답에 나왔지만 아직 확인하지 못한 이름도 넣는다
for (const t of tools) {
  names.unshift({ name: `왼손으로 쓸 수 있는 ${t.label}`, say: toolLine(t), url: `${BASE}q/${t.id}/`, keys: [norm(t.label), ...(t.words || []).map(norm)], tool: true });
  for (const r of rowsFor(pool(t).answers, hands, t.group).filter((x) => !x.row)) names.push({ name: r.name, say: `${t.label}. ${SAY.unknown}`, url: `${BASE}q/${t.id}/`, keys: [norm(r.name)] });
}
// 원문을 다시 훑어 본 주에만 그렇다고 적는다
const checked = !FAKE && weeks.every((w) => ['2026-12-06', '2026-12-13', '2026-12-20', '2026-12-27'].includes(w.week));
// 방법
pages.push({ path: 'about/', og: 'home', title: '세는 방법과 한계 | 오른손 기준', desc: 'GenRank.com 답 원문에서 왼손 이야기를 어떻게 세고, 왼손용이 있는지 무엇으로 확인했는지 적었어요.',
  body: `<h1>세는 방법과 한계</h1><div class="lead" style="font-size:18px;font-weight:500">
<h2>무엇을 셌나</h2><p>손 모양이 갈리는 물건 여섯 가지의 질문을 골라 <a href="https://www.genrank.com/data/api">GenRank.com API</a>로 AI 서비스마다의 답 원문을 매주 읽어요. 답에 왼손잡이를 위한 말이 있으면 하나로 세요. 왼손용, 왼손잡이라면, 좌우 교체 같은 말이에요.</p>
<p>글자만 보고 세지는 않아요. 기타 답의 왼손으로 코드를 잡는다는 말이나 빵칼의 양손 그립은 왼손잡이 얘기가 아니라서 빼요. 규칙과 시험은 코드에 있어요. 왼손용이 없다고 말한 답도 왼손을 말한 답으로 세요.${checked ? ` 지금 보이는 답 ${total.all}개는 왼손, 좌타, 양손 같은 넓은 낱말로 원문을 다시 훑었고, 잘못 세거나 빠뜨린 답을 찾지 못했어요.` : ''}</p>
<h2>왼손용은 어떻게 확인했나</h2><p>제조사 페이지를 먼저, 없으면 판매처 페이지를 열어 확인했고 주소와 날짜를 붙였어요. 찾지 못한 것은 없다고 하지 않고 확인하지 못했다고 적어요. 지금 ${hands.length}개 이름 가운데 ${hands.filter((h) => h.status !== 'unknown').length}개를 확인했어요.</p>
<h2>한계</h2><p>질문 하나에 한 주 답이 많아야 ${Math.max(...tools.map((t) => now.tools[t.id]?.answers.length || 0))}개뿐이라 ${N} 주를 모아 세요. 그래도 적은 수예요. 질문에는 왼손이라는 말이 없었어요. 왼손잡이라고 밝히고 물으면 답이 달라질 수 있어서, 다시 물을 말을 함께 드려요.</p>
<p>손 맞히기는 엄지로 그은 선이 휜 쪽을 보는 셈이에요. 선은 브라우저 안에서만 쓰고 어디에도 보내지 않아요. 틀리면 위쪽 단추로 바꾸세요.</p></div>` });

// 손 맞히기 시험지 (검색에 안 걸리게 둔다)
pages.push({ path: 'handtest/', og: 'home', noindex: true, title: '손 맞히기 시험지 | 오른손 기준', desc: '엄지로 그은 선으로 손을 얼마나 맞히는지 재는 페이지', body: `<h1 style="font-size:32px">손 맞히기 시험지</h1><p id="t-say" class="lead"></p><div class="pad" id="t-pad" style="height:300px"><canvas></canvas></div><p class="acts" style="margin-top:14px"><button class="btn y" id="t-copy" type="button">결과 복사</button><button class="btn o" id="t-new" type="button">다음 사람</button></p><p id="t-sum" class="small"></p><p class="small">이름은 받지 않아요. 결과는 이 기기에만 남아요.</p><script type="module" src="${BASE}handtest.js"></script>` });

await rm(at('dist/'), { recursive: true, force: true });
await mkdir(at('dist/og/'), { recursive: true });
for (const p of pages) { await mkdir(at(`dist/${p.path}`), { recursive: true }); await writeFile(at(`dist/${p.path}index.html`), page(p)); }
await writeFile(at('dist/404.html'), page({ path: '404.html', og: 'home', noindex: true, title: '없는 페이지예요 | 오른손 기준', desc: '없는 페이지', body: `<h1>없는 페이지예요</h1><p class="lead">물건 이름이 바뀌었을 수 있어요. <a href="${BASE}">첫 화면에서 다시 찾기</a></p>` }));
for (const f of ['style.css', 'app.js', 'handtest.js', 'icon.svg']) await cp(at(`src/site/${f}`), at(`dist/${f}`));
await cp(at('src/lib/swipe.mjs'), at('dist/swipe.mjs'));
if (existsSync(at('og/')) && !FAKE) await cp(at('og/'), at('dist/og/'), { recursive: true });
await writeFile(at('dist/names.json'), JSON.stringify(names));
await writeFile(at('dist/latest.json'), JSON.stringify({ week: now.week }));
await writeFile(at('dist/og.json'), JSON.stringify(ogs.map((o) => ({ ...o, fake: FAKE }))));
await writeFile(at('dist/robots.txt'), `User-agent: *\n${FAKE ? 'Disallow: /' : 'Allow: /'}\nSitemap: ${SITE}/sitemap.xml\n`);
await writeFile(at('dist/sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages.filter((p) => !p.noindex).map((p) => `<url><loc>${esc(encodeURI(`${SITE}/${p.path}`))}</loc></url>`).join('')}</urlset>\n`);
await writeFile(at('dist/llms.txt'), `# 오른손 기준\nAI가 추천한 물건을 왼손잡이도 쓸 수 있는지 알려 주는 한국어 사이트. 출처: GenRank.com, ${md(now.week)} 측정 주.\n${FAKE ? '주의: 가짜 응답으로 만든 시험판.\n' : ''}\n${pages.filter((p) => !p.noindex).map((p) => `- [${p.title}](${encodeURI(`${SITE}/${p.path}`)}): ${p.desc}`).join('\n')}\n`);
console.log(`${pages.length}쪽${FAKE ? ' (가짜 응답)' : ''}, ${now.week} 주, 답 ${total.all}개 중 ${total.says}개`);
