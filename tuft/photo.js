'use strict';
/* ===== 사진: 줄이기, 오리기, 비추기, 단순화 (사진은 이 브라우저 밖으로 나가지 않음) ===== */

// 폭이나 높이가 600px을 넘지 않게 줄인 JPEG
function shrinkPhoto(file) {
  return new Promise((done, fail) => {
    const url = URL.createObjectURL(file), src = new Image();
    src.onload = () => {
      const s = Math.min(1, 600 / Math.max(src.naturalWidth, src.naturalHeight));
      const cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(src.naturalWidth * s));
      cv.height = Math.max(1, Math.round(src.naturalHeight * s));
      cv.getContext('2d').drawImage(src, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url);
      const dataUrl = cv.toDataURL('image/jpeg', 0.82), img = new Image();
      img.onload = () => done({ img, dataUrl });
      img.onerror = fail;
      img.src = dataUrl;
    };
    src.onerror = () => { URL.revokeObjectURL(url); fail(new Error('bad image')); };
    src.src = url;
  });
}

// 사진이 작업판을 꽉 채우도록 처음 위치
function fitPhoto(img) {
  const N = boardN(), a = img.naturalWidth / img.naturalHeight;
  state.photo = { x: N / 2, y: N / 2, w: a >= 1 ? N * a : N };
}
function photoRect(k) {             // 작업판 위 사진 자리(px)
  const p = state.photo, h = p.w * photoImg.naturalHeight / photoImg.naturalWidth;
  return { x: (p.x - p.w / 2) * k, y: (p.y - h / 2) * k, w: p.w * k, h: h * k };
}

/* ===== 주인공 오리기: state.crop = 사진 기준 0~1 좌표 [u, v, u, v, ...] ===== */
function cropCm() {                 // 자른 테두리를 작업판 cm 좌표로
  if (!state.crop || !photoImg) return null;
  const r = photoRect(1), out = [];
  for (let n = 0; n < state.crop.length; n += 2) out.push(r.x + state.crop[n] * r.w, r.y + state.crop[n + 1] * r.h);
  return out;
}
function polyPath(c, pts, k, ox = 0, oy = 0) {
  c.beginPath();
  for (let n = 0; n < pts.length; n += 2) c[n ? 'lineTo' : 'moveTo'](ox + pts[n] * k, oy + pts[n + 1] * k);
  c.closePath();
}
function polyArea(pts) {
  let a = 0;
  for (let n = 0; n < pts.length; n += 2) {
    const m = (n + 2) % pts.length;
    a += pts[n] * pts[m + 1] - pts[m] * pts[n + 1];
  }
  return Math.abs(a / 2);
}
// 손가락으로 그린 테두리(cm)를 사진 기준 좌표로 바꿔 저장. 점은 최대 200개
function setCrop(ptsCm) {
  const r = photoRect(1), keep = Math.ceil(ptsCm.length / 2 / 200), out = [];
  for (let n = 0; n < ptsCm.length; n += 2 * keep) {
    out.push(+clamp((ptsCm[n] - r.x) / r.w, -0.5, 1.5).toFixed(4), +clamp((ptsCm[n + 1] - r.y) / r.h, -0.5, 1.5).toFixed(4));
  }
  state.crop = out.length >= 6 ? out : null;
}

