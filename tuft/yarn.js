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

// 털이 들어갈 수 있는 곳만 남김 (액자: 사각형, 거울: 지름 45cm 원. 가운데와 바깥은 9단계에서 오림)
function clipArea(c, k, grow = 0.25) {
  const N = boardN();
  c.beginPath();
  if (isMirror()) {
    const cx = N / 2 * k;
    c.arc(cx, cx, (areaR() + grow) * k, 0, TAU);
  } else c.rect(-grow * k, -grow * k, (N + grow * 2) * k, (N + grow * 2) * k);
  c.clip();
}

// 고리 하나: 살짝 눌린 동그라미 + 그림자 + 반짝임
// shortPile이 true면 바리깡으로 민 털: 작고 납작하고 반짝임 없음 (난수는 긴 털과 같은 4번만 써서 자리가 같게)
let shortPile = false;
// sz: 고리 크기 배율 (건 한 줄은 0.8cm 폭 안에 작은 고리를 촘촘히 넣으려고 작게)
function drawLoop(c, x, y, k, hex, rnd, sz = 1) {
  if (shortPile) {
    const r = (0.17 + rnd() * 0.04) * k * sz;
    c.fillStyle = shade(hex, -0.2 + rnd() * 0.1);
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    c.fillStyle = shade(hex, -0.3);
    c.fillRect(x + (rnd() - 0.5) * r, y + (rnd() - 0.5) * r, Math.max(1, 0.05 * k * sz), Math.max(1, 0.05 * k * sz));
    return;
  }
  const rx = (0.3 + rnd() * 0.06) * k * sz, ry = (0.24 + rnd() * 0.05) * k * sz, a = rnd() * Math.PI, u = k * sz;
  c.save(); c.translate(x, y); c.rotate(a);
  c.fillStyle = shade(hex, -0.32);
  c.beginPath(); c.ellipse(0.04 * u, 0.06 * u, rx, ry, 0, 0, TAU); c.fill();
  c.fillStyle = shade(hex, rnd() * 0.14 - 0.07);
  c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, TAU); c.fill();
  c.strokeStyle = shade(hex, 0.35); c.lineWidth = Math.max(0.6, 0.05 * u);
  c.beginPath(); c.ellipse(-0.04 * u, -0.04 * u, rx * 0.55, ry * 0.5, 0, Math.PI * 1.1, Math.PI * 1.8); c.stroke();
  c.restore();
}

/* ----- 땀(stitch): 뒷면과 앞면이 같이 쓰는 자리 -----
   한 줄을 따라 STITCH(0.45cm)마다 땀 하나. 자리는 획 방향으로 잰 값을 STITCH 단위로 맞춰서 언제 다시 그려도 같음
   선 쏘기는 1줄, 넓게 쏘기(3cm)는 0.75cm 간격 4줄 */
const STITCH = 0.45;
function stitchRows(st) {
  const W = strokeW(st), rows = Math.max(1, Math.round(W / 0.75)), w = W / rows;
  return { rows, w, off: r => (r - (rows - 1) / 2) * w };
}
// 획의 점 idx → idx+1 구간의 땀마다 fn(x, y, 줄 번호, 방향 ux, uy)
function eachStitch(st, idx, fn) {
  const p = st.p;
  const ax = p[idx * 2], ay = p[idx * 2 + 1];
  const bx = p[idx * 2 + 2] ?? ax, by = p[idx * 2 + 3] ?? ay;
  const len = Math.hypot(bx - ax, by - ay);
  const ux = len ? (bx - ax) / len : 1, uy = len ? (by - ay) / len : 0, nx = -uy, ny = ux;
  const R = stitchRows(st);
  if (len === 0) {   // 콕 한 번
    if (idx === 0) for (let r = 0; r < R.rows; r++) fn(ax + nx * R.off(r), ay + ny * R.off(r), r, ux, uy);
    return;
  }
  const proj = ax * ux + ay * uy, start = Math.ceil(proj / STITCH) * STITCH - proj;
  for (let d = start; d <= len + 1e-6; d += STITCH) {
    for (let r = 0; r < R.rows; r++) { const o = R.off(r); fn(ax + ux * d + nx * o, ay + uy * d + ny * o, r, ux, uy); }
  }
}
const stitchSeed = (x, y, r, s) => (Math.round(x * 100) * 92821 + Math.round(y * 100) * 7919 + r * 104729 + s * 613) | 0;
const cellOf = (x, y) => {
  const M = boardN() * SUB, u = Math.floor(x * SUB), v = Math.floor(y * SUB);
  return u >= 0 && v >= 0 && u < M && v < M ? v * M + u : -1;
};

/* ----- 앞면: 땀 하나가 옆으로 퍼진 털 뭉치 -----
   털은 그 색이 차지한 폭보다 PILE 퍼짐(cm)만큼 더 바깥까지 퍼져서 작은 틈을 덮음 (긴 털은 더, 민 털은 덜) */
