import test from 'node:test'; import assert from 'node:assert/strict';
import { matchHand, rowsFor } from '../src/lib/match.mjs';
const T = [
  { group: 'mouse', name: '로지텍 Lift', aliases: ['lift', 'LIFT VERTICAL'], status: 'left_model' },
  { group: 'mouse', name: '로지텍 MX Vertical', aliases: ['mx vertical'], status: 'right_only' },
  { group: 'pen', name: '라미 사파리', aliases: ['lamy safari', '사파리'], status: 'left_model' },
];
test('띄어쓰기와 대소문자가 달라도 맞춘다', () => { assert.equal(matchHand('로지텍 LIFT VERTICAL', T, 'mouse').name, '로지텍 Lift'); assert.equal(matchHand('LAMY 사파리 스페셜 에디션', T, 'pen').name, '라미 사파리'); });
test('다른 물건과는 맞추지 않는다', () => assert.equal(matchHand('라미 사파리', T, 'mouse'), null));
test('표에 없으면 확인하지 못함', () => assert.equal(rowsFor([{ model: 'A', names: [{ name: '처음 보는 것', rank: 1 }] }], T, 'pen')[0].status, 'unknown'));
test('한 답에서 같은 물건을 두 번 불러도 한 번만 센다', () => {
  const r = rowsFor([{ model: 'A', names: [{ name: 'Lift', rank: 1 }, { name: 'Lift 왼손용', rank: 3 }] }, { model: 'B', names: [{ name: '로지텍 LIFT', rank: 2 }] }], T, 'mouse');
  assert.equal(r.length, 1); assert.equal(r[0].count, 2);
});