/* ===== 빔프로젝터: 원본 사진을 반투명하게 (작업판과 자른 모양 안에만) ===== */
function drawPhoto(alpha, noCrop = false) {
  if (!state.hasPhoto || !photoImg || alpha <= 0.01) return;
  const { k, ox, oy, B } = geo, r = photoRect(k), crop = noCrop ? null : cropCm();
  ctx.save();
  ctx.beginPath(); ctx.rect(ox, oy, B, B); ctx.clip();
  if (crop) { polyPath(ctx, crop, k, ox, oy); ctx.clip(); }
  ctx.globalAlpha = alpha; ctx.drawImage(photoImg, ox + r.x, oy + r.y, r.w, r.h);
  ctx.restore();
}
// 단순화 그림 (켰을 때만)
function drawGuide(alpha) {
  if (!state.guideShow || !guideCv || alpha <= 0.01) return;
  const { ox, oy, B } = geo;
  ctx.save();
  ctx.beginPath();
  if (isMirror()) ctx.arc(ox + B / 2, oy + B / 2, areaR() * geo.k, 0, TAU); else ctx.rect(ox, oy, B, B);
  ctx.clip();
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.globalAlpha = alpha; ctx.drawImage(guideCv, ox, oy, B, B);
  ctx.restore();
}
function drawProjection(photoA, guideA) { drawPhoto(photoA); drawGuide(guideA); }
// "단순화 미리보기" 켜기/끄기 (3·4·5단계 같이 씀). 사진이 없으면 안 보임
function guideToggle(after) {
  if (!state.hasPhoto || !photoImg) return null;
  return el('button', {
    type: 'button', class: 'chip toggle', 'aria-pressed': String(state.guideShow),
    on: () => {
      state.guideShow = !state.guideShow;
      if (state.guideShow) ensureGuide();
      tone(state.guideShow ? 620 : 520, state.guideShow ? 820 : 380, 0.08, 0.12); buzz(6);
      saveDraft(); if (after) after();
    }
  }, state.guideShow ? '단순화 미리보기 켜짐' : '단순화 미리보기 꺼짐');
}

/* ===== 단순화: 매끄러운 색 덩어리 ===== */
const GS = 4, GOUT = 10;            // 계산은 1cm = 4px, 그림은 1cm = 10px
let guideCv = null, guideOut = null, guideKey = '', guideTimer = 0;   // guideOut: 1cm = 10px 칸 색 지도

function toLab(r, g, b) {
  const f = c => { c /= 255; return c > 0.04045 ? Math.pow((c + 0.055) / 1.055, 2.4) : c / 12.92; };
  const R = f(r), G = f(g), B = f(b);
  const X = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047, Y = R * 0.2126 + G * 0.7152 + B * 0.0722, Z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const h = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
  const fx = h(X), fy = h(Y), fz = h(Z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}
const YARN_LAB = YARN.map(y => { const n = parseInt(y.hex.slice(1), 16); return toLab(n >> 16, (n >> 8) & 255, n & 255); });
const labGap = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
function nearestYarn(lab, among) {
  let best = among[0], gap = Infinity;
  for (const i of among) { const g = labGap(lab, YARN_LAB[i]); if (g < gap) { gap = g; best = i; } }
  return best;
}

// 가장자리를 살리며 다듬기 (양방향 필터): 색이 비슷한 이웃끼리만 섞음
function bilateral(L, A, Bc, on, M, iters, sc) {
  const R = 2, ws = [];
  for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) if (x * x + y * y <= R * R + 1) ws.push(x, y, Math.exp(-(x * x + y * y) / (2 * 1.5 * 1.5)));
  const k2 = 1 / (2 * sc * sc);
  for (let it = 0; it < iters; it++) {
    const L2 = L.slice(), A2 = A.slice(), B2 = Bc.slice();
    for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) {
      const p = y * M + x;
      if (!on[p]) continue;
      let sl = 0, sa = 0, sb = 0, sw = 0;
      for (let n = 0; n < ws.length; n += 3) {
        const xx = x + ws[n], yy = y + ws[n + 1];
        if (xx < 0 || yy < 0 || xx >= M || yy >= M) continue;
        const q = yy * M + xx;
        if (!on[q]) continue;
        const dl = L[q] - L[p], da = A[q] - A[p], db = Bc[q] - Bc[p];
        const w = ws[n + 2] * Math.exp(-(dl * dl + da * da + db * db) * k2);
        sl += L[q] * w; sa += A[q] * w; sb += Bc[q] * w; sw += w;
      }
      L2[p] = sl / sw; A2[p] = sa / sw; B2[p] = sb / sw;
    }
    L.set(L2); A.set(A2); Bc.set(B2);
  }
}

