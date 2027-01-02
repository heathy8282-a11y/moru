'use strict';
/* ===== 따라 그리기 도우미: 4 스케치, 5 선 쏘기, 9 오리기 =====
   1) 건 끝 띄우기: 쏘는 지점을 손가락보다 약 1.5cm 위에 둠 (손가락에 가리지 않게)
   2) 손떨림 보정: 잔떨림만 걸러 선을 부드럽게. 손으로 그은 큰 삐뚤거림은 남김
   단계가 aim()으로 켜 두면 zoom.js가 화면 좌표를 여기 거쳐서 넘김 */
const AIM_PX = 57;          // 1.5cm ≈ 57 CSS px
const AIM_EDGE = 4;
const AIM_STILL_MS = 300; // 건 끝을 띄웠을 때: 터치하면 위치만 보여 주고, 이만큼 멈추면 쏘기 시작
const AIM_STILL_PX = 5;   // 이보다 덜 움직이면 멈춘 것으로 봄         // 손가락이 화면 아래 끝에서 이만큼까지 오면 띄우기 0 (원단 아래 끝도 닿게)
// One Euro 필터 값: min = 천천히 그릴 때 거르는 세기(낮을수록 부드럽게), beta = 빠를수록 덜 거름
const STEADY = {
  weak:   { name: '약하게', min: 6,   beta: 0.05 },
  normal: { name: '보통',   min: 2,   beta: 0.012 },
  strong: { name: '강하게', min: 0.9, beta: 0.006 }   // 강하게도 선이 자로 잰 듯 펴지지는 않을 만큼
};
const aimPref = { lift: true, steady: 'normal', hinted: false };
try {
  aimPref.lift = localStorage.getItem('tuft-aim') !== 'off';
  const s = localStorage.getItem('tuft-steady'); if (STEADY[s]) aimPref.steady = s;
  aimPref.hinted = localStorage.getItem('tuft-aim-hint') === 'done';
} catch (e) { /* 무시 */ }
function saveAimPref() {
  try {
    localStorage.setItem('tuft-aim', aimPref.lift ? 'on' : 'off');
    localStorage.setItem('tuft-steady', aimPref.steady);
  } catch (e) { /* 무시 */ }
}

// 한 손가락 작업 하나(누름~뗌)의 상태
// wait: 위치 맞추는 중 (아직 단계에 down을 안 보냄) { at, anchor, e, timer }
const aim = { on: false, lift: false, off: 0, finger: null, tip: null, raw: null, f: null, t: 0, hint: 0, wait: null };
const aimLifted = () => aim.on && aim.lift;   // 도구 그림을 손가락 위로 따로 올릴 필요가 없는지

function aimWanted() {
  const s = steps[state.step - 1];
  return !!(s && s.aim && s.aim());
}
// 손가락 자리 → 띄운 끝 자리 (화면 좌표)
// 띄우는 거리는 터치를 시작할 때 한 번 정하고 한 줄 동안 그대로 둠
// (움직이는 동안 바꾸면 화면 아래쪽에서 위아래로 움직일 때 건 끝이 손가락보다 빨라짐)
function liftOffset(p) { return clamp(H - p.y - AIM_EDGE, 0, AIM_PX); }
function liftPoint(p) {
  if (!aim.lift) return { x: p.x, y: p.y };
  return { x: p.x, y: p.y - aim.off };
}
/* One Euro 필터 (화면 px, 초) */
const lowpass = (a, prev, x) => prev + a * (x - prev);
const alphaOf = (fc, dt) => { const r = 2 * Math.PI * fc * dt; return r / (r + 1); };
function filterPoint(p, now) {
  const f = aim.f, c = STEADY[aimPref.steady] || STEADY.normal;
  if (!f) { aim.f = { x: p.x, y: p.y, dx: 0, dy: 0 }; aim.t = now; return { x: p.x, y: p.y }; }
  const dt = clamp((now - aim.t) / 1000, 1 / 240, 0.1); aim.t = now;
  const ad = alphaOf(1, dt);
  f.dx = lowpass(ad, f.dx, (p.x - f.x) / dt); f.dy = lowpass(ad, f.dy, (p.y - f.y) / dt);
  const fc = c.min + c.beta * Math.hypot(f.dx, f.dy), a = alphaOf(fc, dt);
  f.x = lowpass(a, f.x, p.x); f.y = lowpass(a, f.y, p.y);
  return { x: f.x, y: f.y };
}

