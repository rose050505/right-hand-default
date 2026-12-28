// 엄지로 그은 선의 휜 쪽으로 손을 맞힌다.
// 엄지는 손바닥 아래쪽 관절을 축으로 돈다. 오른손이면 축이 선의 오른쪽 아래, 왼손이면 왼쪽 아래에 있다.
// 선에 원을 맞춰 축의 위치를 구한다. 거의 곧거나 축이 위에 있으면 맞히지 않고 물어본다.

export function fitCircle(pts) {
  const n = pts.length;
  if (n < 5) return null;
  const mx = pts.reduce((a, p) => a + p.x, 0) / n, my = pts.reduce((a, p) => a + p.y, 0) / n;
  let suu = 0, svv = 0, suv = 0, suuu = 0, svvv = 0, suvv = 0, svuu = 0;
  for (const p of pts) {
    const u = p.x - mx, v = p.y - my;
    suu += u * u; svv += v * v; suv += u * v;
    suuu += u * u * u; svvv += v * v * v; suvv += u * v * v; svuu += v * u * u;
  }
  const det = suu * svv - suv * suv;
  if (Math.abs(det) < 1e-6 * (suu + svv) ** 2) return null;
  const a = (suuu + suvv) / 2, b = (svvv + svuu) / 2;
  const uc = (a * svv - b * suv) / det, vc = (b * suu - a * suv) / det;
  return { x: uc + mx, y: vc + my, r: Math.sqrt(uc * uc + vc * vc + (suu + svv) / n) };
}

// 손가락이 멈칫한 곳에 점이 몰리면 원이 끌려가므로 같은 간격으로 다시 찍는다.
export function resample(pts, step = 6) {
  if (!pts.length) return [];
  const out = [{ x: pts[0].x, y: pts[0].y }];
  let last = out[0];
  for (let i = 1; i < pts.length; i++) {
    let d = Math.hypot(pts[i].x - last.x, pts[i].y - last.y);
    while (d >= step) {
      last = { x: last.x + ((pts[i].x - last.x) * step) / d, y: last.y + ((pts[i].y - last.y) * step) / d };
      out.push(last);
      d = Math.hypot(pts[i].x - last.x, pts[i].y - last.y);
    }
  }
  return out;
}

/** @returns {{ hand: 'left'|'right'|null, why: 'short'|'straight'|'middle'|'odd'|'ok', bend?: number, lean?: number }} */
export function guessHand(raw) {
  const pts = resample(raw);
  if (pts.length < 14) return { hand: null, why: 'short' };
  const a = pts[0], b = pts[pts.length - 1];
  const chord = Math.hypot(b.x - a.x, b.y - a.y);
  if (chord < 70) return { hand: null, why: 'short' };
  let sag = 0;
  for (const p of pts) sag = Math.max(sag, Math.abs((b.x - a.x) * (a.y - p.y) - (a.x - p.x) * (b.y - a.y)) / chord);
  const bend = sag / chord;
  if (bend < 0.035) return { hand: null, why: 'straight', bend };
  const c = fitCircle(pts);
  if (!c) return { hand: null, why: 'straight', bend };
  const lean = (c.x - (a.x + b.x) / 2) / c.r;
  const below = (c.y - (a.y + b.y) / 2) / c.r;
  if (below < -0.25) return { hand: null, why: 'odd', bend, lean };
  if (Math.abs(lean) < 0.12) return { hand: null, why: 'middle', bend, lean };
  return { hand: lean > 0 ? 'right' : 'left', why: 'ok', bend, lean };
}