// 대표 색 뽑기 (k-means, 늘 같은 시작값)
function kmeans(L, A, Bc, on, k) {
  const idx = [];
  for (let p = 0; p < on.length; p++) if (on[p]) idx.push(p);
  if (!idx.length) return null;
  const rnd = seeded(7), cs = [], pick = p => [L[p], A[p], Bc[p]];
  cs.push(pick(idx[Math.floor(rnd() * idx.length)]));
  const d = new Float32Array(idx.length).fill(Infinity);
  while (cs.length < k) {                    // k-means++: 이미 고른 색과 먼 색일수록 잘 뽑힘
    const c = cs[cs.length - 1]; let sum = 0;
    for (let n = 0; n < idx.length; n++) { const p = idx[n]; d[n] = Math.min(d[n], labGap([L[p], A[p], Bc[p]], c)); sum += d[n]; }
    if (sum <= 0) break;
    let t = rnd() * sum, n = 0;
    while (n < idx.length - 1 && (t -= d[n]) > 0) n++;
    cs.push(pick(idx[n]));
  }
  const lab = new Int8Array(on.length).fill(-1);
  for (let it = 0; it < 10; it++) {
    const acc = cs.map(() => [0, 0, 0, 0]);
    for (const p of idx) {
      let best = 0, gap = Infinity;
      for (let c = 0; c < cs.length; c++) { const g = labGap([L[p], A[p], Bc[p]], cs[c]); if (g < gap) { gap = g; best = c; } }
      lab[p] = best; const a = acc[best]; a[0] += L[p]; a[1] += A[p]; a[2] += Bc[p]; a[3]++;
    }
    cs.forEach((c, i) => { const a = acc[i]; if (a[3]) { c[0] = a[0] / a[3]; c[1] = a[1] / a[3]; c[2] = a[2] / a[3]; } });
  }
  return { lab, cs };
}

// 작은 조각 합치기: 폭 1cm가 안 되는 부분, 넓이가 minArea(cm²)보다 작은 조각은 이웃 색으로
// 거리 지도: 씨앗 칸까지 가장 가까운 거리(px, 대각선 1.414로 어림)
function distMap(seed, M) {
  const d = new Float32Array(M * M), D = Math.SQRT2;
  for (let p = 0; p < d.length; p++) d[p] = seed[p] ? 0 : 1e9;
  for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) {
    const p = y * M + x; let v = d[p];
    if (x > 0) v = Math.min(v, d[p - 1] + 1);
    if (y > 0) { v = Math.min(v, d[p - M] + 1); if (x > 0) v = Math.min(v, d[p - M - 1] + D); if (x < M - 1) v = Math.min(v, d[p - M + 1] + D); }
    d[p] = v;
  }
  for (let y = M - 1; y >= 0; y--) for (let x = M - 1; x >= 0; x--) {
    const p = y * M + x; let v = d[p];
    if (x < M - 1) v = Math.min(v, d[p + 1] + 1);
    if (y < M - 1) { v = Math.min(v, d[p + M] + 1); if (x < M - 1) v = Math.min(v, d[p + M + 1] + D); if (x > 0) v = Math.min(v, d[p + M - 1] + D); }
    d[p] = v;
  }
  return d;
}

