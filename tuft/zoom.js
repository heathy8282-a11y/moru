'use strict';
/* ===== 작업판 확대: 4 스케치, 5 쏘기, 6 펀치니들, 8 길이 조절, 9 오리기 =====
   화면만 키우고, 작업은 늘 cm 좌표로 넘김 → 최소 칸 크기(약 1cm)나 도구 굵기 같은 규칙은 그대로.
   휴대폰: 한 손가락 = 작업, 두 손가락 = 확대·축소·이동. 확대 중 두 번 탭 = 전체 보기
   컴퓨터: 마우스 휠 = 확대·축소, 스페이스바를 누른 채 끌기 = 이동 */
const ZOOM_MAX = 4, ZOOM_STEP = 1.5;
const HOLD_MS = 100;      // 첫 손가락이 닿고 작업을 시작하기 전 기다리는 시간 (그 사이 두 번째 손가락이 오면 확대)
const TAP_HOLD_MS = 250;  // 확대 중에는 두 번 탭을 알아보려고 조금 더 기다림 (손가락을 움직이면 바로 시작)
const DBL_MS = 300, DBL_GAP = 40, MOVE_GO = 8;
const LAYER_MAX = 2400;   // 선명하게 다시 그릴 때 그림 한 장의 최대 픽셀 (휴대폰 메모리)
const ZOOM_STEPS = [4, 5, 6, 8, 9];

// z: 배율, tx·ty: 이동(화면 px). 화면 = 작업판 좌표 × z + t
// drawZ: 지금 그리는 중인 배율 (도구 그림과 선 굵기를 손가락 크기 그대로 두려고 나눔)
// sharp: 털 그림을 몇 배로 선명하게 그릴지 (확대가 멈추면 맞춰 다시 그림)
const zoom = { z: 1, tx: 0, ty: 0, drawZ: 1, sharp: 1 };
const lsc = () => dpr * zoom.sharp;          // 털·실땀 그림 한 장의 배율
const zu = () => 1 / zoom.drawZ;             // 화면에서 1px

function canZoom() {
  if (!state.product || !ZOOM_STEPS.includes(state.step)) return false;
  const s = steps[state.step - 1];
  return !s.canZoom || s.canZoom();
}
const zoomed = () => zoom.z > 1.001;
const toWorld = p => ({ x: (p.x - zoom.tx) / zoom.z, y: (p.y - zoom.ty) / zoom.z });

/* ----- 보이는 곳 ----- */
// 작업판(나무 틀 포함) 밖으로는 너무 나가지 않게
function clampView() {
  if (zoom.z <= 1.001) { zoom.z = 1; zoom.tx = 0; zoom.ty = 0; return; }
  const pad = 16, z = zoom.z;
  const fit = (t, a0, a1, size) => {
    const lo = size - a1 * z, hi = -a0 * z;
    return lo > hi ? (lo + hi) / 2 : clamp(t, lo, hi);
  };
  zoom.tx = fit(zoom.tx, geo.ox - pad, geo.ox + geo.B + pad, W);
  zoom.ty = fit(zoom.ty, geo.oy - pad, geo.oy + geo.B + pad, H);
}
let settleAt = 0;
function zoomAt(nz, sx, sy) {      // 화면의 (sx, sy)를 그 자리에 둔 채 배율만 바꿈
  nz = clamp(nz, 1, ZOOM_MAX);
  const wx = (sx - zoom.tx) / zoom.z, wy = (sy - zoom.ty) / zoom.z;
  zoom.z = nz; zoom.tx = sx - wx * nz; zoom.ty = sy - wy * nz;
  clampView(); settleAt = performance.now() + 250;
}
function fitView(sound) {
  const was = zoomed();
  zoom.z = 1; zoom.tx = 0; zoom.ty = 0; settleAt = performance.now() + 250;
  if (sound && was) { tone(700, 440, 0.12, 0.1); buzz(8); }
}
// 단계가 바뀔 때: 전체 보기로, 하던 손가락 기록도 비움
function resetZoom() {
  fitView(false); zoom.sharp = 1;
  pointers.clear(); direct.clear();
  if (pend) clearTimeout(pend.timer);
  if (held) clearTimeout(held.timer);
  pend = held = gest = null; mode = 'idle'; workId = null;
  aimReset();
}

