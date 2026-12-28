'use strict';
/* ===== 원단과 털 그리기 ===== */

// 원단(몽크스 클로스): 베이지 바탕에 성긴 올
function drawFabric(c, x, y, w, h, k) {
  c.save();
  c.fillStyle = '#efe6d2'; c.fillRect(x, y, w, h);
  c.strokeStyle = 'rgba(150, 125, 90, .16)'; c.lineWidth = Math.max(1, k * 0.08);
  c.beginPath();
  const gap = k * 0.5;
  for (let t = gap / 2; t < w; t += gap) { c.moveTo(x + t, y); c.lineTo(x + t, y + h); }
  for (let t = gap / 2; t < h; t += gap) { c.moveTo(x, y + t); c.lineTo(x + w, y + t); }
  c.stroke();
  c.restore();
}

// 털이 들어갈 수 있는 곳만 남김 (액자: 사각형, 거울: 거울 둘레 고리)
function clipArea(c, k, grow = 0.25) {
  const N = boardN();
  c.beginPath();
  if (isMirror()) {
    const m = product(), cx = N / 2 * k;
    c.arc(cx, cx, (m.maxOuter / 2 + grow) * k, 0, TAU);
    c.arc(cx, cx, m.glass / 2 * k, 0, TAU, true);
  } else c.rect(-grow * k, -grow * k, (N + grow * 2) * k, (N + grow * 2) * k);
  c.clip();
}

// 고리 하나: 살짝 눌린 동그라미 + 그림자 + 반짝임
function drawLoop(c, x, y, k, hex, rnd) {
  const rx = (0.3 + rnd() * 0.06) * k, ry = (0.24 + rnd() * 0.05) * k, a = rnd() * Math.PI;
  c.save(); c.translate(x, y); c.rotate(a);
  c.fillStyle = shade(hex, -0.32);
  c.beginPath(); c.ellipse(0.04 * k, 0.06 * k, rx, ry, 0, 0, TAU); c.fill();
  c.fillStyle = shade(hex, rnd() * 0.14 - 0.07);
  c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, TAU); c.fill();
  c.strokeStyle = shade(hex, 0.35); c.lineWidth = Math.max(0.6, 0.05 * k);
  c.beginPath(); c.ellipse(-0.04 * k, -0.04 * k, rx * 0.55, ry * 0.5, 0, Math.PI * 1.1, Math.PI * 1.8); c.stroke();
  c.restore();
}

const STEP_CM = 0.22, ACROSS = [-0.55, 0, 0.55];
const carry = new WeakMap();   // 획마다 다음 고리까지 남은 거리
// 획의 점 idx → idx+1 구간에 고리를 찍음. 처음부터 다시 그려도 같은 모양이 나옴
function stampSegment(c, k, st, idx) {
  const p = st.p, hex = YARN[state.slots[st.s]].hex;
  const ax = p[idx * 2], ay = p[idx * 2 + 1];
  const bx = p[idx * 2 + 2] ?? ax, by = p[idx * 2 + 3] ?? ay;
  const len = Math.hypot(bx - ax, by - ay);
  const rnd = seeded((ax * 1000 + ay * 7919 + idx * 104729) | 0);
  const nx = len ? -(by - ay) / len : 0, ny = len ? (bx - ax) / len : 1;
  let d = idx === 0 ? 0 : (carry.get(st) ?? 0);
  if (len === 0 && idx === 0) {
    for (const o of ACROSS) drawLoop(c, (ax + nx * o) * k, (ay + ny * o) * k, k, hex, rnd);
    for (const o of ACROSS) drawLoop(c, (ax + ny * o) * k, (ay - nx * o) * k, k, hex, rnd);
    return;
  }
  for (; d <= len; d += STEP_CM) {
    const t = len ? d / len : 0, x = lerp(ax, bx, t), y = lerp(ay, by, t);
    for (const o of ACROSS) {
      const j = (rnd() - 0.5) * 0.24;
      drawLoop(c, (x + nx * (o + j)) * k, (y + ny * (o + j)) * k, k, hex, rnd);
    }
  }
  carry.set(st, d - len);
}
function stampStroke(c, k, st) {
  const n = st.p.length / 2;
  for (let i = 0; i < Math.max(1, n - 1); i++) stampSegment(c, k, st, i);
}
// 털 전체를 다시 그림 (되돌리기, 화면 크기 바뀜, 색 바꿈)
function renderYarn(cv, k, strokes = state.strokes) {
  const c = cv.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
  c.save(); clipArea(c, k);
  for (const st of strokes) stampStroke(c, k, st);
  c.restore();
}
