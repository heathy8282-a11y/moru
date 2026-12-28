'use strict';
/* ===== 사진: 줄이기, 색 덩어리 만들기 (사진은 이 브라우저 밖으로 나가지 않음) ===== */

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

const RGB = YARN.map(y => { const n = parseInt(y.hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; });
function colorGap(a, b) {           // 사람 눈에 가까운 색 거리
  const rm = (a[0] + b[0]) / 2, dr = a[0] - b[0], dg = a[1] - b[1], db = a[2] - b[2];
  return (2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db;
}
function nearest(rgb, among) {
  let best = among[0], gap = Infinity;
  for (const i of among) { const g = colorGap(rgb, RGB[i]); if (g < gap) { gap = g; best = i; } }
  return best;
}

// 칸마다 12색 중 가까운 색 → 많이 쓰인 색 몇 개만 남김 → 이웃 다수결로 잔 점 없앰
function makeGuide() {
  if (!photoImg) return null;
  const N = boardN(), S = 4, cv = document.createElement('canvas');
  cv.width = cv.height = N * S;
  const c = cv.getContext('2d', { willReadFrequently: true }), r = photoRect(S);
  c.drawImage(photoImg, r.x, r.y, r.w, r.h);
  const data = c.getImageData(0, 0, N * S, N * S).data;
  const all = YARN.map((_, i) => i), cell = new Int8Array(N * N).fill(-1), count = new Array(YARN.length).fill(0);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    if (!inArea(i, j)) continue;
    let rr = 0, gg = 0, bb = 0, n = 0;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const o = ((j * S + y) * N * S + i * S + x) * 4;
      if (data[o + 3] < 128) continue;
      rr += data[o]; gg += data[o + 1]; bb += data[o + 2]; n++;
    }
    if (n < S * S / 2) continue;
    const ci = nearest([rr / n, gg / n, bb / n], all);
    cell[j * N + i] = ci; count[ci]++;
  }
  const keep = all.filter(i => count[i] > 0).sort((a, b) => count[b] - count[a]).slice(0, state.guideColors);
  if (!keep.length) return null;
  for (let n = 0; n < cell.length; n++) if (cell[n] >= 0 && !keep.includes(cell[n])) cell[n] = nearest(RGB[cell[n]], keep);
  let g = cell;
  for (let pass = 0; pass < 2; pass++) {
    const out = g.slice();
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const n = j * N + i;
      if (g[n] < 0) continue;
      const votes = new Map();
      for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
        const ii = i + x, jj = j + y;
        if (ii < 0 || jj < 0 || ii >= N || jj >= N) continue;
        const v = g[jj * N + ii];
        if (v >= 0) votes.set(v, (votes.get(v) || 0) + (x || y ? 1 : 1.5));
      }
      let best = g[n], most = 0;
      for (const [v, m] of votes) if (m > most) { most = m; best = v; }
      out[n] = best;
    }
    g = out;
  }
  return Array.from(g, v => v < 0 ? '.' : String.fromCharCode(97 + v)).join('');
}
// 밑그림에 쓰인 색을 많이 쓰인 순서로
function guideColorList() {
  if (!state.guide) return [];
  const count = new Map();
  for (const ch of state.guide) if (ch !== '.') count.set(ch, (count.get(ch) || 0) + 1);
  return [...count.keys()].sort((a, b) => count.get(b) - count.get(a)).map(ch => ch.charCodeAt(0) - 97);
}