/* ----- 손가락 입력 ----- */
// mode: idle | pend(첫 손가락, 작업 시작 전) | work(작업 중) | gest(두 손가락) | blocked(두 손가락 뒤 다 뗄 때까지) | pan(스페이스바) | map(작은 지도)
const pointers = new Map(), direct = new Set();
let mode = 'idle', workId = null, pend = null, held = null, gest = null, spaceDown = false, panLast = null;
const curStep = () => steps[state.step - 1];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// 화면 좌표는 따라 그리기 도우미(aim.js: 건 끝 띄우기, 손떨림 보정)를 거쳐 단계로 감
// 뒷면 화면(steps.js의 withBack)이면 손가락 자리도 좌우를 뒤집어서 단계로 넘김
function stepPoint(s, p) {
  const w = toWorld(p);
  return s.back && s.back() ? { x: mirX(w.x), y: w.y } : w;
}
function send(kind, e, p) {
  const s = curStep(), pts = aimFilter(kind, e, p);
  if (!pts.length) return;   // 건 끝 위치만 맞추는 중
  if (kind === 'up') { for (let i = 0; i < pts.length - 1; i++) if (s.move) s.move(e, stepPoint(s, pts[i])); }
  const last = pts[pts.length - 1];
  if (s[kind]) s[kind](e, stepPoint(s, last));
}
const holdMs = () => zoomed() && dblTapOk() ? TAP_HOLD_MS : HOLD_MS;
const dblTapOk = () => state.step !== 6;   // 펀치니들은 같은 자리를 콕콕 찍는 게 작업이라 두 번 탭은 안 씀

function startWork() {
  if (mode !== 'pend' || !pend) return;
  clearTimeout(pend.timer);
  flushHeld();
  const p = pend; pend = null;
  mode = 'work'; workId = p.id;
  send('down', p.e, p.p0);
  if (dist(p.p, p.p0) > 0.5) send('move', p.e, p.p);
}
function tap(t) { send('down', t.e, t.p); send('up', t.e, t.p); }
function flushHeld() {             // 기다리던 탭이 두 번 탭이 아니었으면 그대로 작업
  if (!held) return;
  clearTimeout(held.timer);
  const t = held; held = null; tap(t);
}
function cancelWork(e, p) {        // 두 번째 손가락이 닿음: 방금 시작한 한 줄을 없던 일로
  const s = curStep();
  if (aimWaiting()) aimReset();   // 아직 쏘기 전: 위치만 보던 것
  else if (s.cancel) { s.cancel(); aimReset(); }
  else send('up', e, p);
  workId = null;
}
function startGesture() {
  const ids = [...pointers.keys()].slice(0, 2), a = pointers.get(ids[0]), b = pointers.get(ids[1]);
  gest = { ids, d: Math.max(10, dist(a, b)), m: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, z: zoom.z, tx: zoom.tx, ty: zoom.ty };
}
function moveGesture() {
  const a = pointers.get(gest.ids[0]), b = pointers.get(gest.ids[1]);
  if (!a || !b) return;
  const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const nz = clamp(gest.z * dist(a, b) / gest.d, 1, ZOOM_MAX);
  const wx = (gest.m.x - gest.tx) / gest.z, wy = (gest.m.y - gest.ty) / gest.z;   // 처음 두 손가락 가운데에 있던 곳
  zoom.z = nz; zoom.tx = m.x - wx * nz; zoom.ty = m.y - wy * nz;
  clampView(); settleAt = performance.now() + 250;
}

