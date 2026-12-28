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
// shortPile이 true면 바리깡으로 민 털: 작고 납작하고 반짝임 없음 (난수는 긴 털과 같은 4번만 써서 자리가 같게)
let shortPile = false;
function drawLoop(c, x, y, k, hex, rnd) {
  if (shortPile) {
    const r = (0.17 + rnd() * 0.04) * k;
    c.fillStyle = shade(hex, -0.2 + rnd() * 0.1);
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    c.fillStyle = shade(hex, -0.3);
    c.fillRect(x + (rnd() - 0.5) * r, y + (rnd() - 0.5) * r, Math.max(1, 0.05 * k), Math.max(1, 0.05 * k));
    return;
  }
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

/* ===== 뒷면: 건을 쏜 쪽. 털 대신 촘촘히 박힌 실땀이 보임 ===== */
// 좌우 반전은 하지 않음 (화면은 앞면 기준, 실물은 공방이 뒤집어 쏨)
function stampBackSegment(c, k, st, idx) {
  const p = st.p, hex = YARN[state.slots[st.s]].hex;
  const ax = p[idx * 2], ay = p[idx * 2 + 1];
  const bx = p[idx * 2 + 2] ?? ax, by = p[idx * 2 + 3] ?? ay;
  const len = Math.hypot(bx - ax, by - ay);
  const nx = len ? -(by - ay) / len : 0, ny = len ? (bx - ax) / len : 1;
  const ux = len ? (bx - ax) / len : 1, uy = len ? (by - ay) / len : 0;
  c.lineCap = 'round';
  for (const o of ACROSS) {
    const x1 = (ax + nx * o) * k, y1 = (ay + ny * o) * k, x2 = (bx + nx * o) * k, y2 = (by + ny * o) * k;
    c.strokeStyle = shade(hex, -0.08); c.lineWidth = 0.46 * k;
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2 + ux * 0.01, y2 + uy * 0.01); c.stroke();
    c.strokeStyle = shade(hex, 0.22); c.lineWidth = 0.08 * k;            // 실 윗면 반짝
    c.beginPath(); c.moveTo(x1 - nx * 0.08 * k, y1 - ny * 0.08 * k); c.lineTo(x2 - nx * 0.08 * k, y2 - ny * 0.08 * k); c.stroke();
    c.strokeStyle = 'rgba(40, 28, 16, .28)'; c.lineWidth = Math.max(0.6, 0.05 * k);   // 땀 자국
    const start = Math.ceil(((ax * ux + ay * uy) / 0.3)) * 0.3 - (ax * ux + ay * uy);   // 위치에 따라 고정된 간격
    for (let d = start; d <= len; d += 0.3) {
      const x = (ax + ux * d + nx * o) * k, y = (ay + uy * d + ny * o) * k;
      c.beginPath(); c.moveTo(x - nx * 0.2 * k, y - ny * 0.2 * k); c.lineTo(x + nx * 0.2 * k, y + ny * 0.2 * k); c.stroke();
    }
  }
}
function renderBack(cv, k, withDots = true) {
  const c = cv.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
  c.save(); clipArea(c, k);
  for (const st of state.strokes) {
    const n = st.p.length / 2;
    for (let i = 0; i < Math.max(1, n - 1); i++) stampBackSegment(c, k, st, i);
  }
  if (withDots) for (const d of state.dots || []) drawBackDot(c, d[0] * k, d[1] * k, k, YARN[d[2]].hex);
  c.restore();
}
// 펀치니들 고리의 뒷면: 짧게 꿰맨 실땀
function drawBackDot(c, x, y, k, hex, grow = 1) {
  const w = 0.32 * k * grow;
  c.lineCap = 'round';
  c.strokeStyle = 'rgba(30, 20, 10, .35)'; c.lineWidth = 0.22 * k;
  c.beginPath(); c.moveTo(x - w + 1, y + 1.5); c.lineTo(x + w + 1, y + 1.5); c.stroke();
  c.strokeStyle = hex; c.lineWidth = 0.2 * k;
  c.beginPath(); c.moveTo(x - w, y); c.lineTo(x + w, y); c.stroke();
  c.fillStyle = shade(hex, -0.35);
  c.beginPath(); c.arc(x - w, y, 0.06 * k, 0, TAU); c.arc(x + w, y, 0.06 * k, 0, TAU); c.fill();
}