const pileSpread = () => shortPile ? CONFIG.pile.short : CONFIG.pile.long;
const LOOPS_PER_TUFT = 10, LOOP_SZ = 0.62;
function drawTuft(c, x, y, k, hex, half, rnd) {
  const Rt = half + pileSpread(), loopR = (shortPile ? 0.17 : 0.3) * LOOP_SZ;
  // 바닥: 기존 털 "뒤"로 깔아서 털 사이 바닥이 비지 않게
  c.save(); c.globalCompositeOperation = 'destination-over';
  c.fillStyle = shade(hex, -0.3);
  c.beginPath(); c.arc(x * k, y * k, (Rt - 0.02 - rnd() * 0.04) * k, 0, TAU); c.fill();   // 바닥은 퍼짐 끝까지 → 틈을 확실히 덮음
  c.restore();
  for (let i = 0; i < LOOPS_PER_TUFT; i++) {
    const a = rnd() * TAU, r = Math.pow(rnd(), 0.6) * Math.max(0, Rt - loopR);   // 가운데는 촘촘, 바깥은 성기게
    drawLoop(c, (x + Math.cos(a) * r) * k, (y + Math.sin(a) * r) * k, k, hex, rnd, LOOP_SZ);
  }
}
// ok(칸 번호): 이 땀을 그릴지 (그 색이 차지한 칸인지)
function stampFront(c, k, st, idx, ok) {
  const hex = YARN[state.slots[st.s]].hex, half = stitchRows(st).w / 2 - 0.1;
  eachStitch(st, idx, (x, y, r) => {
    const n = cellOf(x, y);
    if (n < 0 || !ok(n)) return;
    drawTuft(c, x, y, k, hex, half, seeded(stitchSeed(x, y, r, st.s)));
  });
}
function stampStroke(c, k, st, own) {
  const n = st.p.length / 2;
  for (let i = 0; i < Math.max(1, n - 1); i++) stampFront(c, k, st, i, m => own[m] === st.s);
}
// 털 전체를 다시 그림 (되돌리기, 화면 크기 바뀜, 색 바꿈)
function renderYarn(cv, k) {
  const c = cv.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
  const own = ownMap();
  c.save(); clipArea(c, k, 0.4);
  for (const st of state.strokes) if (!isPull(st) && st.s >= 0) stampStroke(c, k, st, own);
  c.restore();
}
// 쏘는 중 앞면: 이번 구간에서 새로 차지한 칸의 땀만 한 장에 더함 (다 쏜 곳은 그대로 둬서 가벼움)
function stampFrontLive(c, k, st, idx, before, own) {
  c.save(); clipArea(c, k, 0.4);
  stampFront(c, k, st, idx, n => own[n] === st.s && (!before || before[n] === -1));
  c.restore();
}
// 그 색이 차지한 칸을 가로 줄 단위로 묶어 오리기 틀로 (경계에 실선이 안 보이게 살짝 넓힘)
function clipOwned(c, k, col) {
  const own = ownMap(), M = boardN() * SUB, q = k / SUB;
  c.beginPath();
  for (let v = 0; v < M; v++) for (let u = 0; u < M; u++) {
    if (own[v * M + u] !== col) continue;
    let e = u; while (e + 1 < M && own[v * M + e + 1] === col) e++;
    c.rect(u * q - 0.4, v * q - 0.4, (e - u + 1) * q + 0.8, q + 0.8); u = e;
  }
  c.clip();
}

