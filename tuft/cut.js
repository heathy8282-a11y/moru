'use strict';
/* ===== 9. 마감(거울): 가운데 구멍 오리기 → 바깥 둘레 오리기 → 받침판 위에 거울 → 터프팅 붙이기 → 벽걸이 고리 ===== */
/* 구멍과 바깥 둘레는 판 가운데에서 잰 반지름 360개(1도마다)로 기록함: state.cut / state.outer [각도] = cm
   이렇게 하면 모양이 둘로 갈라지거나 떨어진 조각이 생길 수 없음 */
const CUT_N = 360;
const HOLE_SLOPE = 0.07;     // 구멍: 1도마다 반지름이 바뀔 수 있는 최대 폭(cm). 이보다 급하면 뾰족하거나 가는 곳이라 깎음
const OUTER_SLOPE = 0.2;     // 바깥 둘레: 반지름이 커서 조금 더 넉넉하게 (구름, 물결, 꽃잎은 되고 뾰족한 가시는 안 됨)
const holeLo = () => Math.max(holeLimits().min / 2, holeR() - product().wobble);   // 가위가 갈 수 있는 가장 안쪽
const holeHi = () => Math.min(holeLimits().max / 2, holeR() + product().wobble);   // 가장 바깥쪽 (둘레 터프팅 3cm는 남김)
const binOf = (x, y) => {                                    // cm 좌표 → 각도 칸
  const c = boardN() / 2;
  return ((Math.floor((Math.atan2(y - c, x - c) + Math.PI) / TAU * CUT_N) % CUT_N) + CUT_N) % CUT_N;
};
const binAngle = b => (b + 0.5) / CUT_N * TAU - Math.PI;
const TOP_BIN = Math.round(CUT_N / 4);                       // 맨 위(벽걸이 고리 자리) 각도 칸

// 이웃 각도보다 갑자기 커진 곳을 깎음 (한쪽 방향)
function limitSlope(r, s) {
  for (let pass = 0; pass < 3; pass++) {
    for (let b = 0; b < CUT_N * 2; b++) { const i = b % CUT_N, p = (i + CUT_N - 1) % CUT_N; r[i] = Math.min(r[i], r[p] + s); }
    for (let b = CUT_N * 2; b >= 0; b--) { const i = b % CUT_N, n = (i + 1) % CUT_N; r[i] = Math.min(r[i], r[n] + s); }
  }
  return r;
}
// 손으로 오린 선 정리: 범위 안으로 넣고, 뾰족하게 튀어나온 곳과 가늘게 파인 곳을 둘 다 깎은 뒤 잔 톱니만 살짝 고름
function smoothEdge(r, lo, hi, slope) {
  for (let b = 0; b < CUT_N; b++) r[b] = clamp(r[b], lo, hi);
  limitSlope(r, slope);
  for (let b = 0; b < CUT_N; b++) r[b] = -r[b];
  limitSlope(r, slope);
  for (let b = 0; b < CUT_N; b++) r[b] = -r[b];
  for (let pass = 0; pass < 2; pass++) {
    const o = r.slice();
    for (let b = 0; b < CUT_N; b++) r[b] = (o[(b + CUT_N - 2) % CUT_N] + o[(b + CUT_N - 1) % CUT_N] + o[b] + o[(b + 1) % CUT_N] + o[(b + 2) % CUT_N]) / 5;
  }
  return r;
}
const smoothHole = r => smoothEdge(r, holeLo(), holeHi(), HOLE_SLOPE);

// 지금 구멍 모양 (아직 안 오렸으면 고른 점선 원)
function holeEdge() {
  return state.cut ? Float32Array.from(state.cut) : new Float32Array(CUT_N).fill(holeR());
}
const insideHole = (x, y, e = holeEdge()) => Math.hypot(x - boardN() / 2, y - boardN() / 2) < e[binOf(x, y)];