/* ===== 길이 조절: 긴 털과 짧게 민 털을 칸별로 섞어 그림 ===== */
// state.shave: 칸마다 '1'이면 짧게 민 곳
const pileCache = { key: '', long: null, short: null };
function pileLayers(px, k) {
  const key = `${px}|${k}|${state.strokes.length}|${state.slots.join()}|${state.strokes.reduce((a, st) => a + st.p.length, 0)}`;
  if (pileCache.key !== key) {
    const make = sh => { const cv = document.createElement('canvas'); cv.width = cv.height = px; shortPile = sh; renderYarn(cv, k); shortPile = false; return cv; };
    pileCache.long = make(false); pileCache.short = make(true); pileCache.key = key;
  }
  return pileCache;
}
const hasShave = () => !!state.shave && state.shave.includes('1');
// 긴 털이 짧은 털 위로 도드라져 보이게 그림자를 깔고 합침
function renderPile(cv, k, live = null) {
  const shave = live || state.shave;
  const c = cv.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
  if (!shave || !shave.includes('1')) { renderYarn(cv, k); drawDots(c, k); return; }
  const N = boardN(), px = cv.width, L = pileLayers(px, k);
  const mask = document.createElement('canvas'); mask.width = mask.height = px;
  const mc = mask.getContext('2d'); mc.fillStyle = '#000';
  for (let n = 0; n < shave.length; n++) if (shave[n] === '1') mc.fillRect((n % N) * k - 0.5, Math.floor(n / N) * k - 0.5, k + 1, k + 1);
  const part = (src, op) => {
    const t = document.createElement('canvas'); t.width = t.height = px;
    const tc = t.getContext('2d'); tc.drawImage(src, 0, 0);
    tc.globalCompositeOperation = op; tc.drawImage(mask, 0, 0);
    return t;
  };
  // 짧게 민 곳: 털 끝이 잘린 벨벳처럼 고른 바닥색 위에 작은 점
  const grid = computeGrid();
  for (let n = 0; n < shave.length; n++) if (shave[n] === '1' && grid[n] >= 0) {
    c.fillStyle = shade(YARN[state.slots[grid[n]]].hex, -0.06);
    c.fillRect((n % N) * k - 0.3, Math.floor(n / N) * k - 0.3, k + 0.6, k + 0.6);
  }
  c.drawImage(part(L.short, 'destination-in'), 0, 0);
  const longPart = part(L.long, 'destination-out');
  c.save();
  c.shadowColor = 'rgba(40, 28, 16, .55)'; c.shadowBlur = 0.6 * k; c.shadowOffsetX = 0.12 * k; c.shadowOffsetY = 0.28 * k;
  c.drawImage(longPart, 0, 0);
  c.restore();
  c.drawImage(longPart, 0, 0);
  drawDots(c, k);
}

/* ===== 펀치니들 고리: 털 위에 봉긋하게 올라온 작은 고리 ===== */
// state.dots: [x(cm), y(cm), 실 번호(0~11), 묶음 번호]
function drawPunchLoop(c, x, y, k, hex, grow = 1) {
  const r = 0.3 * k * grow;
  c.fillStyle = 'rgba(30, 20, 10, .35)';
  c.beginPath(); c.ellipse(x + 0.06 * k, y + 0.12 * k, r * 1.05, r * 0.9, 0, 0, TAU); c.fill();
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, shade(hex, 0.35)); g.addColorStop(0.6, hex); g.addColorStop(1, shade(hex, -0.3));
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  c.strokeStyle = shade(hex, -0.4); c.lineWidth = Math.max(0.8, 0.05 * k);
  c.beginPath(); c.arc(x, y + r * 0.1, r * 0.45, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
}
function drawDots(c, k, ox = 0, oy = 0) {
  if (!state.dots || !state.dots.length) return;
  c.save(); c.translate(ox, oy); clipArea(c, k, 0.4);
  for (const d of state.dots) drawPunchLoop(c, d[0] * k, d[1] * k, k, YARN[d[2]].hex);
  c.restore();
}