// 작은 조각 합치기: 폭 1cm가 안 되는 부분, 넓이가 minArea(cm²)보다 작은 조각은 이웃 색으로
function mergeSmall(lab, M, scale, minArea) {
  const rr = 0.5 * scale, n = M * M;
  for (let round = 0; round < 2; round++) {
    // 1) 반지름 0.5cm로 깎았다 다시 불림 → 남지 않은 곳이 1cm보다 가는 곳 (사진 밖 빈 곳과 닿은 건 괜찮음)
    const thick = new Uint8Array(n), seed = new Uint8Array(n);
    for (const v of new Set(lab)) {
      if (v < 0) continue;
      for (let p = 0; p < n; p++) seed[p] = lab[p] >= 0 && lab[p] !== v ? 1 : 0;
      let d = distMap(seed, M);
      for (let p = 0; p < n; p++) seed[p] = lab[p] === v && d[p] > rr ? 1 : 0;
      d = distMap(seed, M);
      for (let p = 0; p < n; p++) if (lab[p] === v && d[p] <= rr) thick[p] = 1;
    }
    // 2) 같은 색끼리 이어진 조각 찾기
    const comp = new Int32Array(n).fill(-1), comps = [], stack = [];
    for (let p0 = 0; p0 < n; p0++) {
      if (lab[p0] < 0 || comp[p0] >= 0) continue;
      const id = comps.length, v = lab[p0], cells = [];
      comp[p0] = id; stack.push(p0);
      let hasThick = false;
      while (stack.length) {
        const p = stack.pop(); cells.push(p); if (thick[p]) hasThick = true;
        const x = p % M, y = (p - x) / M;
        if (x > 0 && comp[p - 1] < 0 && lab[p - 1] === v) { comp[p - 1] = id; stack.push(p - 1); }
        if (x < M - 1 && comp[p + 1] < 0 && lab[p + 1] === v) { comp[p + 1] = id; stack.push(p + 1); }
        if (y > 0 && comp[p - M] < 0 && lab[p - M] === v) { comp[p - M] = id; stack.push(p - M); }
        if (y < M - 1 && comp[p + M] < 0 && lab[p + M] === v) { comp[p + M] = id; stack.push(p + M); }
      }
      comps.push({ v, cells, small: !hasThick || cells.length < minArea * scale * scale });
    }
    // 3) 작은 조각은 맞닿은 경계가 가장 긴 이웃 색으로 (작은 것부터)
    let changed = false;
    comps.filter(c => c.small).sort((a, b) => a.cells.length - b.cells.length).forEach(c => {
      const votes = new Map();
      for (const p of c.cells) {
        const x = p % M;
        for (const q of [x > 0 ? p - 1 : -1, x < M - 1 ? p + 1 : -1, p - M, p + M]) {
          if (q < 0 || q >= n) continue;
          const w = lab[q];
          if (w >= 0 && w !== c.v) votes.set(w, (votes.get(w) || 0) + 1);
        }
      }
      let best = -1, most = 0;
      for (const [w, m] of votes) if (m > most) { most = m; best = w; }
      if (best < 0) return;                 // 둘레가 다 사진 밖이면 그대로
      for (const p of c.cells) lab[p] = best;
      changed = true;
    });
    // 4) 큰 조각에서 삐죽 나온 가는 부분은 밖에서부터 이웃 색으로
    const thin = [];
    for (let p = 0; p < n; p++) if (lab[p] >= 0 && !thick[p] && !comps[comp[p]].small) thin.push(p);
    for (let pass = 0; pass < 8 && thin.length; pass++) {
      const set = [];
      for (let t = thin.length - 1; t >= 0; t--) {
        const p = thin[t], x = p % M, votes = new Map();
        for (const q of [x > 0 ? p - 1 : -1, x < M - 1 ? p + 1 : -1, p - M, p + M]) {
          if (q < 0 || q >= n) continue;
          const w = lab[q];
          if (w >= 0 && w !== lab[p] && thick[q]) votes.set(w, (votes.get(w) || 0) + 1);
        }
        let best = -1, most = 0;
        for (const [w, m] of votes) if (m > most) { most = m; best = w; }
        if (best >= 0) { set.push([p, best]); thin.splice(t, 1); }
      }
      for (const [p, w] of set) { lab[p] = w; thick[p] = 1; changed = true; }
    }
    if (!changed) break;
  }
}

// 가우스 흐림 (가로·세로 따로)
function blur(src, M, sigma) {
  const R = Math.ceil(sigma * 2.5), w = [];
  let sum = 0;
  for (let t = -R; t <= R; t++) { const v = Math.exp(-t * t / (2 * sigma * sigma)); w.push(v); sum += v; }
  for (let t = 0; t < w.length; t++) w[t] /= sum;
  const tmp = new Float32Array(M * M), out = new Float32Array(M * M);
  for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) {
    let s = 0;
    for (let t = -R; t <= R; t++) s += src[y * M + clamp(x + t, 0, M - 1)] * w[t + R];
    tmp[y * M + x] = s;
  }
  for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) {
    let s = 0;
    for (let t = -R; t <= R; t++) s += tmp[clamp(y + t, 0, M - 1) * M + x] * w[t + R];
    out[y * M + x] = s;
  }
  return out;
}