const zoomInput = {
  down(e, p) {
    if (!canZoom()) { direct.add(e.pointerId); const s = curStep(); if (s.down) s.down(e, stepPoint(s, p)); return; }
    pointers.set(e.pointerId, p);
    if (mode === 'map' || mode === 'pan' || mode === 'blocked') return;
    if (pointers.size === 1) {
      if (zoomed() && inMap(p)) { mode = 'map'; mapTo(p); return; }
      if (spaceDown || e.button === 1) { mode = 'pan'; panLast = p; canvas.style.cursor = 'grabbing'; return; }
      if (e.pointerType === 'mouse') { flushHeld(); mode = 'work'; workId = e.pointerId; send('down', e, p); return; }
      mode = 'pend';
      pend = { id: e.pointerId, e, p0: p, p, timer: setTimeout(startWork, holdMs()) };
      return;
    }
    if (pointers.size === 2) {
      if (mode === 'pend') { clearTimeout(pend.timer); pend = null; }
      else if (mode === 'work') cancelWork(e, pointers.get(workId) || p);
      flushHeld();
      mode = 'gest'; startGesture();
    }
  },
  move(e, p) {
    if (direct.has(e.pointerId)) { const s = curStep(); if (s.move) s.move(e, stepPoint(s, p)); return; }
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, p);
    if (mode === 'pend' && pend && pend.id === e.pointerId) {
      pend.p = p; pend.e = e;
      if (dist(p, pend.p0) > MOVE_GO) startWork();
    } else if (mode === 'work' && e.pointerId === workId) send('move', e, p);
    else if (mode === 'gest') moveGesture();
    else if (mode === 'pan') {
      zoom.tx += p.x - panLast.x; zoom.ty += p.y - panLast.y; panLast = p;
      clampView(); settleAt = performance.now() + 250;
    } else if (mode === 'map') mapTo(p);
  },
  up(e, p) {
    if (direct.delete(e.pointerId)) { const s = curStep(); if (s.up) s.up(e, stepPoint(s, p)); return; }
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    if (mode === 'pend' && pend && pend.id === e.pointerId) {   // 짧게 톡 누름
      clearTimeout(pend.timer);
      const t = { e: pend.e, p: pend.p0, at: performance.now() };
      pend = null; mode = 'idle';
      if (zoomed() && dblTapOk()) {
        if (held && t.at - held.at < DBL_MS && dist(held.p, t.p) < DBL_GAP) {
          clearTimeout(held.timer); held = null; fitView(true); return;   // 두 번 탭: 두 탭으로 한 작업은 없던 일로
        }
        flushHeld();
        held = { ...t, timer: setTimeout(flushHeld, DBL_MS) };
        return;
      }
      tap(t); return;
    }
    if (mode === 'work' && e.pointerId === workId) {
      send('up', e, p); workId = null;
      mode = pointers.size ? 'blocked' : 'idle';
      return;
    }
    if (!pointers.size) {
      if (mode === 'pan') canvas.style.cursor = spaceDown ? 'grab' : '';
      mode = 'idle';
    } else if (mode === 'gest') mode = 'blocked';   // 남은 한 손가락으로는 작업이 되지 않게
  }
};

/* ----- 컴퓨터: 마우스 휠, 스페이스바 ----- */
canvas.addEventListener('wheel', e => {
  if (!canZoom()) return;
  e.preventDefault();
  const r = canvas.getBoundingClientRect();
  const k = e.deltaMode === 1 ? 0.05 : e.deltaMode === 2 ? 0.5 : 0.0018;
  zoomAt(zoom.z * Math.exp(-e.deltaY * k), e.clientX - r.left, e.clientY - r.top);
}, { passive: false });
const typing = t => t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.closest('#sheet'));
document.addEventListener('keydown', e => {
  if (e.code !== 'Space' || typing(e.target) || !canZoom()) return;
  e.preventDefault();
  if (!spaceDown) { spaceDown = true; if (mode !== 'pan') canvas.style.cursor = 'grab'; }
});
document.addEventListener('keyup', e => {
  if (e.code !== 'Space' || !spaceDown) return;
  e.preventDefault();
  spaceDown = false;
  if (mode !== 'pan') canvas.style.cursor = '';
});
window.addEventListener('blur', () => { spaceDown = false; canvas.style.cursor = ''; });

/* ----- + / − / 전체 보기 버튼 ----- */
$('zoomIn').addEventListener('click', () => { zoomAt(zoom.z * ZOOM_STEP, W / 2, H / 2); tone(520, 700, 0.07, 0.08); });
$('zoomOut').addEventListener('click', () => { zoomAt(zoom.z / ZOOM_STEP, W / 2, H / 2); tone(700, 520, 0.07, 0.08); });
$('zoomFit').addEventListener('click', () => fitView(true));
let uiKey = '';
function zoomUi() {
  const on = canZoom(), key = `${on}|${zoom.z.toFixed(2)}`;
  if (key === uiKey) return;
  uiKey = key;
  $('zoomCtl').hidden = !on;
  $('zoomIn').disabled = zoom.z >= ZOOM_MAX - 0.001;
  $('zoomOut').disabled = $('zoomFit').disabled = !zoomed();
  $('zoomIn').setAttribute('aria-label', `확대 (지금 ${zoom.z.toFixed(1)}배)`);
}

