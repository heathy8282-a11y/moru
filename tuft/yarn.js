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

// 건 한 줄 = 실 한 줄. 줄 폭(선 쏘기 0.8cm) 안에 작은 고리를 촘촘히 섞어 찍어 복슬하게 보이게 함
// 폭이 넓으면(넓게 쏘기 3cm) 같은 고리를 폭에 맞춰 더 많이 찍어 같은 실처럼 보이게 함
const STEP_CM = 0.09, LOOP_SZ = 0.62;
const skipLoop = rnd => { rnd(); rnd(); rnd(); rnd(); };   // drawLoop가 쓰는 난수 4번
const spreadOf = w => w / 2 - 0.2;     // 고리 가운데가 줄 가운데에서 벗어나는 최대 거리 (고리 반지름만큼 빼서 바깥 끝이 폭과 같게)
const perStep = w => Math.max(2, Math.round(2 * w / LINE_W));
const carry = new WeakMap();   // 획마다 다음 고리까지 남은 거리
// 획의 점 idx → idx+1 구간에 고리를 찍음. 처음부터 다시 그려도 같은 모양이 나옴
function stampSegment(c, k, st, idx) {
  const p = st.p, hex = YARN[state.slots[st.s]].hex;
  const ax = p[idx * 2], ay = p[idx * 2 + 1];
  const bx = p[idx * 2 + 2] ?? ax, by = p[idx * 2 + 3] ?? ay;
  const len = Math.hypot(bx - ax, by - ay);
  const rnd = seeded((ax * 1000 + ay * 7919 + idx * 104729) | 0);
  const nx = len ? -(by - ay) / len : 0, ny = len ? (bx - ax) / len : 1;
  const w = strokeW(st), SPREAD = spreadOf(w), PER_STEP = perStep(w);
  let d = idx === 0 ? 0 : (carry.get(st) ?? 0);
  if (len === 0 && idx === 0) {          // 콕 한 번: 동그란 털 한 송이
    for (let i = 0, n = Math.round(9 * (w / LINE_W) ** 2); i < n; i++) {
      const a = rnd() * TAU, r = Math.sqrt(rnd()) * SPREAD, x = ax + Math.cos(a) * r, y = ay + Math.sin(a) * r;
      if (loopHere(x, y, st.s)) drawLoop(c, x * k, y * k, k, hex, rnd, LOOP_SZ);
      else skipLoop(rnd);
    }
    return;
  }
  for (; d <= len; d += STEP_CM) {
    const t = len ? d / len : 0, x = lerp(ax, bx, t), y = lerp(ay, by, t);
    for (let i = 0; i < PER_STEP; i++) {
      const o = (rnd() * 2 - 1) * SPREAD, f = (rnd() - 0.5) * STEP_CM;   // 옆으로, 앞뒤로 조금씩 섞음
      const lx = x + nx * o + ny * f, ly = y + ny * o - nx * f;
      if (loopHere(lx, ly, st.s)) drawLoop(c, lx * k, ly * k, k, hex, rnd, LOOP_SZ);
      else skipLoop(rnd);   // 안 그려도 난수는 같게 써서 다른 고리 모양이 그대로
    }
  }
  carry.set(st, d - len);
}
function stampStroke(c, k, st) {
  const n = st.p.length / 2;
  for (let i = 0; i < Math.max(1, n - 1); i++) stampSegment(c, k, st, i);
}
/* ----- 겹쳐 쏜 곳, 뽑은 곳 -----
   앞면: 털 고리 하나하나가 자기 색이 차지한 0.25cm 칸에 있을 때만 그림. 경계는 고리끼리 살짝 맞물려 빈틈 없이 폭신하게
   뒷면: 색마다 그 색이 차지한 칸 모양으로 또렷하게 오림 */
let loopOwn = null;   // renderYarn 하는 동안만 칸 기록
function loopHere(x, y, s) {
  if (!loopOwn) return true;
  const M = boardN() * SUB, u = Math.floor(x * SUB), v = Math.floor(y * SUB);
  return u >= 0 && v >= 0 && u < M && v < M && loopOwn[v * M + u] === s;
}
// 털 전체를 다시 그림 (되돌리기, 화면 크기 바뀜, 색 바꿈)
function renderYarn(cv, k) {
  const c = cv.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
  loopOwn = ownMap();
  c.save(); clipArea(c, k);
  for (const st of state.strokes) if (!isPull(st) && st.s >= 0) stampStroke(c, k, st);
  c.restore();
  loopOwn = null;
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
function stampBackSegment(c, k, st, idx) {
  const p = st.p, hex = YARN[state.slots[st.s]].hex;
  const ax = p[idx * 2], ay = p[idx * 2 + 1];
  const bx = p[idx * 2 + 2] ?? ax, by = p[idx * 2 + 3] ?? ay;
  const len = Math.hypot(bx - ax, by - ay);
  const nx = len ? -(by - ay) / len : 0, ny = len ? (bx - ax) / len : 1;
  const ux = len ? (bx - ax) / len : 1, uy = len ? (by - ay) / len : 0;
  c.lineCap = 'round';
  // 실땀 한 줄 폭 0.62cm. 넓게 쏘기는 여러 줄을 틈 없이 붙여 쏜 모습
  const W = strokeW(st), rows = Math.max(1, Math.round(W / 0.75)), w = W === LINE_W ? LINE_W * 0.78 : W / rows;
  const start = Math.ceil(((ax * ux + ay * uy) / 0.3)) * 0.3 - (ax * ux + ay * uy);   // 위치에 따라 고정된 간격
  for (let r = 0; r < rows; r++) {
    const o = (r - (rows - 1) / 2) * w;
    const x1 = (ax + nx * o) * k, y1 = (ay + ny * o) * k, x2 = (bx + nx * o) * k, y2 = (by + ny * o) * k;
    c.strokeStyle = shade(hex, -0.08); c.lineWidth = (rows > 1 ? w * 1.04 : w) * k;
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2 + ux * 0.01, y2 + uy * 0.01); c.stroke();
    c.strokeStyle = shade(hex, 0.22); c.lineWidth = 0.1 * k;             // 실 윗면 반짝
    const hl = w * 0.22 * k;
    c.beginPath(); c.moveTo(x1 - nx * hl, y1 - ny * hl); c.lineTo(x2 - nx * hl, y2 - ny * hl); c.stroke();
    c.strokeStyle = 'rgba(40, 28, 16, .28)'; c.lineWidth = Math.max(0.6, 0.05 * k);   // 땀 자국
    const half = w * 0.42 * k;
    for (let d = start; d <= len; d += 0.3) {
      const x = (ax + ux * d + nx * o) * k, y = (ay + uy * d + ny * o) * k;
      c.beginPath(); c.moveTo(x - nx * half, y - ny * half); c.lineTo(x + nx * half, y + ny * half); c.stroke();
    }
  }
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