// zoom.js의 send()에서 부름: 단계에 넘길 화면 좌표들 (뗄 때는 끝까지 이어 주는 점이 더 붙음)
function aimFilter(kind, e, p) {
  // 움직임을 한 화면에 모아 처리하므로, 처리한 때가 아니라 손가락이 실제로 움직인 때로 보정 (보정 느낌이 그대로)
  const now = e && e.timeStamp > 0 && Math.abs(performance.now() - e.timeStamp) < 1000 ? e.timeStamp : performance.now();
  if (kind === 'down') {
    aim.on = aimWanted();
    aim.lift = aim.on && aimPref.lift && e.pointerType !== 'mouse';
    aim.f = null;
    aim.off = liftOffset(p);
    if (!aim.on) return [p];
    aim.finger = p; aim.raw = liftPoint(p); aim.tip = filterPoint(aim.raw, now);
    if (!aim.lift) return [aim.tip];
    // 건 끝을 띄웠으면: 먼저 위치만 보여 주고, 잠깐 멈추면 그 자리부터 시작
    if (!aimPref.hinted) {
      aimPref.hinted = true; aim.hint = 3.2;
      try { localStorage.setItem('tuft-aim-hint', 'done'); } catch (err) { /* 무시 */ }
    }
    aim.wait = { at: now, anchor: p, e, timer: setTimeout(aimGo, AIM_STILL_MS) };
    return [];
  }
  if (!aim.on) return [p];
  if (kind === 'move') {
    aim.finger = p; aim.raw = liftPoint(p); aim.tip = filterPoint(aim.raw, now);
    if (aim.wait) {   // 위치 맞추는 중: 움직이면 다시 기다림
      aim.wait.e = e;
      if (Math.hypot(p.x - aim.wait.anchor.x, p.y - aim.wait.anchor.y) > AIM_STILL_PX) {
        clearTimeout(aim.wait.timer);
        aim.wait.anchor = p; aim.wait.at = now; aim.wait.timer = setTimeout(aimGo, AIM_STILL_MS);
      }
      return [];
    }
    return [aim.tip];
  }
  if (aim.wait) { aimReset(); return []; }   // 위치만 보다가 뗌: 아무것도 안 쏨
  // up: 필터가 덜 따라온 만큼 손을 뗀 자리까지 짧게 이어 줌 (선이 짧아지지 않게)
  const end = liftPoint(p), from = aim.tip || end, out = [], gap = Math.hypot(end.x - from.x, end.y - from.y);
  const n = Math.min(6, Math.floor(gap / 3));
  for (let i = 1; i <= n; i++) out.push({ x: from.x + (end.x - from.x) * i / (n + 1), y: from.y + (end.y - from.y) * i / (n + 1) });
  out.push(end);
  aimReset();
  return out;
}
// 멈췄음: 지금 건 끝 자리에서 쏘기 시작
function aimGo() {
  const w = aim.wait;
  if (!w || !aim.tip) return;
  aim.wait = null;
  const t = aim.tip;
  aim.f = { x: t.x, y: t.y, dx: 0, dy: 0 }; aim.t = performance.now();
  buzz(15); tone(880, 990, 0.04, 0.08);
  const s = steps[state.step - 1];
  if (s.down) s.down(w.e, stepPoint(s, t));   // 뒷면이면 다른 입력처럼 좌우를 뒤집어서 (안 뒤집으면 반대편에서 가로줄이 그어짐)
}
const aimWaiting = () => !!aim.wait;
function aimReset() {
  if (aim.wait) { clearTimeout(aim.wait.timer); aim.wait = null; }
  aim.on = false; aim.lift = false; aim.finger = aim.tip = aim.raw = aim.f = null; }