// 각도마다 털이 이어진 끝까지의 거리 (꼭 채운 거울 바깥 1.5cm 근처에서부터 잼)
function yarnEdge(grid) {
  const N = boardN(), c = N / 2, out = new Float32Array(CUT_N);
  for (let b = 0; b < CUT_N; b++) {
    const a = binAngle(b), dx = Math.cos(a), dy = Math.sin(a);
    let last = outerMinR();
    for (let r = fillR() - 1; r <= areaR() + 0.3; r += 0.2) {
      const i = Math.floor(c + dx * r), j = Math.floor(c + dy * r);
      if (i < 0 || j < 0 || i >= N || j >= N || grid[j * N + i] < 0) break;
      last = r;
    }
    out[b] = last + 0.3;
  }
  return out;
}
// 바깥 둘레 모양: 오린 선(없으면 45cm 원)과 털 끝 중 안쪽, 거울 + 1cm보다는 바깥
function outerFrom(cutR, grid = computeGrid()) {
  const e = yarnEdge(grid);
  for (let b = 0; b < CUT_N; b++) e[b] = Math.min(e[b], cutR ? cutR[b] : areaR());
  return smoothEdge(e, outerMinR(), areaR(), OUTER_SLOPE);
}
const outerEdge = (grid) => state.outer ? Float32Array.from(state.outer) : outerFrom(null, grid);
const outsideOuter = (x, y, e) => Math.hypot(x - boardN() / 2, y - boardN() / 2) > e[binOf(x, y)];

function edgePath(c, e, k, ox = 0, oy = 0) {
  const m = boardN() / 2;
  c.beginPath();
  for (let b = 0; b < CUT_N; b++) {
    const a = binAngle(b), x = ox + (m + Math.cos(a) * e[b]) * k, y = oy + (m + Math.sin(a) * e[b]) * k;
    if (b) c.lineTo(x, y); else c.moveTo(x, y);
  }
  c.closePath();
}
const half = v => Math.round(v * 2) / 2;
// 구멍 지름: 가운데를 지나는 지름 180개의 평균, 가장 넓은 곳, 가장 좁은 곳 (0.5cm 단위)
function holeSize(e = holeEdge()) {
  let sum = 0, max = 0, min = Infinity;
  for (let b = 0; b < CUT_N / 2; b++) { const d = e[b] + e[b + CUT_N / 2]; sum += d; max = Math.max(max, d); min = Math.min(min, d); }
  return { avg: half(sum / (CUT_N / 2)), max: half(max), min: half(min) };
}
// 바깥 둘레 크기: 가장 넓은 폭(어느 방향이든 양쪽 끝 사이)과 그 방향, 가로·세로 길이
function outerSize(e = outerEdge()) {
  const pts = [];
  for (let b = 0; b < CUT_N; b++) { const a = binAngle(b); pts.push([Math.cos(a) * e[b], Math.sin(a) * e[b]]); }
  const span = t => {
    const ux = Math.cos(t), uy = Math.sin(t);
    let lo = Infinity, hi = -Infinity;
    for (const [x, y] of pts) { const d = x * ux + y * uy; lo = Math.min(lo, d); hi = Math.max(hi, d); }
    return { lo, hi, w: hi - lo };
  };
  let best = { w: 0 }, angle = 0;
  for (let d = 0; d < 180; d++) { const s = span(d / 180 * Math.PI); if (s.w > best.w) { best = s; angle = d / 180 * Math.PI; } }
  return { width: half(best.w), angle, lo: best.lo, hi: best.hi, w: half(span(0).w), h: half(span(Math.PI / 2).w) };
}

