'use strict';
/* ===== 영역 채우기: 선으로 둘러싼 빈 곳을 찾고, 지그재그로 쏠 줄을 만듦 =====
   칸(1cm) 기준. 털이 있는 칸, 원단 밖, 거울 원 밖은 벽. 원단 가장자리도 테두리로 침 */
const FILL_SEAL = 2;      // 틈 찾기: 벽을 이만큼(칸) 두껍게 하면 약 4cm까지 틈이 막힘
const FILL_ROW = 0.5;     // 채우는 줄 사이(cm). 칸 한 줄에 2줄

// 누른 칸에서 4방향으로 번진 빈 칸 목록. wall(n)이 true면 막힘
function floodCells(start, wall) {
  const N = boardN(), seen = new Uint8Array(N * N), out = [start];
  seen[start] = 1;
  for (let h = 0; h < out.length; h++) {
    const n = out[h], i = n % N, j = (n - i) / N;
    const near = [i > 0 ? n - 1 : -1, i < N - 1 ? n + 1 : -1, j > 0 ? n - N : -1, j < N - 1 ? n + N : -1];
    for (const m of near) if (m >= 0 && !seen[m] && !wall(m)) { seen[m] = 1; out.push(m); }
  }
  return out;
}
// 원단 가장자리(또는 거울 원 끝)에 붙은 칸인지
function atEdge(n) {
  const N = boardN(), i = n % N, j = (n - i) / N;
  if (i === 0 || j === 0 || i === N - 1 || j === N - 1) return true;
  return !inArea(i - 1, j) || !inArea(i + 1, j) || !inArea(i, j - 1) || !inArea(i, j + 1);
}
// 결과: { cells } 채울 곳 / { yarn: true } 털 위를 누름 / { gaps } 테두리가 열림
function findRegion(x, y, grid = computeGrid()) {
  const N = boardN(), i = Math.floor(x), j = Math.floor(y);
  if (i < 0 || j < 0 || i >= N || j >= N || !inArea(i, j)) return { outside: true };
  const start = j * N + i;
  if (grid[start] >= 0) return { yarn: true };
  const wall = n => grid[n] >= 0 || !inArea(n % N, Math.floor(n / N));
  const cells = floodCells(start, wall);
  if (!cells.some(atEdge)) return { cells };          // 가장자리에 안 닿음: 선으로 닫힌 곳
  // 벽을 두껍게 한 판 (털 칸에서 FILL_SEAL칸 안쪽은 막힘). 원단 가장자리는 두껍게 하지 않음
  const sealed = new Uint8Array(N * N);
  for (let n = 0; n < N * N; n++) if (grid[n] >= 0) {
    const a = n % N, b = (n - a) / N;
    for (let dj = -FILL_SEAL; dj <= FILL_SEAL; dj++) for (let di = -FILL_SEAL; di <= FILL_SEAL; di++) {
      const p = a + di, q = b + dj;
      if (p >= 0 && q >= 0 && p < N && q < N && di * di + dj * dj <= FILL_SEAL * FILL_SEAL + 1) sealed[q * N + p] = 1;
    }
  }
  // 누른 곳이 막힌 칸이면 가까운 안 막힌 칸에서 시작
  let s2 = -1;
  if (!sealed[start]) s2 = start;
  else {
    const inP = new Uint8Array(N * N); for (const n of cells) inP[n] = 1;
    const near = floodCells(start, n => !inP[n]);   // 가까운 순서
    s2 = near.find(n => !sealed[n]) ?? -1;
  }
  if (s2 < 0) return { cells };
  const inside = floodCells(s2, n => wall(n) || sealed[n]);
  if (inside.some(atEdge)) return { cells };          // 두껍게 해도 가장자리에 닿음: 가장자리까지 닫힌 곳
  // 열림: 안쪽 가까이에 있는 끊긴 실 끝을 찾아, 가까운 다른 끝(또는 실)까지 이은 자리를 틈으로 봄
  return { gaps: gapCells(inside, grid, cells) };
}
// 획 끝이 다른 실에 붙어 있지 않으면 끊긴 끝
function looseEnds() {
  const out = [];
  state.strokes.forEach((st, si) => {
    const p = st.p, n = p.length / 2;
    if (n < 2 || isPull(st) || st.s < 0) return;
    for (const end of [0, n - 1]) {
      const ex = p[end * 2], ey = p[end * 2 + 1];
      let along = 0, touch = false;
      // 자기 획: 끝에서 2cm 넘게 떨어진 부분이 가까우면 닫힌 것
      const order = end === 0 ? [...Array(n).keys()] : [...Array(n).keys()].reverse();
      for (let t = 1; t < order.length && !touch; t++) {
        const a = order[t - 1], b = order[t];
        along += Math.hypot(p[b * 2] - p[a * 2], p[b * 2 + 1] - p[a * 2 + 1]);
        if (along > 2 && segDist(ex, ey, p[a * 2], p[a * 2 + 1], p[b * 2], p[b * 2 + 1]) < markR(st) + 0.6) touch = true;
      }
      for (let oi = 0; oi < state.strokes.length && !touch; oi++) {
        if (oi === si) continue;
        const o = state.strokes[oi], q = o.p;
        if (isPull(o) || o.s < 0) continue;
        for (let k = 0; k + 1 < q.length && !touch; k += 2) {
          if (segDist(ex, ey, q[k], q[k + 1], q[k + 2] ?? q[k], q[k + 3] ?? q[k + 1]) < markR(o) + markR(st) + 0.3) touch = true;
        }
      }
      if (!touch) out.push({ x: ex, y: ey, si });
    }
  });
  return out;
}
function gapCells(inside, grid, cells) {
  const N = boardN(), near = new Uint8Array(N * N);
  // 안쪽에서 FILL_SEAL + 2칸 안
  for (const n of inside) {
    const a = n % N, b = (n - a) / N, R = FILL_SEAL + 2;
    for (let dj = -R; dj <= R; dj++) for (let di = -R; di <= R; di++) {
      const p = a + di, q = b + dj;
      if (p >= 0 && q >= 0 && p < N && q < N) near[q * N + p] = 1;
    }
  }
  const ends = looseEnds(), cand = ends.filter(e => near[clamp(Math.floor(e.y), 0, N - 1) * N + clamp(Math.floor(e.x), 0, N - 1)]);
  const glow = new Set();
  const mark = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y);
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const p = i + di, q = j + dj;
      if (p >= 0 && q >= 0 && p < N && q < N && grid[q * N + p] < 0 && inArea(p, q)) glow.add(q * N + p);
    }
  };
  for (const e of cand) {
    // 가장 가까운 다른 끊긴 끝 (6cm 안). 없으면 끝 자리만
    let best = null, bd = 6;
    for (const o of ends) {
      if (o === e) continue;
      const d = Math.hypot(o.x - e.x, o.y - e.y);
      if (d < bd) { bd = d; best = o; }
    }
    if (!best) { mark(e.x, e.y); continue; }
    const steps = Math.max(1, Math.ceil(bd / 0.3));
    for (let t = 0; t <= steps; t++) mark(lerp(e.x, best.x, t / steps), lerp(e.y, best.y, t / steps));
  }
  return glow.size ? [...glow] : cells.filter(atEdge);
}
// 채울 줄: 칸 한 줄마다 2줄, 위에서 아래로 방향을 번갈아(지그재그). 줄 = [x0, y, x1, y]
// 털 칸(테두리) 쪽으로는 조금 더 들어가서 테두리와 채운 털 사이로 원단이 비치지 않게
function fillRows(cells, grid = computeGrid()) {
  const N = boardN(), inR = new Uint8Array(N * N);
  for (const n of cells) inR[n] = 1;
  const yarnAt = (i, j) => i >= 0 && j >= 0 && i < N && j < N && grid[j * N + i] >= 0;
  // 칸 줄 j에서 cond를 만족하는 이어진 구간 [x0, x1]
  const runsOf = (j, cond) => {
    const runs = [];
    for (let i = 0; i < N; i++) {
      if (!cond(i)) continue;
      let e = i; while (e + 1 < N && cond(e + 1)) e++;
      runs.push([i - (yarnAt(i - 1, j) ? 0.6 : 0) + 0.15, e + 1 + (yarnAt(e + 1, j) ? 0.6 : 0) - 0.15]);
      i = e;
    }
    return runs;
  };
  const rows = [];
  let flip = false;
  const add = (runs, y) => {
    if (!runs.length) return;
    for (const [x0, x1] of flip ? runs.slice().reverse() : runs) rows.push(flip ? [x1, y, x0, y] : [x0, y, x1, y]);
    flip = !flip;
  };
  for (let j = 0; j < N; j++) {
    const here = i => inR[j * N + i];
    add(runsOf(j, i => here(i) && yarnAt(i, j - 1)), j - 0.4);              // 위가 테두리
    for (let r = 0; r < 1 / FILL_ROW; r++) add(runsOf(j, here), j + FILL_ROW * (r + 0.5));
    add(runsOf(j, i => here(i) && yarnAt(i, j + 1)), j + 1.4);              // 아래가 테두리
  }
  return rows;
}
