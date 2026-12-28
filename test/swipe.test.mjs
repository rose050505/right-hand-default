import test from 'node:test'; import assert from 'node:assert/strict';
import { guessHand } from '../src/lib/swipe.mjs';
// 흉내 낸 엄지: 축(화면 아래 구석) 둘레를 도는 호에 떨림을 더한다. 사람 손으로 잰 정확도가 아니다.
function rng(seed) { return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32); }
function thumb(hand, seed) {
  const r = rng(seed), w = 390, R = 190 + r() * 110;
  const px = w - 10 + r() * 50, py = 720 + r() * 90;
  const a0 = (100 + r() * 12) * Math.PI / 180, a1 = a0 + (28 + r() * 25) * Math.PI / 180;
  const pts = [], n = 18 + Math.floor(r() * 30), back = r() < 0.5;
  for (let i = 0; i <= n; i++) {
    const t = back ? 1 - i / n : i / n, a = a0 + (a1 - a0) * t;
    let x = px + R * Math.cos(a) + (r() - 0.5) * 3; const y = py - R * Math.sin(a) + (r() - 0.5) * 3;
    if (hand === 'left') x = w - x;
    pts.push({ x, y });
  }
  return pts;
}
for (const hand of ['left', 'right']) test(`흉내 낸 ${hand} 엄지 500번: 틀리게 말하지 않는다`, () => {
  let ok = 0, wrong = 0;
  for (let s = 1; s <= 500; s++) { const g = guessHand(thumb(hand, s * 7919)); if (g.hand === hand) ok++; else if (g.hand) wrong++; }
  assert.ok(ok >= 450, `맞힘 ${ok}`); assert.ok(wrong <= 5, `틀림 ${wrong}`);
});
test('곧은 선은 맞히지 않고 묻는다', () => assert.equal(guessHand(Array.from({ length: 40 }, (_, i) => ({ x: 50 + i * 6, y: 300 }))).hand, null));
test('짧게 스친 것은 맞히지 않는다', () => assert.equal(guessHand([{ x: 1, y: 1 }, { x: 9, y: 9 }]).why, 'short'));
test('빈 입력', () => assert.equal(guessHand([]).hand, null));