const cutStep = (() => {
  // hole → holeDrop → outer → outerDrop → glass(받침판에 거울 놓기) → place(터프팅 붙이기) → hook → done
  let phase = 'hole', drawn = null, covered = 0, last = null, pos = null, travel = 0, warnAt = 0;
  let wholeCv = null, fabCv = null, plugCv = null, scrapCv = null, pieceCv = null, edge = null, drop = 0;
  let glass = null, piece = null, grabbed = null, hook = false, glow = 0, shine = -1, untufted = false, snap = null;
  const center = () => ({ x: geo.ox + geo.B / 2, y: geo.oy + geo.B / 2 });
  const GLASS_S = 0.4, PIECE_S = 0.4;
  const homeOf = (r, s) => ({ x: W - r * geo.k * s - 8, y: H - r * geo.k * s - 8 });
  const maxEdge = () => edge ? Math.max(...edge) : areaR();
  const cutting = () => phase === 'hole' || phase === 'outer';
  const range = () => phase === 'hole' ? { lo: holeLo(), hi: holeHi() } : { lo: outerMinR(), hi: areaR() };

  function boardImage() {            // 털이 박힌 원단 전체 (오리기 전)
    const px = Math.ceil(geo.B * lsc()), cv = document.createElement('canvas');
    cv.width = cv.height = px;
    const c = cv.getContext('2d');
    drawFabric(c, 0, 0, px, px, geo.k * lsc());
    const pile = document.createElement('canvas'); pile.width = pile.height = px;
    renderPile(pile, geo.k * lsc()); c.drawImage(pile, 0, 0);
    return cv;
  }
  const blank = () => { const cv = document.createElement('canvas'); cv.width = cv.height = Math.ceil(geo.B * lsc()); return cv; };
  // 구멍을 뺀 원단, 떨어질 가운데 조각
  function buildHole() {
    const kk = geo.k * lsc(), e = holeEdge();
    wholeCv = boardImage();
    plugCv = blank();
    const pc = plugCv.getContext('2d'); edgePath(pc, e, kk); pc.clip(); pc.drawImage(wholeCv, 0, 0);
    fabCv = blank();
    const fc = fabCv.getContext('2d'); fc.drawImage(wholeCv, 0, 0);
    fc.globalCompositeOperation = 'destination-out'; edgePath(fc, e, kk); fc.fill();
  }
  // 붙일 터프팅 조각, 바깥으로 떨어질 원단
  function buildOuter() {
    if (!fabCv) buildHole();
    const kk = geo.k * lsc();
    edge = outerEdge();
    pieceCv = renderProduct(Math.ceil(geo.B * lsc()), { glass: false, board: false });
    scrapCv = blank();
    const sc = scrapCv.getContext('2d'); sc.drawImage(fabCv, 0, 0);
    sc.globalCompositeOperation = 'destination-out'; edgePath(sc, edge, kk); sc.fill();
  }

  const holeText = () => { const s = holeSize(); return `구멍 지름 약 ${s.avg}cm (넓은 곳 ${s.max} · 좁은 곳 ${s.min}cm)`; };
  const outerText = () => { const s = outerSize(edge || outerEdge()); return `가장 넓은 폭 ${s.width}cm (가로 ${s.w} · 세로 ${s.h}cm)`; };
  function liveWidth() {             // 바깥을 오리는 중: 지금까지 오린 곳 + 아직 안 오린 곳은 털 끝으로 셈
    const e = yarnEdge(computeGrid());
    for (let b = 0; b < CUT_N; b++) if (!Number.isNaN(drawn[b])) e[b] = Math.min(e[b], drawn[b]);
    for (let b = 0; b < CUT_N; b++) e[b] = clamp(e[b], outerMinR(), areaR());
    return outerSize(e).width;
  }
  const pctText = () => phase === 'hole'
    ? `오린 둘레 ${Math.round(covered / CUT_N * 100)}% · 점선에서 ${product().wobble}cm 안에서는 손 가는 대로 오려져요`
    : `오린 둘레 ${Math.round(covered / CUT_N * 100)}% · 가장 넓은 폭 약 ${half(liveWidth())}cm (최대 ${product().maxWidth}cm)`;
  function show(msg) {
    if (phase === 'hole') {
      setMsg(msg || '① 가위를 점선에 대고 가운데를 한 바퀴 빙 돌며 오려 내요. 손으로 오린 느낌이 그대로 남아요');
      setExtra(el('p', { class: 'small', id: 'cutPct' }, pctText()));
      setActions([
        { label: '다시 오리기', kind: 'light', disabled: !covered, on: () => startPhase('hole') },
        { label: '점선대로 깔끔하게', on: () => { drawn = new Float32Array(CUT_N).fill(holeR()); covered = CUT_N; finishHole(); } }
      ]);
    } else if (phase === 'outer' || phase === 'holeDrop') {
      setMsg(msg || '② 이번엔 바깥 둘레예요. 구름, 물결, 꽃잎처럼 원하는 모양으로 한 바퀴 오려요');
      setExtra(el('p', { class: 'small', id: 'cutPct' }, pctText()),
        el('p', { class: 'small' }, `안쪽 점선(거울 + ${product().edgeGap}cm)보다 바깥, 바깥 원(지름 ${product().maxWidth}cm) 안에서만 오려져요`));
      setActions([
        { label: '구멍 다시', kind: 'light', on: () => { state.cut = null; state.outer = null; saveDraft(); startPhase('hole'); } },
        { label: '다시 오리기', kind: 'light', disabled: !covered, on: () => startPhase('outer') },
        { label: '동그랗게', on: () => { drawn = new Float32Array(CUT_N).fill(product().roundOuter / 2); covered = CUT_N; finishOuter(); } }
      ]);
    } else {
      const done = phase === 'done';
      setMsg(msg || {
        outerDrop: '싹둑! 바깥 원단을 떼어 냈어요',
        glass: '오린 모양대로 자른 받침판이에요. 30cm 거울을 끌어다 가운데에 놓아요',
        place: '이제 오린 터프팅을 끌어다 거울 위에 딱 맞춰 붙여요',
        hook: '위쪽 점선을 눌러 벽걸이 고리를 달아요',
        done: '거울 완성! 벽에 걸어 볼까요?'
      }[phase]);
      setExtra(el('p', { class: 'small' }, outerText()), el('p', { class: 'small' }, holeText()));
      const redo = { label: '바깥 다시 오리기', kind: 'light', on: () => { state.outer = null; saveDraft(); startPhase('outer'); } };
      setActions(done ? [redo, { label: '완성 보기', on: () => go(10) }] : [redo]);
    }
  }
  function startPhase(p) {
    phase = p; drawn = new Float32Array(CUT_N).fill(NaN); covered = 0; last = null; pos = null; grabbed = null;
    hook = false; shine = -1; glow = 0;
    if (p === 'hole') { state.cut = null; state.outer = null; fabCv = plugCv = null; edge = null; wholeCv = boardImage(); }
    if (p === 'outer') { state.outer = null; edge = null; if (!fabCv) buildHole(); drop = 1; }
    saveDraft(); tone(500, 300, 0.1, 0.12); show();
  }
  function setBin(b, r) { if (Number.isNaN(drawn[b])) covered++; drawn[b] = r; }
  function warn(text) {
    const now = performance.now();
    if (now < warnAt) return;
    warnAt = now + 700; buzz([10, 40, 10]); tone(260, 220, 0.12, 0.12, 'triangle'); show(text);
  }
  function cutAt(p) {
    const m = boardN() / 2, cm = toCm(p), r0 = Math.hypot(cm.x - m, cm.y - m), { lo, hi } = range();
    const r = clamp(r0, lo, hi), b = binOf(cm.x, cm.y);
    if (phase === 'hole') {
      if (r0 < lo - 0.4) warn(lo <= holeLimits().min / 2 + 0.01 ? `구멍은 지름 ${holeLimits().min}cm보다 작게 못 오려요` : `점선에서 ${product().wobble}cm보다 안쪽으로는 못 들어가요`);
      else if (r0 > hi + 0.4) warn(hi >= holeLimits().max / 2 - 0.01 ? `거울 둘레 터프팅 ${product().rim}cm는 남겨야 해서 더 바깥으로는 못 오려요` : `점선에서 ${product().wobble}cm보다 바깥으로는 못 나가요`);
    } else {
      if (r0 < lo - 0.4) warn(`거울 모서리가 보이지 않게 거울보다 ${product().edgeGap}cm 바깥에서 오려요`);
      else if (r0 > hi + 0.4) warn(`가장 넓은 폭은 ${product().maxWidth}cm까지예요`);
    }
    if (last) {
      let d = b - last.b;
      if (d > CUT_N / 2) d -= CUT_N;
      if (d < -CUT_N / 2) d += CUT_N;
      if (Math.abs(d) <= 40) {
        for (let t = 1; t <= Math.abs(d); t++) setBin((last.b + Math.sign(d) * t + CUT_N) % CUT_N, lerp(last.r, r, t / Math.abs(d)));
      }
      travel += Math.hypot(p.x - last.p.x, p.y - last.p.y);
    }
    setBin(b, r);
    last = { b, r, p };
    const pct = $('cutPct');
    if (pct && (phase === 'hole' || covered % 6 === 0)) pct.textContent = pctText();
    if (travel > geo.k * 1.2) { travel = 0; snipSound(); buzz(6); }
    if (covered >= CUT_N) (phase === 'hole' ? finishHole : finishOuter)();
  }
  function finishHole(quiet = false) {
    if (drawn && covered >= CUT_N) state.cut = Array.from(smoothHole(Float32Array.from(drawn)), r => Math.round(r * 10) / 10);
    state.outer = null; pos = null; last = null;
    buildHole();
    phase = 'holeDrop'; drop = 0; drawn = new Float32Array(CUT_N).fill(NaN); covered = 0;
    if (quiet) return;
    chime([523, 659, 784]); buzz(20); saveDraft();
    show('싹둑! 가운데가 쏙 빠졌어요. ② 이번엔 바깥 둘레를 원하는 모양으로 오려요');
  }
  function finishOuter(quiet = false) {
    if (drawn && covered >= CUT_N) {
      const want = Float32Array.from(drawn), y = yarnEdge(computeGrid());
      untufted = want.some((r, b) => r > y[b] + 0.5);
      state.outer = Array.from(outerFrom(want), r => Math.round(r * 10) / 10);
    }
    pos = null; last = null;
    buildOuter();
    phase = 'outerDrop'; drop = 0; hook = false; shine = -1;
    glass = { ...homeOf(glassR(), GLASS_S), s: GLASS_S, home: true };
    piece = { ...center(), s: 1, home: false };
    if (quiet) return;
    chime([523, 659, 784]); buzz(20); saveDraft();
    show(untufted ? '싹둑! 털을 안 쏜 곳까지 오린 부분은 털 끝에 맞춰 정리했어요' : '싹둑! 바깥 원단을 떼어 냈어요');
  }
  function toGlass() {   // 받침판만 남기고 거울 놓기
    phase = 'glass'; piece = null;
    glass = { ...homeOf(glassR(), GLASS_S), s: GLASS_S, home: true };
    show();
  }
  function snapGlass() {
    const c = center();
    glass = { x: c.x, y: c.y, s: 1, home: false }; glow = 1;
    clickSound(); tone(1200, 1500, 0.05, 0.2, 'square', 0.06); buzz(30);
    phase = 'place'; piece = { ...homeOf(maxEdge(), PIECE_S), s: PIECE_S, home: true };
    show('딸깍! 받침판에 거울을 놓았어요. 이제 오린 터프팅을 끌어다 거울 위에 맞춰 붙여요');
  }
  function snapPiece() {
    const c = center();
    piece = { x: c.x, y: c.y, s: 1, home: false }; glow = 1; shine = 0;
    tone(320, 160, 0.12, 0.25, 'triangle'); tone(1400, 1800, 0.08, 0.12, 'sine', 0.12); buzz(30);
    phase = 'hook'; show('착! 터프팅을 붙였더니 구멍으로 거울이 반짝 드러났어요. 위쪽 점선을 눌러 벽걸이 고리를 달아요');
  }
  const hookPos = () => ({ x: center().x, y: center().y - ((edge ? edge[TOP_BIN] : areaR()) - 1.4) * geo.k });
  function rebuild(keep) {   // 처음 들어올 때나 화면 크기가 바뀔 때: 하던 단계 그림을 다시 만듦
    if (keep === 'hole') { wholeCv = boardImage(); return; }
    buildHole();
    if (keep === 'outer') { drop = 1; return; }
    buildOuter(); drop = 1;
    const c = center();
    glass = keep === 'glass' ? { ...homeOf(glassR(), GLASS_S), s: GLASS_S, home: true } : { x: c.x, y: c.y, s: 1, home: false };
    piece = keep === 'glass' ? null : keep === 'place' ? { ...homeOf(maxEdge(), PIECE_S), s: PIECE_S, home: true } : { x: c.x, y: c.y, s: 1, home: false };
  }
  return {
    enter() {
      grabbed = null; pos = null; last = null; untufted = false;
      drawn = new Float32Array(CUT_N).fill(NaN); covered = 0;
      phase = state.outer ? 'glass' : state.cut ? 'outer' : 'hole';
      hook = false; shine = -1; glow = 0;
      rebuild(phase); show();
    },
    resize() {
      const keep = { holeDrop: 'outer', outerDrop: 'glass' }[phase] || phase, h = hook;
      grabbed = null; phase = keep; rebuild(keep); hook = h;
    },
    leave() { saveDraft(); },
    canZoom: () => cutting(),
    aim: () => cutting(),       // 건 끝 띄우기·손떨림 보정 (aim.js)   // 가위로 오리는 동안만 확대 (받침판·거울 붙이기는 전체 화면)
    sharpen() {                 // 확대 배율에 맞춰 오리기 그림을 선명하게 다시 만듦
      if (!cutting()) return;
      rebuild(phase);
    },
    cancel() {                  // 두 번째 손가락이 닿음: 이번에 오린 선은 없던 일로
      if (!pos) return;
      pos = null; last = null;
      if (snap && snap.phase === phase) { drawn = snap.drawn; covered = snap.covered; }
      snap = null;
      const pct = $('cutPct'); if (pct) pct.textContent = pctText();
    },
    down(e, p) {
      if (cutting()) {
        const cm = toCm(p), m = boardN() / 2, r0 = Math.hypot(cm.x - m, cm.y - m);
        if (phase === 'hole' && Math.abs(r0 - holeR()) > product().wobble + 2) { warn('가위를 점선 가까이에 대고 오려요'); return; }
        if (phase === 'outer' && r0 < outerMinR() - 2) { warn('바깥 둘레는 안쪽 점선보다 바깥에서 오려요'); return; }
        snap = { drawn: drawn.slice(), covered, phase };   // 두 손가락으로 바뀌면 되돌릴 것
        pos = p; last = null; travel = 0; cutAt(p); return;
      }
      if (phase === 'glass' && glass && Math.hypot(p.x - glass.x, p.y - glass.y) < glassR() * geo.k * glass.s + 10) {
        grabbed = { what: glass, dx: glass.x - p.x, dy: glass.y - p.y }; glass.home = false; tone(700, 760, 0.05, 0.1); buzz(8); return;
      }
      if (phase === 'place' && piece && Math.hypot(p.x - piece.x, p.y - piece.y) < maxEdge() * geo.k * piece.s + 10) {
        grabbed = { what: piece, dx: piece.x - p.x, dy: piece.y - p.y }; piece.home = false; tone(700, 760, 0.05, 0.1); buzz(8); return;
      }
      if (phase === 'hook') {
        const hp = hookPos();
        if (Math.hypot(p.x - hp.x, p.y - hp.y) < 36) {
          hook = true; phase = 'done'; clickSound(); chime([659, 784, 1047]); buzz(20); show();
        } else show('위쪽 점선 동그라미를 눌러요');
      }
    },
    move(e, p) {
      if (cutting() && pos) { pos = p; cutAt(p); return; }
      if (grabbed) { grabbed.what.x = p.x + grabbed.dx; grabbed.what.y = p.y + grabbed.dy; }
    },
    up() {
      if (cutting()) { pos = null; last = null; if (covered < CUT_N) show(); return; }
      if (!grabbed) return;
      const it = grabbed.what, c = center();
      grabbed = null;
      if (Math.hypot(it.x - c.x, it.y - c.y) < 2.5 * geo.k) { if (phase === 'glass') snapGlass(); else snapPiece(); }
      else show(phase === 'glass' ? '받침판 가운데로 조금 더 끌어 와요' : '거울 테두리에 맞춰 조금 더 가운데로 끌어 와요');
    },
    draw(dt) {
      const { ox, oy, B, k } = geo, c = center();
      const u = zu();   // 확대해도 안내 선 굵기는 그대로
      const guide = (r, dash, color, w = 1.5) => {
        ctx.setLineDash(dash.map(d => d * u)); ctx.strokeStyle = color; ctx.lineWidth = w * u;
        ctx.beginPath(); ctx.arc(c.x, c.y, r * k, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      };
      const drawnLine = () => {
        ctx.strokeStyle = '#c8402f'; ctx.lineWidth = 3 * u; ctx.lineCap = 'round';
        ctx.beginPath();
        let open = false;
        for (let b = 0; b <= CUT_N; b++) {
          const i = b % CUT_N, r = drawn[i];
          if (Number.isNaN(r)) { open = false; continue; }
          const a = binAngle(i), x = c.x + Math.cos(a) * r * k, y = c.y + Math.sin(a) * r * k;
          if (open) ctx.lineTo(x, y); else ctx.moveTo(x, y);
          open = true;
        }
        ctx.stroke();
      };
      if (phase === 'hole') {
        if (!wholeCv) wholeCv = boardImage();
        ctx.fillStyle = 'rgba(40, 28, 16, .18)'; ctx.fillRect(ox + 5, oy + 8, B, B);
        ctx.drawImage(wholeCv, ox, oy, B, B);
        ctx.fillStyle = 'rgba(255, 255, 255, .22)';                              // 가위가 갈 수 있는 띠
        ctx.beginPath(); ctx.arc(c.x, c.y, holeHi() * k, 0, TAU); ctx.arc(c.x, c.y, holeLo() * k, 0, TAU, true); ctx.fill();
        drawHoleMark();
        drawnLine();
        if (pos) drawShears(pos);
        return;
      }
      if (phase === 'holeDrop' || phase === 'outer') {
        ctx.fillStyle = 'rgba(40, 28, 16, .18)'; ctx.fillRect(ox + 5, oy + 8, B, B);
        if (fabCv) ctx.drawImage(fabCv, ox, oy, B, B);
        if (phase === 'holeDrop') {
          drop = Math.min(1, drop + dt * 0.9);
          ctx.globalAlpha = Math.max(0, 1 - drop * 1.2);
          if (plugCv) ctx.drawImage(plugCv, ox + drop * 14, oy + drop * drop * H * 0.7, B, B);
          ctx.globalAlpha = 1;
          if (drop >= 1) { phase = 'outer'; show(); }
          return;
        }
        ctx.fillStyle = 'rgba(255, 255, 255, .18)';                              // 가위가 갈 수 있는 띠
        ctx.beginPath(); ctx.arc(c.x, c.y, areaR() * k, 0, TAU); ctx.arc(c.x, c.y, outerMinR() * k, 0, TAU, true); ctx.fill();
        guide(glassR(), [], 'rgba(60, 50, 40, .45)', 1.2);                       // 30cm 거울
        guide(outerMinR(), [6, 5], 'rgba(255, 255, 255, .85)', 3);              // 거울 + 1cm (이보다 안쪽은 못 오림)
        guide(outerMinR(), [6, 5], 'rgba(60, 50, 40, .85)', 1.8);
        guide(areaR(), [3, 5], 'rgba(60, 50, 40, .5)', 1.5);                    // 지름 45cm
        drawnLine();
        if (pos) drawShears(pos);
        return;
      }
      ctx.fillStyle = '#efe7d8'; ctx.fillRect(0, 0, W, H);
      if (phase === 'outerDrop') {   // 붙일 조각은 그대로, 바깥 원단은 떨어짐
        drop = Math.min(1, drop + dt * 0.9);
        if (pieceCv) ctx.drawImage(pieceCv, ox, oy, B, B);
        ctx.globalAlpha = Math.max(0, 1 - drop * 1.3);
        if (scrapCv) { const g = 1 + drop * 0.1; ctx.drawImage(scrapCv, c.x - B * g / 2, c.y - B * g / 2 + drop * drop * H * 0.3, B * g, B * g); }
        ctx.globalAlpha = 1;
        if (drop >= 1) toGlass();
        return;
      }
      // 오린 모양대로 자른 받침판
      if (edge) {
        ctx.save(); ctx.translate(3, 6);
        ctx.fillStyle = 'rgba(40, 28, 16, .22)'; edgePath(ctx, edge, k, ox, oy); ctx.fill();
        ctx.restore();
        ctx.fillStyle = '#d8bf96'; edgePath(ctx, edge, k, ox, oy); ctx.fill();
        ctx.strokeStyle = '#b89668'; ctx.lineWidth = 2; ctx.stroke();
      }
      if (phase === 'glass') guide(glassR(), [6, 6], 'rgba(60, 50, 40, .55)', 2);   // 거울 놓을 자리
      // 30cm 거울
      if (glass) {
        if (glass.home && !(grabbed && grabbed.what === glass)) glass.s = GLASS_S;
        else glass.s = lerp(glass.s, 1, Math.min(1, dt * 8));
        drawGlass(ctx, glass.x, glass.y, glassR() * k * glass.s);
      }
      if (phase === 'place') {   // 붙일 자리
        ctx.setLineDash([6, 6]); ctx.strokeStyle = 'rgba(60, 50, 40, .5)'; ctx.lineWidth = 2;
        edgePath(ctx, edge, k, ox, oy); ctx.stroke(); ctx.setLineDash([]);
      }
      // 터프팅 조각
      if (piece && pieceCv) {
        if (!piece.home || (grabbed && grabbed.what === piece)) piece.s = lerp(piece.s, 1, Math.min(1, dt * 8));
        const size = B * piece.s, lifted = phase === 'place';
        ctx.save();
        ctx.shadowColor = 'rgba(40, 28, 16, .35)'; ctx.shadowBlur = lifted ? 18 : 6; ctx.shadowOffsetY = lifted ? 10 : 3;
        ctx.drawImage(pieceCv, piece.x - size / 2, piece.y - size / 2, size, size);
        ctx.restore();
      }
      // 붙인 뒤: 구멍으로 드러난 거울에 빛이 쓱 지나감
      if (shine >= 0) {
        shine = Math.min(1, shine + dt * 0.9);
        ctx.save();
        edgePath(ctx, holeEdge(), k, ox, oy); ctx.clip();
        const x = ox + lerp(-0.3, 1.3, shine) * B, g = ctx.createLinearGradient(x - B * 0.15, oy, x + B * 0.15, oy + B * 0.3);
        g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,.65)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g; ctx.fillRect(ox, oy, B, B);
        ctx.restore();
        if (shine >= 1) shine = -1;
      }
      if (glow > 0) {
        glow = Math.max(0, glow - dt * 1.5);
        ctx.strokeStyle = `rgba(255, 255, 255, ${glow})`; ctx.lineWidth = 6;
        if (phase === 'place') { ctx.beginPath(); ctx.arc(c.x, c.y, glassR() * k + (1 - glow) * 16, 0, TAU); ctx.stroke(); }
        else if (edge) { edgePath(ctx, edge.map(r => r + (1 - glow) * 1.5), k, ox, oy); ctx.stroke(); }
      }
      // 벽걸이 고리
      const hp = hookPos();
      if (phase === 'hook') {
        ctx.setLineDash([4, 5]); ctx.strokeStyle = '#7A2E2E'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(hp.x, hp.y, 14 + Math.sin(time * 5) * 2, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      }
      if (hook) {
        ctx.strokeStyle = '#8a7a66'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(hp.x, hp.y - 6, 8, Math.PI, 0); ctx.stroke();
        ctx.fillStyle = '#6f6253'; ctx.beginPath(); ctx.roundRect(hp.x - 10, hp.y - 6, 20, 8, 2); ctx.fill();
      }
    }
  };
  function drawShears(p) {
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(zu(), zu()); ctx.rotate(-0.8);
    const open = Math.abs(Math.sin(time * 16)) * 0.3 + 0.05;
    for (const s of [-1, 1]) {
      ctx.save(); ctx.rotate(s * open);
      ctx.fillStyle = '#c9d0d4'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(4 * s, -30); ctx.lineTo(1 * s, -34); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#7A2E2E'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(8 * s, 14, 8, 0, TAU); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }
})();