// 사진 → 다듬기 → 대표 색 → 실 색 → 작은 조각 합치기 → 매끄러운 경계
// 돌려주는 값: 칸마다 YARN 번호 문자열 (5단계 실 색 시작값용). 그림은 guideCv에
function makeGuide() {
  guideCv = null; guideOut = null;
  if (!photoImg) return null;
  const N = boardN(), M = N * GS, n = M * M;
  const cv = document.createElement('canvas');
  cv.width = cv.height = M;
  const c = cv.getContext('2d', { willReadFrequently: true }), r = photoRect(GS), crop = cropCm();
  if (crop) { polyPath(c, crop, GS); c.clip(); }
  c.drawImage(photoImg, r.x, r.y, r.w, r.h);
  const data = c.getImageData(0, 0, M, M).data;
  const L = new Float32Array(n), A = new Float32Array(n), Bc = new Float32Array(n), on = new Uint8Array(n);
  const mid = M / 2, rMax = areaR() * GS;
  for (let p = 0; p < n; p++) {
    const x = p % M, y = (p - x) / M;
    if (data[p * 4 + 3] < 128) continue;
    if (isMirror() && Math.hypot(x + 0.5 - mid, y + 0.5 - mid) > rMax) continue;
    const lab = toLab(data[p * 4], data[p * 4 + 1], data[p * 4 + 2]);
    L[p] = lab[0]; A[p] = lab[1]; Bc[p] = lab[2]; on[p] = 1;
  }
  const simple = 1 - clamp(state.guideDetail, 0, 1);
  bilateral(L, A, Bc, on, M, 2 + Math.round(simple * 2), 9 + simple * 9);
  const km = kmeans(L, A, Bc, on, Math.min(8, state.guideColors + 3));
  if (!km) return null;
  // 대표 색 → 가장 가까운 실 색. 넓은 순서로 고른 색 수만큼 남김
  const all = YARN.map((_, i) => i), toYarn = km.cs.map(cc => nearestYarn(cc, all));
  const lab = new Int8Array(n).fill(-1), count = new Array(YARN.length).fill(0);
  for (let p = 0; p < n; p++) if (on[p]) { lab[p] = toYarn[km.lab[p]]; count[lab[p]]++; }
  const keep = all.filter(i => count[i] > 0).sort((a, b) => count[b] - count[a]).slice(0, state.guideColors);
  if (!keep.length) return null;
  for (let p = 0; p < n; p++) if (lab[p] >= 0 && !keep.includes(lab[p])) lab[p] = nearestYarn([L[p], A[p], Bc[p]], keep);
  mergeSmall(lab, M, GS, 1 + simple * 5);
  // 매끄러운 경계: 색마다 흐린 판을 크게 늘려 가장 진한 색을 고름 (빈 곳도 한 색처럼)
  const sigma = (0.4 + simple * 0.8) * GS, fields = [];
  const ids = [...new Set(lab)];
  for (const v of ids) {
    const f = new Float32Array(n);
    for (let p = 0; p < n; p++) if (lab[p] === v) f[p] = 1;
    fields.push(blur(f, M, sigma));
  }
  const O = N * GOUT, out = new Int8Array(O * O), s = GS / GOUT;
  for (let y = 0; y < O; y++) {
    const fy = clamp((y + 0.5) * s - 0.5, 0, M - 1), y0 = Math.floor(fy), y1 = Math.min(M - 1, y0 + 1), ty = fy - y0;
    for (let x = 0; x < O; x++) {
      const fx = clamp((x + 0.5) * s - 0.5, 0, M - 1), x0 = Math.floor(fx), x1 = Math.min(M - 1, x0 + 1), tx = fx - x0;
      let best = -1, most = -1;
      for (let f = 0; f < fields.length; f++) {
        const F = fields[f];
        const v = (F[y0 * M + x0] * (1 - tx) + F[y0 * M + x1] * tx) * (1 - ty) + (F[y1 * M + x0] * (1 - tx) + F[y1 * M + x1] * tx) * ty;
        if (v > most) { most = v; best = ids[f]; }
      }
      out[y * O + x] = best;
    }
  }
  mergeSmall(out, O, GOUT, 1);         // 흐림으로 생긴 부스러기 정리 (1cm 규칙)
  guideOut = out;
  guideCv = document.createElement('canvas');
  guideCv.width = guideCv.height = O;
  const g = guideCv.getContext('2d'), img = g.createImageData(O, O), px = img.data;
  const rgb = YARN.map(y => { const v = parseInt(y.hex.slice(1), 16); return [v >> 16, (v >> 8) & 255, v & 255]; });
  for (let p = 0; p < O * O; p++) {
    const v = out[p];
    if (v < 0) continue;
    px[p * 4] = rgb[v][0]; px[p * 4 + 1] = rgb[v][1]; px[p * 4 + 2] = rgb[v][2]; px[p * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  let str = '';
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const v = out[(j * GOUT + GOUT / 2) * O + i * GOUT + GOUT / 2];
    str += v < 0 ? '.' : String.fromCharCode(97 + v);
  }
  return str;
}
// 입력이 바뀌었을 때만 다시 계산
const guideInputs = () => JSON.stringify([state.product, state.photo, state.crop, state.guideDetail, state.guideColors, photoImg ? photoImg.src.length : 0]);
function ensureGuide() {
  clearTimeout(guideTimer);
  if (!state.hasPhoto || !photoImg) { guideCv = null; guideOut = null; guideKey = ''; return; }
  const key = guideInputs();
  if (key === guideKey && guideCv) return;
  guideKey = key; state.guide = makeGuide();
}
function scheduleGuide(after) {    // 손을 떼거나 막대를 멈춘 뒤 잠깐 있다가 한 번
  clearTimeout(guideTimer);
  guideTimer = setTimeout(() => { ensureGuide(); saveDraft(); if (after) after(); }, 150);
}
// 밑그림에 쓰인 색을 많이 쓰인 순서로
function guideColorList() {
  if (!state.guide) return [];
  const count = new Map();
  for (const ch of state.guide) if (ch !== '.') count.set(ch, (count.get(ch) || 0) + 1);
  return [...count.keys()].sort((a, b) => count.get(b) - count.get(a)).map(ch => ch.charCodeAt(0) - 97);
}

/* ===== 자동 밑그림 선: 단순화 색 덩어리의 경계를 이어 선으로 (4단계) ===== */
// 선 줄이기 (Douglas–Peucker)
function simplifyLine(pts, eps) {
  const n = pts.length / 2;
  if (n < 3) return pts.slice();
  const keep = new Uint8Array(n); keep[0] = keep[n - 1] = 1;
  const stack = [[0, n - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let far = -1, most = eps;
    for (let i = a + 1; i < b; i++) {
      const d = segDist(pts[i * 2], pts[i * 2 + 1], pts[a * 2], pts[a * 2 + 1], pts[b * 2], pts[b * 2 + 1]);
      if (d > most) { most = d; far = i; }
    }
    if (far > 0) { keep[far] = 1; stack.push([a, far], [far, b]); }
  }
  const out = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(pts[i * 2], pts[i * 2 + 1]);
  return out;
}
// 모서리 부드럽게 (Chaikin). closed면 고리
function smoothLine(pts, closed, times = 2) {
  let p = pts;
  for (let t = 0; t < times; t++) {
    const n = p.length / 2, out = [];
    if (n < 3) return p;
    if (!closed) out.push(p[0], p[1]);
    const last = closed ? n : n - 1;
    for (let i = 0; i < last; i++) {
      const j = (i + 1) % n, ax = p[i * 2], ay = p[i * 2 + 1], bx = p[j * 2], by = p[j * 2 + 1];
      out.push(ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25, ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75);
    }
    if (closed) out.push(out[0], out[1]); else out.push(p[p.length - 2], p[p.length - 1]);
    p = out;
  }
  return p;
}
const lineLen = p => { let L = 0; for (let i = 2; i < p.length; i += 2) L += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]); return L; };

