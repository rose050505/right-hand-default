import { guessHand } from './swipe.mjs';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const html = document.documentElement, BASE = html.dataset.base;
const save = (h) => { try { localStorage.setItem('hand', h); } catch {} };
function setHand(h) { html.dataset.hand = h; save(h); $$('[data-flip]').forEach((b) => { b.textContent = h === 'left' ? '오른손으로 보기' : '왼손으로 보기'; }); }
if (html.dataset.hand) setHand(html.dataset.hand);
$$('[data-flip]').forEach((b) => b.addEventListener('click', () => setHand(html.dataset.hand === 'left' ? 'right' : 'left')));

const toast = $('.toast'); let tt;
function say(m) { toast.textContent = m; toast.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => toast.classList.remove('on'), 2200); }
async function copy(text) { try { await navigator.clipboard.writeText(text); say('복사했어요'); } catch { window.prompt('길게 눌러 복사하세요', text); } }
document.addEventListener('click', async (e) => {
  const c = e.target.closest('[data-copy]'); if (c) return copy(c.dataset.copy);
  const s = e.target.closest('[data-share]'); if (!s) return;
  const d = { title: document.title, text: s.dataset.share, url: location.href.split('#')[0] };
  if (navigator.share) { try { await navigator.share(d); } catch (x) { if (x.name !== 'AbortError') copy(`${d.text}\n${d.url}`); } } else copy(`${d.text}\n${d.url}`);
});

// 엄지로 긋기
const pad = $('.pad:not(#t-pad)');
if (pad) {
  const cv = $('canvas', pad), g = cv.getContext('2d'), line = $('.say', pad), first = line.innerHTML; let pts = null;
  const size = () => { const r = pad.getBoundingClientRect(), k = devicePixelRatio || 1; cv.width = r.width * k; cv.height = r.height * k; g.setTransform(k, 0, 0, k, 0, 0); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#ffcf33'; };
  size(); addEventListener('resize', size);
  const at = (e) => { const r = pad.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const why = { short: '조금 더 길게 쓸어 보세요.', straight: '선이 곧아서 어느 손인지 모르겠어요. 폰을 한 손에 쥐고 엄지로 쓸어 보세요.', middle: '가운데라 헷갈려요. 한 번만 더 쓸어 보세요.', odd: '엄지로 그은 선 같지 않아요. 폰을 한 손에 쥐고 해 보세요.' };
  pad.addEventListener('pointerdown', (e) => { if (e.isPrimary === false) return; pad.setPointerCapture(e.pointerId); pts = [at(e)]; g.clearRect(0, 0, 9999, 9999); pad.classList.add('done'); });
  pad.addEventListener('pointermove', (e) => {
    if (!pts || e.isPrimary === false) return;
    for (const c of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) {
      const p = at(c), q = pts.at(-1); g.lineWidth = Math.max(9, 26 - Math.hypot(p.x - q.x, p.y - q.y) * .7);
      g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(p.x, p.y); g.stroke(); pts.push(p);
    }
  });
  const end = () => {
    if (!pts) return; const r = guessHand(pts); pts = null;
    if (!r.hand) { line.textContent = why[r.why]; return; }
    setHand(r.hand);
    line.innerHTML = r.hand === 'left' ? '<b>왼손</b>이시네요. 물건을 왼손용으로 뒤집어 놓았어요.' : '<b>오른손</b>이시네요. 왼손잡이에게 줄 선물이라면 아래를 보세요.';
  };
  pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', () => { pts = null; line.innerHTML = first; pad.classList.remove('done'); g.clearRect(0, 0, 9999, 9999); });
  $$('[data-set]').forEach((b) => b.addEventListener('click', () => { setHand(b.dataset.set); g.clearRect(0, 0, 9999, 9999); pad.classList.add('done'); line.innerHTML = b.dataset.set === 'left' ? '<b>왼손</b>으로 볼게요. 물건을 뒤집어 놓았어요.' : '<b>오른손</b>으로 볼게요. 왼손잡이에게 줄 선물을 고를 때 쓰세요.'; }));
}

// 이름으로 찾기
const box = $('#find');
if (box) {
  const out = $('.found'), key = (s) => s.toLowerCase().normalize('NFKC').replace(/[\s\-_/·.,'"()[\]]+/g, ''); let names, loading;
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const load = () => loading ||= (async () => {
    const slow = setTimeout(() => { out.textContent = '이름표를 불러오는 중이에요. 조금 느리네요.'; }, 1200);
    try { const r = await fetch(`${BASE}names.json`, { signal: AbortSignal.timeout(9000) }); if (!r.ok) throw 0; names = await r.json(); }
    catch { loading = null; out.innerHTML = '이름표를 불러오지 못했어요. <button class="flip" type="button" data-again>다시 불러오기</button>'; }
    finally { clearTimeout(slow); }
  })();
  const show = async () => {
    const q = key(box.value); if (!q) { out.textContent = ''; return; }
    if (!names) { await load(); if (!names) return; }
    if (q !== key(box.value)) return;
    // 붙여 쓴 이름이 통째로 맞는 것 먼저, 다음은 친 낱말이 모두 들어 있는 것, 마지막은 물건 이름
    const words = box.value.split(/\s+/).map(key).filter(Boolean), rank = (n) => n.keys.some((k) => k === q) ? 0 : n.keys.some((k) => k.includes(q) || (!n.tool && k.length > 3 && q.includes(k))) ? 1 : words.length > 1 && words.filter((w) => !names.some((x) => x.tool && x.keys.includes(w))).length && words.every((w) => n.keys.some((k) => k.includes(w)) || names.some((x) => x.tool && x.keys.includes(w))) ? 2 : n.tool && words.some((w) => n.keys.includes(w)) ? 3 : 9;
    const hit = names.map((n) => [rank(n), n]).filter(([r]) => r < 9).sort((a, b) => a[0] - b[0]).map(([, n]) => n).filter((n, i, a) => a.findIndex((m) => m.name === n.name) === i).slice(0, 6);
    if (hit.length) { out.innerHTML = hit.map((n) => `<a href="${esc(n.url)}"><b>${esc(n.name)}</b><span>${esc(n.say)}</span></a>`).join(''); return; }
    const t = box.value.trim();
    out.innerHTML = `<p>${esc(t)}: 아직 확인하지 못한 이름이에요. 사기 전에 가게에 이렇게 물어보세요.</p><button class="btn y" type="button" data-copy="${esc(t)}, 왼손용이 따로 있나요? 있으면 정확한 모델명을 알려 주세요.">물어볼 말 복사</button>`;
  };
  box.addEventListener('focus', load, { once: true }); box.addEventListener('input', show);
  out.addEventListener('click', (e) => { if (e.target.closest('[data-again]')) show(); });
}

// 열어 둔 사이 새 주 자료가 올라왔는지
const wk = html.dataset.week;
if (wk) fetch(`${BASE}latest.json`, { cache: 'no-store', signal: AbortSignal.timeout(6000) }).then((r) => r.json()).then((d) => {
  if (d.week > wk) { const p = document.createElement('p'); p.className = 'late'; p.innerHTML = '<span class="wrap" style="display:block">새 측정 주가 나왔어요. <a href="">다시 열기</a></span>'; document.body.prepend(p); }
}).catch(() => {});
