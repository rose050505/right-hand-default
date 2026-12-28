import test from 'node:test'; import assert from 'node:assert/strict';
import { findHand } from '../src/lib/hand.mjs';
const yes = [
  ['왼손잡이라면 Lift 왼손용도 있어요.', 'left'],
  ['왼손잡이: 아이노트 VM560RB가 언급됩니다.', 'left'],
  ['배터리 24개월. (왼손용 모델도 선택 가능)', 'left'],
  ['왼손 골퍼용은 주문해야 합니다.', 'left'],
  ['좌타용 헤드도 나옵니다.', 'left'],
  ['Available for left-handed players.', 'left'],
  ['좌우 대칭이라 어느 손이든 편합니다.', 'both'],
  ['핸들은 좌우 교체가 가능합니다.', 'both'],
  ['양손잡이용 디자인입니다.', 'both'],
];
const no = [
  '빵칼 바게트커팅 제빵 양손 그립감 절삭력좋은칼',
  '왼손으로 코드를 잡고 오른손으로 줄을 튕깁니다.',
  '왼손 손가락 끝이 아플 수 있어요.',
  '왼쪽 버튼이 조용합니다.',
  '오른손 엄지에 맞춘 모양입니다.',
  '양손용량이 큰 냄비',
  '',
];
for (const [t, k] of yes) test(`센다: ${t}`, () => { const r = findHand(t); assert.equal(r.says, true); assert.equal(r.kind, k); assert.ok(r.quote.length <= 92); });
for (const t of no) test(`안 센다: ${t || '(빈 글)'}`, () => assert.equal(findHand(t).says, false));
test('긴 문장은 왼손 말이 들어간 부분만 짧게 옮긴다', () => {
  const r = findHand('가'.repeat(120) + ' 왼손잡이용도 있습니다 ' + '나'.repeat(120));
  assert.match(r.quote, /왼손잡이/); assert.ok(r.quote.length <= 92);
});
