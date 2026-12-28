// 답에 나온 이름을 우리가 확인한 왼손용 표와 맞춘다. 표에 없으면 「아직 확인하지 못함」이다.
export const norm = (s) => String(s || '').toLowerCase().normalize('NFKC').replace(/[\s\-_/·.,'"()[\]「」]+/g, '');

export function matchHand(name, table, group) {
  const n = norm(name);
  let best = null, bestLen = 0;
  for (const row of table) {
    if (group && row.group !== group) continue;
    // 이름이 비슷한 다른 모델(Qi4D 와 Qi4D Max)에 붙지 않게 막는다.
    if ((row.exclude || []).some((x) => n.includes(norm(x)))) continue;
    for (const alias of [row.name, ...(row.aliases || [])]) {
      const a = norm(alias);
      if (!a) continue;
      // 짧은 영문 별칭은 다른 낱말에 섞이기 쉬워 똑같을 때만 맞춘다.
      const hit = a.length <= (/[가-힣]/.test(a) ? 2 : 3) ? n === a : n.includes(a);
      if (hit && a.length > bestLen) { best = row; bestLen = a.length; }
    }
  }
  return best;
}

const ORDER = { left_model: 0, both: 1, try: 2, right_only: 3, unknown: 4 };

/** 질문 하나의 답들에서 이름을 모아 왼손 판정을 붙인다. */
export function rowsFor(answers, table, group) {
  const seen = new Map();
  for (const a of answers) {
    const inThis = new Set();
    for (const e of a.names || []) {
      const row = matchHand(e.name, table, group);
      const key = row ? `t:${row.name}` : `e:${e.slug || norm(e.name)}`;
      if (!seen.has(key)) seen.set(key, { key, name: row ? row.name : e.name, slug: e.slug, row, count: 0, best: Infinity, said: [] });
      const it = seen.get(key);
      if (!inThis.has(key)) { it.count += 1; it.said.push(a.model); inThis.add(key); }
      if ((e.rank ?? 99) < it.best) { it.best = e.rank ?? 99; if (e.slug) it.slug = e.slug; }
    }
  }
  return [...seen.values()]
    .map((it) => ({ ...it, status: it.row?.status || 'unknown' }))
    .sort((x, y) => ORDER[x.status] - ORDER[y.status] || y.count - x.count || x.best - y.best);
}