function guideLines() {
  if (!guideOut) return [];
  const N = boardN(), O = N * GOUT, out = guideOut, c = O / 2, rArea = (areaR() - 0.3) * GOUT;
  // 선이 될 경계인지: 서로 다른 색, 또는 사진 ↔ 빈 곳(오린 둘레, 사진 끝). 작업판 끝·거울 45cm 원 둘레는 선이 아님
  const lab = (x, y) => x < 0 || y < 0 || x >= O || y >= O ? -2 : out[y * O + x];
  const offOk = (x, y) => !isMirror() || Math.hypot(x + 0.5 - c, y + 0.5 - c) < rArea;
  const want = (x1, y1, x2, y2) => {
    const a = lab(x1, y1), b = lab(x2, y2);
    if (a === b || a === -2 || b === -2) return false;
    if (a === -1) return offOk(x1, y1);
    if (b === -1) return offOk(x2, y2);
    return true;
  };
  // 칸 사이 변: H(x, y) = 꼭짓점 (x,y)-(x+1,y), V(x, y) = (x,y)-(x,y+1)
  const H = new Uint8Array((O + 1) * O), V = new Uint8Array(O * (O + 1));
  for (let y = 0; y <= O; y++) for (let x = 0; x < O; x++) if (want(x, y - 1, x, y)) H[y * O + x] = 1;
  for (let y = 0; y < O; y++) for (let x = 0; x <= O; x++) if (want(x - 1, y, x, y)) V[y * (O + 1) + x] = 1;
  const edges = (x, y) => {   // 꼭짓점에 붙은 아직 안 쓴 변: [배열, 번호, 다음 x, 다음 y]
    const e = [];
    if (x > 0 && H[y * O + x - 1] === 1) e.push([H, y * O + x - 1, x - 1, y]);
    if (x < O && H[y * O + x] === 1) e.push([H, y * O + x, x + 1, y]);
    if (y > 0 && V[(y - 1) * (O + 1) + x] === 1) e.push([V, (y - 1) * (O + 1) + x, x, y - 1]);
    if (y < O && V[y * (O + 1) + x] === 1) e.push([V, y * (O + 1) + x, x, y + 1]);
    return e;
  };
  const degree = (x, y) => {
    let d = 0;
    if (x > 0 && H[y * O + x - 1]) d++;
    if (x < O && H[y * O + x]) d++;
    if (y > 0 && V[(y - 1) * (O + 1) + x]) d++;
    if (y < O && V[y * (O + 1) + x]) d++;
    return d;
  };
  const chains = [];
  const walk = (x, y) => {   // (x, y)에서 갈림길이나 처음 자리에 닿을 때까지
    const pts = [x, y], sx = x, sy = y;
    for (;;) {
      const e = edges(x, y);
      if (!e.length) break;
      const [arr, i, nx, ny] = e[0];
      arr[i] = 2; x = nx; y = ny; pts.push(x, y);
      if ((x === sx && y === sy) || degree(x, y) !== 2) break;
    }
    return pts;
  };
  for (let y = 0; y <= O; y++) for (let x = 0; x <= O; x++) {
    const d = degree(x, y);
    if (d && d !== 2) while (edges(x, y).length) chains.push(walk(x, y));
  }
  for (let y = 0; y <= O; y++) for (let x = 0; x <= O; x++) while (edges(x, y).length) chains.push(walk(x, y));   // 남은 건 닫힌 고리
  // cm로 바꾸고 줄이고 부드럽게. 점이 너무 많으면 더 줄임
  for (let eps = 0.15; ; eps *= 1.6) {
    const lines = [];
    let total = 0;
    for (const ch of chains) {
      const cm = ch.map(v => v / GOUT);
      if (lineLen(cm) < 1) continue;
      const closed = ch[0] === ch[ch.length - 2] && ch[1] === ch[ch.length - 1];
      let p = simplifyLine(cm, eps);
      if (closed && p.length >= 6) p = p.slice(0, -2);   // 고리는 마지막 점(=처음 점)을 빼고 부드럽게
      p = smoothLine(p, closed && p.length >= 6).map(v => +v.toFixed(1));
      if (p.length < 4 || lineLen(p) < 1) continue;
      lines.push(p); total += p.length / 2;
    }
    lines.sort((a, b) => lineLen(b) - lineLen(a));
    if ((total <= 4000 && lines.length <= 300) || eps > 2) return lines.slice(0, 300);
  }
}
