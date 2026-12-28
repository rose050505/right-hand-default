// 사람 손으로 정확도를 재는 쪽. 왼손 세 번, 오른손 세 번을 섞어 긋게 하고 맞힌 수를 센다.
import { guessHand } from './swipe.mjs';
const $ = (s) => document.querySelector(s), pad = $('#t-pad'), cv = pad.querySelector('canvas'), g = cv.getContext('2d');
const load = () => { try { return JSON.parse(localStorage.getItem('handtest') || '[]'); } catch { return []; } };
let all = load(), order, i, pts;
const start = () => { order = ['left', 'right', 'left', 'right', 'left', 'right'].sort(() => Math.random() - .5); i = 0; all.push([]); ask(); };
const ask = () => { $('#t-say').textContent = i < 6 ? `${i + 1}/6. 폰을 ${order[i] === 'left' ? '왼손' : '오른손'}에 쥐고 그 손 엄지로 아래를 쓱 그어 주세요.` : '끝났어요. 고마워요.'; sum(); };
const sum = () => { const f = all.flat(), n = (h, k) => f.filter((r) => r.real === h && k(r)).length; $('#t-sum').textContent = ['left', 'right'].map((h) => `${h === 'left' ? '왼손' : '오른손'} ${n(h, () => 1)}번: 맞힘 ${n(h, (r) => r.said === h)}, 틀림 ${n(h, (r) => r.said && r.said !== h)}, 모르겠음 ${n(h, (r) => !r.said)}`).join(' / ') + ` (사람 ${all.filter((a) => a.length).length}명)`; };
const at = (e) => { const r = pad.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
const size = () => { const r = pad.getBoundingClientRect(); cv.width = r.width; cv.height = r.height; g.lineCap = 'round'; g.lineWidth = 18; g.strokeStyle = '#ffcf33'; };
size(); addEventListener('resize', size);
pad.addEventListener('pointerdown', (e) => { if (i > 5) return; pad.setPointerCapture(e.pointerId); pts = [at(e)]; g.clearRect(0, 0, 9999, 9999); });
pad.addEventListener('pointermove', (e) => { if (!pts) return; const p = at(e), q = pts.at(-1); g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(p.x, p.y); g.stroke(); pts.push(p); });
pad.addEventListener('pointerup', () => { if (!pts) return; const r = guessHand(pts); pts = null; all.at(-1).push({ real: order[i], said: r.hand, why: r.why, bend: +(r.bend || 0).toFixed(3), lean: +(r.lean || 0).toFixed(3) }); try { localStorage.setItem('handtest', JSON.stringify(all)); } catch {} i++; ask(); });
$('#t-new').onclick = start; $('#t-copy').onclick = async () => { const t = $('#t-sum').textContent + '\n' + JSON.stringify(all); try { await navigator.clipboard.writeText(t); } catch { prompt('복사하세요', t); } };
start();