/* ----- 작은 지도: 전체 그림 위에 지금 보는 곳 ----- */
const thumbCv = document.createElement('canvas');
let thumbAt = 0;
const MAP_X = 10, MAP_Y = 10;
const mapSize = () => Math.round(clamp(Math.min(W, H) * 0.26, 64, 104));
const mapArea = () => ({ x: geo.ox - 14, y: geo.oy - 14, s: geo.B + 28 });   // 지도에 담을 곳 (나무 틀까지)
const inMap = p => p.x >= MAP_X - 6 && p.y >= MAP_Y - 6 && p.x <= MAP_X + mapSize() + 6 && p.y <= MAP_Y + mapSize() + 6;
function mapTo(p) {                // 지도를 누른 곳이 화면 가운데에 오게
  const a = mapArea(), M = mapSize();
  const wx = a.x + clamp((p.x - MAP_X) / M, 0, 1) * a.s, wy = a.y + clamp((p.y - MAP_Y) / M, 0, 1) * a.s;
  zoom.tx = W / 2 - wx * zoom.z; zoom.ty = H / 2 - wy * zoom.z;
  clampView(); settleAt = performance.now() + 250;
}
// 전체 보기 그림을 가끔 새로 찍어 둠 (본 화면을 지우기 전에 한 번 더 그려서 복사)
function snapThumb(s) {
  const a = mapArea(), px = Math.round(mapSize() * dpr);
  if (thumbCv.width !== px) thumbCv.width = thumbCv.height = px;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#e9e1d0'; ctx.fillRect(0, 0, W, H);
  zoom.drawZ = 1; s.draw(0);
  const t = thumbCv.getContext('2d');
  t.clearRect(0, 0, px, px);
  t.drawImage(canvas, a.x * dpr, a.y * dpr, a.s * dpr, a.s * dpr, 0, 0, px, px);
}
function drawMap() {
  const a = mapArea(), M = mapSize();
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.shadowColor = 'rgba(46, 41, 36, .3)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 2;
  ctx.fillStyle = '#f6f1e6'; ctx.beginPath(); ctx.roundRect(MAP_X - 4, MAP_Y - 4, M + 8, M + 8, 10); ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.drawImage(thumbCv, MAP_X, MAP_Y, M, M);
  // 지금 보는 곳
  const v = { x: -zoom.tx / zoom.z, y: -zoom.ty / zoom.z, w: W / zoom.z, h: H / zoom.z };
  const x0 = MAP_X + clamp((v.x - a.x) / a.s, 0, 1) * M, y0 = MAP_Y + clamp((v.y - a.y) / a.s, 0, 1) * M;
  const x1 = MAP_X + clamp((v.x + v.w - a.x) / a.s, 0, 1) * M, y1 = MAP_Y + clamp((v.y + v.h - a.y) / a.s, 0, 1) * M;
  ctx.fillStyle = 'rgba(46, 41, 36, .28)';                 // 안 보이는 곳은 살짝 어둡게
  ctx.beginPath(); ctx.rect(MAP_X, MAP_Y, M, M); ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.fill('evenodd');
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
  ctx.strokeStyle = '#7A2E2E'; ctx.lineWidth = 1.8; ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
  ctx.font = '700 11px "Noto Sans KR", sans-serif'; ctx.textAlign = 'left';
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(246, 241, 230, .9)'; ctx.fillStyle = '#3a342e';
  const t = `${zoom.z.toFixed(1)}배`;
  ctx.strokeText(t, MAP_X + 3, MAP_Y + M - 4); ctx.fillText(t, MAP_X + 3, MAP_Y + M - 4);
  ctx.restore();
}

/* ----- 그리기 반복에서 부름 ----- */
// 작업판을 확대한 배율로 그림. 확대 중이면 가끔 작은 지도용 전체 그림도 찍음
function drawZoomed(s, dt) {
  const on = canZoom();
  if (!on && (zoomed() || zoom.sharp !== 1)) { fitView(false); zoom.sharp = 1; refreshLayers(); }
  if (on && zoomed()) {
    const now = performance.now();
    if (now > thumbAt) { thumbAt = now + 400; snapThumb(s); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#e9e1d0'; ctx.fillRect(0, 0, W, H);
    ctx.setTransform(dpr * zoom.z, 0, 0, dpr * zoom.z, dpr * zoom.tx, dpr * zoom.ty);
    zoom.drawZ = zoom.z;
  } else { thumbAt = 0; zoom.drawZ = 1; }
  s.draw(dt);
  zoom.drawZ = 1;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (mode === 'work' || aim.hint > 0) drawAim(dt);
  if (on && zoomed()) drawMap();
  if (on) settleSharp();
  zoomUi();
}
// 확대가 멈추고 손을 다 떼면, 털 그림을 그 배율에 맞춰 선명하게 다시 그림
function settleSharp() {
  if (mode !== 'idle' || performance.now() < settleAt) return;
  const cap = Math.max(1, LAYER_MAX / Math.max(1, geo.B * dpr));
  const want = Math.max(1, Math.min(cap, Math.ceil(zoom.z * 2) / 2));
  if (Math.abs(want - zoom.sharp) < 0.01) return;
  zoom.sharp = want; refreshLayers();
}
function refreshLayers() {
  yarnDirty = backDirty = true;
  const s = curStep();
  if (s.sharpen) s.sharpen();   // 9단계(오리기)는 오리기 그림을 다시 만듦
}
// 화면 크기가 바뀌면 보이는 곳만 다시 맞춤
function zoomResize() { clampView(); }