// 손가락 자리에서 띄운 끝까지 옅은 점선 + 끝 과녁, 처음 한 번 안내 말풍선 (화면 좌표로 그림)
function drawAim(dt) {
  if (aim.lift && aim.finger && aim.tip) {
    const f = aim.finger, t = aim.tip, d = Math.hypot(f.x - t.x, f.y - t.y);
    ctx.save();
    if (d > 14) {
      const ux = (t.x - f.x) / d, uy = (t.y - f.y) / d;
      ctx.setLineDash([3, 4]); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(60, 50, 40, .45)';
      ctx.beginPath(); ctx.moveTo(f.x + ux * 4, f.y + uy * 4); ctx.lineTo(t.x - ux * 8, t.y - uy * 8); ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255, 255, 255, .9)';
    ctx.beginPath(); ctx.arc(t.x, t.y, 5, 0, TAU); ctx.stroke();
    ctx.lineWidth = 1.5; ctx.strokeStyle = '#7A2E2E';
    ctx.beginPath(); ctx.arc(t.x, t.y, 5, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#7A2E2E'; ctx.beginPath(); ctx.arc(t.x, t.y, 1.4, 0, TAU); ctx.fill();
    if (aim.wait) {   // 위치 맞추는 중: 멈추면 차오르는 동그라미, 다 차면 시작
      const k = clamp((performance.now() - aim.wait.at) / AIM_STILL_MS, 0, 1);
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255, 255, 255, .85)';
      ctx.beginPath(); ctx.arc(t.x, t.y, 12, 0, TAU); ctx.stroke();
      ctx.lineWidth = 2.5; ctx.strokeStyle = '#7A2E2E';
      ctx.beginPath(); ctx.arc(t.x, t.y, 12, -Math.PI / 2, -Math.PI / 2 + TAU * k); ctx.stroke();
    }
    ctx.restore();
  }
  if (aim.hint > 0) {
    aim.hint = Math.max(0, aim.hint - dt);
    const at = aim.tip || { x: W / 2, y: H / 2 }, lines = ['건 끝이 손가락 위에 떠 있어요', '위치를 맞추고 잠깐 멈추면 시작해요'];
    ctx.save();
    ctx.globalAlpha = Math.min(1, aim.hint * 2);
    ctx.font = '700 13px "Noto Sans KR", sans-serif';
    const w = Math.max(...lines.map(s => ctx.measureText(s).width)) + 24, h = 50;
    const x = clamp(at.x - w / 2, 8, W - w - 8), y = Math.max(8, at.y - h - 30);
    ctx.fillStyle = 'rgba(46, 41, 36, .9)';
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.fill();
    const ax = clamp(at.x, x + 14, x + w - 14);
    ctx.beginPath(); ctx.moveTo(ax - 6, y + h); ctx.lineTo(ax + 6, y + h); ctx.lineTo(ax, y + h + 7); ctx.fill();
    ctx.fillStyle = '#f6f1e6'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(lines[0], x + w / 2, y + 16); ctx.fillText(lines[1], x + w / 2, y + 35);
    ctx.restore();
  }
}

/* ----- 설정 창 ----- */
function openAimSettings() {
  const body = () => [
    el('p', { class: 'small' }, '스케치·선 쏘기·오리기에서 섬세하게 따라 그리기 쉽게 도와줘요'),
    el('h3', { class: 'set-title' }, '건 끝 띄우기'),
    el('p', { class: 'small' }, '쏘는 지점을 손가락보다 약 1.5cm 위에 보여 줘요. 터치하면 위치만 보이고, 잠깐 멈추면 시작해요'),
    el('div', { class: 'chips', role: 'group', 'aria-label': '건 끝 띄우기' },
      ...[[true, '켜기'], [false, '끄기']].map(([v, name]) => el('button', {
        type: 'button', class: 'chip', 'aria-pressed': String(aimPref.lift === v),
        on: () => { aimPref.lift = v; saveAimPref(); tone(600, 700, 0.05, 0.1); refresh(); }
      }, name))),
    el('h3', { class: 'set-title' }, '손떨림 보정'),
    el('p', { class: 'small' }, '선을 부드럽게 다듬어요. 손으로 그은 자연스러운 삐뚤거림은 남아요'),
    el('div', { class: 'chips', role: 'group', 'aria-label': '손떨림 보정' },
      ...Object.entries(STEADY).map(([k, c]) => el('button', {
        type: 'button', class: 'chip', 'aria-pressed': String(aimPref.steady === k),
        on: () => { aimPref.steady = k; saveAimPref(); tone(600, 700, 0.05, 0.1); refresh(); }
      }, c.name))),
    el('button', { type: 'button', class: 'btn main wide', on: closeSheet }, '닫기')
  ];
  const refresh = () => $('sheetBody').replaceChildren(...body());
  openSheet('그리기 설정', ...body());
}
