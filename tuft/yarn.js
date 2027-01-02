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
function areaPath(c, k, grow = 0.25) {
  const N = boardN();
  c.beginPath();
  if (isMirror()) {
    const cx = N / 2 * k;
    c.arc(cx, cx, (areaR() + grow) * k, 0, TAU);
  } else c.rect(-grow * k, -grow * k, (N + grow * 2) * k, (N + grow * 2) * k);
}
function clipArea(c, k, grow = 0.25) { areaPath(c, k, grow); c.clip(); }
// 한 장을 다 그린 뒤 털이 들어갈 수 있는 곳 바깥만 한 번에 지움 (도장마다 오리기 틀을 거치면 느려서)
function trimArea(c, k, grow = 0.25) {
  c.save(); c.globalCompositeOperation = 'destination-in'; c.fillStyle = '#000'; areaPath(c, k, grow); c.fill(); c.restore();
}
// 전체 다시 그릴 때 쓰는 보조 한 장 (바닥, 한 색씩 실땀)
const spareCv = [document.createElement('canvas'), document.createElement('canvas')];
function spare(i, like) {
  const cv = spareCv[i];
  if (cv.width !== like.width || cv.height !== like.height) { cv.width = like.width; cv.height = like.height; }
  const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
  return c;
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
// 털 뭉치 하나를 처음부터 그림 (도장을 만들 때만 씀)
function paintTuft(c, x, y, k, hex, half, rnd) {
  const Rt = half + pileSpread(), loopR = (shortPile ? 0.17 : 0.3) * LOOP_SZ;
  for (let i = 0; i < LOOPS_PER_TUFT; i++) {
    const a = rnd() * TAU, r = Math.pow(rnd(), 0.6) * Math.max(0, Rt - loopR);   // 가운데는 촘촘, 바깥은 성기게
    drawLoop(c, (x + Math.cos(a) * r) * k, (y + Math.sin(a) * r) * k, k, hex, rnd, LOOP_SZ);
  }
}
/* ----- 도장: 색·털 길이·배율마다 털 뭉치 16가지와 바닥 3가지를 미리 그려 두고, 찍을 때는 붙이기만 함 -----
   (예전에는 땀마다 고리 10개를 새로 계산해서, 원단이 가득 차면 앞면을 다시 그리는 데 몇 초씩 걸렸음)
   흐림·그림자 효과는 도장에 쓰지 않음. 고리의 진한 아랫면은 예전처럼 도장 안에 그려져 있음 */
const TUFT_KINDS = 16, BASE_KINDS = 3, stampCache = new Map();
function tuftStamps(hex, k, half) {
  const key = `${hex}|${k.toFixed(3)}|${shortPile ? 1 : 0}|${half.toFixed(3)}`;
  let st = stampCache.get(key);
  if (st) return st;
  if (stampCache.size > 60) stampCache.clear();
  const Rt = half + pileSpread(), R = Math.ceil((Rt + 0.3 + 0.1) * k) + 2, size = R * 2;
  const make = fn => { const cv = document.createElement('canvas'); cv.width = cv.height = size; fn(cv.getContext('2d')); return cv; };
  st = { R, tufts: [], bases: [] };
  for (let i = 0; i < TUFT_KINDS; i++) {
    st.tufts.push(make(c => { c.translate(R, R); paintTuft(c, 0, 0, k, hex, half, seeded(i * 7919 + 17)); }));
  }
  for (let i = 0; i < BASE_KINDS; i++) {   // 바닥: 퍼짐 끝까지 (틈을 확실히 덮음), 크기만 살짝 다르게
    const r = (Rt - 0.02 - (i + 0.5) / BASE_KINDS * 0.04) * k;
    st.bases.push(make(c => { c.fillStyle = shade(hex, -0.3); c.beginPath(); c.arc(R, R, r, 0, TAU); c.fill(); }));
  }
  stampCache.set(key, st);
  return st;
}
// 땀 하나 = 바닥(기존 털 "뒤"로 깔아서 털 사이 바닥이 비지 않게) + 털 뭉치 도장. 자리 난수로 모양을 골라 늘 같은 모양
// 전체를 다시 그릴 때는 바닥을 따로 한 장(tuftBase)에 모았다가 마지막에 털 밑으로 한 번에 깖 (결과는 같고 훨씬 빠름)
let tuftBase = null;
function drawTuft(c, x, y, k, hex, half, rnd) {
  const st = tuftStamps(hex, k, half), R = st.R;
  const px = Math.round(x * k) - R, py = Math.round(y * k) - R;   // 딱 맞는 픽셀에 붙여야 빠름
  const base = st.bases[(rnd() * BASE_KINDS) | 0];
  if (tuftBase) tuftBase.drawImage(base, px, py);
  else { c.globalCompositeOperation = 'destination-over'; c.drawImage(base, px, py); c.globalCompositeOperation = 'source-over'; }
  c.drawImage(st.tufts[(rnd() * TUFT_KINDS) | 0], px, py);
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
  tuftBase = spare(0, cv);
  try { for (const st of state.strokes) if (!isPull(st) && st.s >= 0) stampStroke(c, k, st, own); }
  finally { tuftBase = null; }
  c.globalCompositeOperation = 'destination-over'; c.drawImage(spareCv[0], 0, 0); c.globalCompositeOperation = 'source-over';
  trimArea(c, k, 0.4);
}
// 쏘는 중 앞면: 이번 구간에서 새로 차지한 칸의 땀만 한 장에 더함 (다 쏜 곳은 그대로 둬서 가벼움)
function stampFrontLive(c, k, st, idx, before, own) {
  c.save(); clipArea(c, k, 0.4);
  stampFront(c, k, st, idx, n => own[n] === st.s && (!before || before[n] === -1));
  c.restore();
}
// 그 색이 차지한 칸을 가로 줄 단위로 묶어 오리기 틀로 (경계에 실선이 안 보이게 살짝 넓힘)
function ownedPath(c, k, col) {
  const own = ownMap(), M = boardN() * SUB, q = k / SUB;
  c.beginPath();
  for (let v = 0; v < M; v++) for (let u = 0; u < M; u++) {
    if (own[v * M + u] !== col) continue;
    let e = u; while (e + 1 < M && own[v * M + e + 1] === col) e++;
    c.rect(u * q - 0.4, v * q - 0.4, (e - u + 1) * q + 0.8, q + 0.8); u = e;
  }
}

/* ===== 뒷면: 건을 쏜 쪽. 털 대신 촘촘히 박힌 실땀이 보임 ===== */
// 좌우 반전은 하지 않음 (화면은 앞면 기준, 실물은 공방이 뒤집어 쏨)
// 실땀: 땀마다 납작한 실 조각 하나 (점선처럼 끊김). 줄 사이와 땀 사이로 원단 바탕이 보임
const BACK_LEN = 0.4, BACK_W = 0.48;   // 땀 조각 길이·굵기(cm). 진한 테두리로 땀이 하나씩 끊겨 보임
// 실땀 도장: 땀 하나(그림자·테두리·실·반짝)를 색·배율·방향(32가지)마다 한 번만 그려 둠. 찍을 때는 붙이기만
// (돌려 가며 찍으면 느려서, 미리 돌려 둔 도장을 씀. 그림자는 예전처럼 줄 방향과 상관없이 아래 오른쪽)
const BACK_DIRS = 32, backCache = new Map();
function backStamp(hex, k, ux, uy) {
  const d = ((Math.round(Math.atan2(uy, ux) / Math.PI * BACK_DIRS / 2) % BACK_DIRS) + BACK_DIRS) % BACK_DIRS;
  const key = `${hex}|${k.toFixed(3)}|${d}`;
  let st = backCache.get(key);
  if (st) return st;
  if (backCache.size > 400) backCache.clear();
  const a = d / BACK_DIRS * Math.PI * 2, cx = Math.cos(a), cy = Math.sin(a);
  const h = (BACK_LEN - BACK_W) / 2 + 0.01;   // 둥근 끝을 빼고 남는 반 길이
  const R = Math.ceil((h + BACK_W / 2 + 0.1) * k) + 2, cv = document.createElement('canvas');
  cv.width = cv.height = R * 2;
  const c = cv.getContext('2d'); c.lineCap = 'round';
  const line = (dx, dy, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(R - cx * h * k + dx, R - cy * h * k + dy); c.lineTo(R + cx * h * k + dx, R + cy * h * k + dy); c.stroke(); };
  line(0.03 * k, 0.06 * k, BACK_W * k, 'rgba(40, 28, 16, .3)');              // 원단에 눌린 그림자
  line(0, 0, BACK_W * k, shade(hex, -0.42));                                  // 진한 테두리
  line(0, 0, (BACK_W - 0.07) * k, shade(hex, -0.04));                         // 실
  line(cy * 0.06 * k, -cx * 0.06 * k, Math.max(0.8, 0.08 * k), shade(hex, 0.3));   // 실 윗면 반짝
  st = { cv, R };
  backCache.set(key, st);
  return st;
}
function stampBackSegment(c, k, st, idx) {
  const hex = YARN[state.slots[st.s]].hex;
  let S = null, du = NaN, dv = NaN;
  eachStitch(st, idx, (x, y, r, ux, uy) => {
    if (ux !== du || uy !== dv) { S = backStamp(hex, k, ux, uy); du = ux; dv = uy; }
    c.drawImage(S.cv, Math.round(x * k) - S.R, Math.round(y * k) - S.R);
  });
}
function renderBack(cv, k, withDots = true) {
  const c = cv.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
  // 한 색씩 보조 장에 틀 없이 찍고 → 그 색이 차지한 칸만 남기고 → 한 장에 합침 (도장마다 틀을 거치면 느려서)
  state.slots.forEach((_, col) => {
    const list = state.strokes.filter(st => !isPull(st) && st.s === col);
    if (!list.length) return;
    const t = spare(1, cv);
    for (const st of list) {
      const n = st.p.length / 2;
      for (let i = 0; i < Math.max(1, n - 1); i++) stampBackSegment(t, k, st, i);
    }
    t.globalCompositeOperation = 'destination-in'; t.fillStyle = '#000'; ownedPath(t, k, col); t.fill(); t.globalCompositeOperation = 'source-over';
    c.drawImage(spareCv[1], 0, 0);
  });
  trimArea(c, k);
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
// 한 줄을 다 쏨: 이 줄이 새로 차지한 칸만 지우고, 그 칸 안에 이 줄의 실땀을 처음부터 다시 찍음
// (쏘는 중에는 구간마다 그때 차지한 칸에만 찍어서 줄 끝 둥근 곳이 빌 수 있음. 예전에는 뒷면 전체를 다시 그렸음)
function redrawBackStroke(c, k, st, before, own) {
  if (isPull(st) || st.s < 0) return;
  const M = boardN() * SUB, q = k / SUB, p = st.p, R = strokeW(st) / 2 + 0.3;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]); }
  const u0 = Math.max(0, Math.floor((x0 - R) * SUB)), u1 = Math.min(M - 1, Math.floor((x1 + R) * SUB));
  const v0 = Math.max(0, Math.floor((y0 - R) * SUB)), v1 = Math.min(M - 1, Math.floor((y1 + R) * SUB));
  const mine = n => own[n] === st.s && before[n] === -1;
  c.save(); clipArea(c, k);
  c.beginPath();
  let any = false;
  for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) {
    if (!mine(v * M + u)) continue;
    let e = u; while (e + 1 <= u1 && mine(v * M + e + 1)) e++;
    c.rect(u * q - 0.4, v * q - 0.4, (e - u + 1) * q + 0.8, q + 0.8); u = e; any = true;
  }
  if (any) {
    c.clip();
    c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; c.fillRect(u0 * q - 1, v0 * q - 1, (u1 - u0 + 1) * q + 2, (v1 - v0 + 1) * q + 2);
    c.globalCompositeOperation = 'source-over';
    const n = p.length / 2;
    for (let i = 0; i < Math.max(1, n - 1); i++) stampBackSegment(c, k, st, i);
  }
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