/* ===== 뒷면: 건을 쏜 쪽. 털 대신 촘촘히 박힌 실땀이 보임 ===== */
// 좌우 반전은 하지 않음 (화면은 앞면 기준, 실물은 공방이 뒤집어 쏨)
// 실땀: 땀마다 납작한 실 조각 하나 (점선처럼 끊김). 줄 사이와 땀 사이로 원단 바탕이 보임
const BACK_LEN = 0.4, BACK_W = 0.48;   // 땀 조각 길이·굵기(cm). 진한 테두리로 땀이 하나씩 끊겨 보임
function stampBackSegment(c, k, st, idx) {
  const hex = YARN[state.slots[st.s]].hex, edge = shade(hex, -0.42), body = shade(hex, -0.04), lite = shade(hex, 0.3);
  c.lineCap = 'round';
  eachStitch(st, idx, (x, y, r, ux, uy) => {
    const h = (BACK_LEN - BACK_W) / 2 + 0.01;   // 둥근 끝을 빼고 남는 반 길이
    const x1 = (x - ux * h) * k, y1 = (y - uy * h) * k, x2 = (x + ux * h) * k, y2 = (y + uy * h) * k;
    const line = (dx, dy, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x1 + dx, y1 + dy); c.lineTo(x2 + dx, y2 + dy); c.stroke(); };
    line(0.03 * k, 0.06 * k, BACK_W * k, 'rgba(40, 28, 16, .3)');              // 원단에 눌린 그림자
    line(0, 0, BACK_W * k, edge);                                               // 진한 테두리
    line(0, 0, (BACK_W - 0.07) * k, body);                                      // 실
    line(uy * 0.06 * k, -ux * 0.06 * k, Math.max(0.8, 0.08 * k), lite);          // 실 윗면 반짝
  });
}
function renderBack(cv, k, withDots = true) {
  const c = cv.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
  state.slots.forEach((_, col) => {
    const list = state.strokes.filter(st => !isPull(st) && st.s === col);
    if (!list.length) return;
    c.save(); clipArea(c, k); clipOwned(c, k, col);
    for (const st of list) {
      const n = st.p.length / 2;
      for (let i = 0; i < Math.max(1, n - 1); i++) stampBackSegment(c, k, st, i);
    }
    c.restore();
  });
  if (!withDots) return;
  c.save(); clipArea(c, k);
  for (const d of state.dots || []) drawBackDot(c, d[0] * k, d[1] * k, k, YARN[d[2]].hex);
  c.restore();
}
// 쏘는 중 뒷면: 이 획이 차지한 칸(쏘기 전엔 비어 있던 칸) 안에만 실땀을 그림. 이미 실이 있던 곳은 그대로
// (넓게 쏘기는 건보다 앞쪽 칸을 먼저 차지하므로, 새로 차지한 칸만이 아니라 이 구간 둘레의 내 칸 전체를 틀로 씀)
function stampBackLive(c, k, st, idx, before, own) {
  const M = boardN() * SUB, q = k / SUB, p = st.p, R = strokeW(st) / 2 + 0.3;
  const ax = p[idx * 2], ay = p[idx * 2 + 1], bx = p[idx * 2 + 2] ?? ax, by = p[idx * 2 + 3] ?? ay;
  const u0 = Math.max(0, Math.floor((Math.min(ax, bx) - R) * SUB)), u1 = Math.min(M - 1, Math.floor((Math.max(ax, bx) + R) * SUB));
  const v0 = Math.max(0, Math.floor((Math.min(ay, by) - R) * SUB)), v1 = Math.min(M - 1, Math.floor((Math.max(ay, by) + R) * SUB));
  const mine = n => own[n] === st.s && (!before || before[n] === -1);
  c.save(); clipArea(c, k);
  c.beginPath();
  let any = false;
  for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) {
    if (!mine(v * M + u)) continue;
    let e = u; while (e + 1 <= u1 && mine(v * M + e + 1)) e++;
    c.rect(u * q - 0.4, v * q - 0.4, (e - u + 1) * q + 0.8, q + 0.8); u = e; any = true;
  }
  if (any) { c.clip(); stampBackSegment(c, k, st, idx); }
  c.restore();
}
// 실 뽑기: 비운 칸을 뒷면 그림에서 지움
function clearBackCells(c, k, freed) {
  if (!freed.length) return;
  const M = boardN() * SUB, q = k / SUB;
  c.save(); c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000';
  c.beginPath();
  for (let i = 0; i < freed.length; i += 2) { const n = freed[i], u = n % M, v = (n - u) / M; c.rect(u * q - 0.3, v * q - 0.3, q + 0.6, q + 0.6); }
  c.fill(); c.restore();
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
  const key = `${px}|${k}|${state.slots.join()}|${strokesKey()}`;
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
  const mc = mask.getContext('2d'), grid = computeGrid(), e = (CONFIG.pile.long + 0.07) * k;
  // 민 칸 + 그 옆 빈 틈(긴 털 퍼짐만큼)은 "짧게": 민 곳 털이 빈 틈으로 길게 삐져나오지 않게
  mc.fillStyle = '#000';
  for (let n = 0; n < shave.length; n++) if (shave[n] === '1') mc.fillRect((n % N) * k - e, Math.floor(n / N) * k - e, k + e * 2, k + e * 2);
  // 실이 있는 안 민 칸은 정확히 "길게"
  mc.globalCompositeOperation = 'destination-out';
  for (let n = 0; n < shave.length; n++) if (shave[n] !== '1' && grid[n] >= 0) mc.fillRect((n % N) * k, Math.floor(n / N) * k, k, k);
  mc.globalCompositeOperation = 'source-over';
  for (let n = 0; n < shave.length; n++) if (shave[n] === '1') mc.fillRect((n % N) * k - 0.5, Math.floor(n / N) * k - 0.5, k + 1, k + 1);
  const part = (src, op) => {
    const t = document.createElement('canvas'); t.width = t.height = px;
    const tc = t.getContext('2d'); tc.drawImage(src, 0, 0);
    tc.globalCompositeOperation = op; tc.drawImage(mask, 0, 0);
    return t;
  };
  // 짧게 민 곳: 털 끝이 잘린 벨벳처럼 납작한 털 (틈은 덜 덮여 원단이 더 보임)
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
