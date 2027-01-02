'use strict';
/* ===== 단계 1~10 ===== */
const canvas = $('c'), ctx = canvas.getContext('2d');
let W = 0, H = 0, dpr = 1, time = 0;
let geo = { k: 10, ox: 0, oy: 0, B: 300 };
let yarnCv = document.createElement('canvas'), yarnDirty = true, backCv = document.createElement('canvas'), backDirty = true;

function layout() {
  const box = $('work').getBoundingClientRect();
  dpr = Math.min(2, window.devicePixelRatio || 1);
  W = box.width; H = box.height;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  const N = boardN(), B = Math.max(100, Math.min(W, H) - 24);
  geo = { k: B / N, B, ox: (W - B) / 2, oy: (H - B) / 2 };
  yarnDirty = backDirty = true;
}
const toCm = p => ({ x: (p.x - geo.ox) / geo.k, y: (p.y - geo.oy) / geo.k });
/* 뒷면 화면: 실은 뒷면에서 쏘고 털은 앞면으로 나오므로, 뒷면에서 보면 좌우가 반대.
   쏜 기록·사진 자리는 늘 앞면 기준으로 저장하고, 뒷면 단계(3 사진, 4 스케치, 5 쏘기, 6 펀치니들, 7 본드)는
   작업판 가운데 세로선을 기준으로 거울처럼 뒤집어 그림. 손가락 자리도 같이 뒤집어서 단계로 넘김 (zoom.js) */
let backOn = false;                                  // 지금 뒤집어 그리는 중
const mirX = x => geo.ox * 2 + geo.B - x;            // 작업판 가운데를 기준으로 좌우 뒤집은 자리
function mirrorCtx() { ctx.translate(geo.ox * 2 + geo.B, 0); ctx.scale(-1, 1); }
function withBack(fn) {
  ctx.save(); mirrorCtx(); const was = backOn; backOn = true;
  try { fn(); } finally { backOn = was; ctx.restore(); }
}
// 뒤집어 그리는 중에도 도구(건, 연필, 붓…)는 똑바로: x 자리를 기준으로 한 번 더 뒤집음
function upright(x, fn) {
  if (!backOn) { fn(); return; }
  ctx.save(); ctx.translate(x * 2, 0); ctx.scale(-1, 1); fn(); ctx.restore();
}
// 털·실땀 그림은 확대했을 때 선명하도록 lsc() 배율로 그림 (zoom.js)
function yarnLayer() {
  const px = Math.ceil(geo.B * lsc());
  if (yarnCv.width !== px) { yarnCv.width = yarnCv.height = px; yarnDirty = backDirty = true; }
  if (yarnDirty) { renderYarn(yarnCv, geo.k * lsc()); drawDots(yarnCv.getContext('2d'), geo.k * lsc()); yarnDirty = false; }
  return yarnCv;
}
function backLayer() {   // 뒷면(실땀) 화면용
  const px = Math.ceil(geo.B * lsc());
  if (backCv.width !== px) { backCv.width = backCv.height = px; backDirty = true; }
  if (backDirty) { renderBack(backCv, geo.k * lsc()); backDirty = false; }
  return backCv;
}
// 원단 뒤집기: 카드 넘기듯 세로축으로 돌아감. t 0→1, 앞 절반은 drawA, 뒤 절반은 drawB
// 면을 한 번 그린 뒤 그 자리를 잘라 와서 세로 띠로 나눠 원근(가까운 쪽 크게)과 그림자를 줌
// puffB: 뒤 면이 털 쪽이면 다 넘어갈 때 털이 살짝 부풀었다 가라앉음
const flipCv = document.createElement('canvas');
function flipDraw(t, drawA, drawB, puffB = false) {
  const { ox, oy, B } = geo, m = 14, a = t < 0.5 ? Math.PI * t : Math.PI * (t - 1);   // 면이 기운 각도 (-90°~90°)
  const T = ctx.getTransform();
  const sx = T.a * (ox - m) + T.e, sy = T.d * (oy - m) + T.f, ss = Math.ceil(T.a * (B + m * 2));
  // 1) 면 그리기 → 잘라 오기
  ctx.save(); (t < 0.5 ? drawA : drawB)(); ctx.restore();
  if (flipCv.width !== ss) flipCv.width = flipCv.height = ss;
  const f = flipCv.getContext('2d');
  f.clearRect(0, 0, ss, ss); f.drawImage(canvas, sx, sy, ss, ss, 0, 0, ss, ss);
  // 2) 바탕을 다시 칠하고 띠로 나눠 그림
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const lift = Math.sin(Math.PI * t) * 16 * T.d, cx = sx + ss / 2, cy = sy + ss / 2 - lift;
  const cos = Math.max(0.015, Math.cos(a)), sin = Math.sin(a), P = 0.22;      // P: 원근 세기
  const puff = puffB && t > 0.85 ? 1 + (1 - t) / 0.15 * 0.03 : 1;
  const half = ss / 2 * puff;
  // 바닥 그림자 (들릴수록 옅고 넓게)
  ctx.fillStyle = `rgba(60, 45, 30, ${0.18 - Math.sin(Math.PI * t) * 0.08})`;
  ctx.beginPath(); ctx.ellipse(sx + ss / 2, sy + ss + 6 * T.d, half * Math.max(cos, 0.25), 8 * T.d, 0, 0, TAU); ctx.fill();
  const N = 40, xAt = u => cx + u * half * cos / (1 + u * sin * P), hAt = u => half / (1 + u * sin * P);
  // 사다리꼴 테두리로 잘라서 띠 끝이 계단처럼 안 보이게
  ctx.save(); ctx.beginPath();
  for (let i = 0; i <= N; i++) { const u = -1 + 2 * i / N; ctx.lineTo(xAt(u), cy - hAt(u)); }
  for (let i = N; i >= 0; i--) { const u = -1 + 2 * i / N; ctx.lineTo(xAt(u), cy + hAt(u)); }
  ctx.closePath(); ctx.clip();
  for (let i = 0; i < N; i++) {
    const u0 = -1 + 2 * i / N, u1 = -1 + 2 * (i + 1) / N;
    const x0 = xAt(u0), x1 = xAt(u1), h = Math.max(hAt(u0), hAt(u1));
    if (Math.abs(x1 - x0) < 0.2) continue;
    ctx.drawImage(flipCv, i * ss / N, 0, ss / N + 0.5, ss, Math.min(x0, x1), cy - h, Math.abs(x1 - x0) + 0.5, h * 2);
  }
  // 기울수록 어둡게, 먼 쪽이 더 어둡게 (한 번에 칠해서 띠 줄무늬가 안 생기게)
  const base = (1 - cos) * 0.42, xl = xAt(-1), xr = xAt(1);
  if (base > 0.01 && Math.abs(xr - xl) > 1) {
    const g = ctx.createLinearGradient(xl, 0, xr, 0);
    g.addColorStop(0, `rgba(30, 22, 14, ${clamp(base - sin * 0.12, 0, 0.6)})`);
    g.addColorStop(1, `rgba(30, 22, 14, ${clamp(base + sin * 0.12, 0, 0.6)})`);
    ctx.fillStyle = g; ctx.fillRect(Math.min(xl, xr), cy - half * 2, Math.abs(xr - xl), half * 4);
  }
  ctx.restore();
  // 원단 두께: 가까운 쪽 옆면
  if (cos < 0.97) {
    const ue = sin > 0 ? -1 : 1, xe = xAt(ue), he = hAt(ue), wEdge = (1 - cos) * 5 * T.a;
    ctx.fillStyle = '#d9ccb0'; ctx.fillRect(xe - (ue < 0 ? wEdge : 0), cy - he, wEdge, he * 2);
  }
  ctx.restore();
}

/* 뒷면 안내 말풍선 (make.html #mirrorTip): 3단계 사진, 4단계 사진 없이 그리기에서 처음 한 번 */
let tipFront = null, tipOk = null;
function showTip(text, sub, onFront, onOk) {
  $('mirrorTipText').textContent = text; $('mirrorTipSub').textContent = sub;
  tipFront = onFront; tipOk = onOk; $('mirrorTip').hidden = false;
}
function hideTip() { $('mirrorTip').hidden = true; tipFront = tipOk = null; }
$('mirrorFront').addEventListener('click', () => { wakeAudio(); const f = tipFront; if (f) f(); });
$('mirrorOk').addEventListener('click', () => { wakeAudio(); tone(660, 880, 0.08, 0.12); const f = tipOk; hideTip(); if (f) f(); });
// 좌우 뒤집기 보기: f 1 = 뒷면(좌우 뒤집힘), 0 = 앞면(원래 방향). 그 사이는 가로로 휙 도는 중
function flipView(f, fn) {
  const e = f * f * (3 - 2 * f), s = Math.cos(Math.PI * e), mx = geo.ox + geo.B / 2;
  ctx.save(); ctx.translate(mx, 0); ctx.scale(s, 1); ctx.translate(-mx, 0);
  const was = backOn; backOn = s < 0;
  try { fn(); } finally { backOn = was; ctx.restore(); }
}

/* 작업판 그리기 도우미 */
function drawBoard(opts = {}) {
  const { k, ox, oy, B } = geo, N = boardN();
  // 나무 틀(작업용 프레임)
  ctx.fillStyle = '#b8875a';
  ctx.beginPath(); ctx.roundRect(ox - 12, oy - 12, B + 24, B + 24, 6); ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, .15)'; ctx.fillRect(ox - 12, oy - 12, B + 24, 3);
  drawFabric(ctx, ox, oy, B, B, k);
  if (opts.photo || opts.simple) drawProjection(opts.photo || 0, opts.simple || 0);   // 비친 원본 사진, 켰으면 단순화
  if (isMirror()) {
    const cx = ox + B / 2, cy = oy + B / 2;
    ctx.fillStyle = 'rgba(60, 45, 30, .08)';                 // 45cm 원 바깥은 쏘지 않는 곳
    ctx.beginPath(); ctx.rect(ox, oy, B, B); ctx.arc(cx, cy, areaR() * k, 0, TAU, true); ctx.fill();
    ctx.fillStyle = 'rgba(120, 140, 150, .16)';              // 거울이 보일 자리
    ctx.beginPath(); ctx.arc(cx, cy, holeR() * k, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(70, 60, 50, .25)'; ctx.lineWidth = zu();
    ctx.beginPath(); ctx.arc(cx, cy, areaR() * k, 0, TAU); ctx.stroke();
    drawHoleMark();
  }
}
// 거울: 가운데 "거울이 보일 자리" 점선 원 (털 위에도 보이게 따로 그림)
function drawHoleMark(alpha = 1) {
  if (!isMirror()) return;
  const { k, ox, oy, B } = geo, cx = ox + B / 2, cy = oy + B / 2, r = holeR() * k, u = zu();   // 확대해도 선 굵기와 글씨는 그대로
  ctx.save();
  if (backOn) mirrorCtx();   // 가운데 기준으로 좌우가 같은 그림이라 글씨만 똑바로 되돌림
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 2.5 * u; ctx.strokeStyle = 'rgba(255, 255, 255, .55)';        // 30cm 거울 자리 (얇은 실선)
  ctx.beginPath(); ctx.arc(cx, cy, glassR() * k, 0, TAU); ctx.stroke();
  ctx.lineWidth = 1.2 * u; ctx.strokeStyle = 'rgba(60, 50, 40, .55)';
  ctx.beginPath(); ctx.arc(cx, cy, glassR() * k, 0, TAU); ctx.stroke();
  ctx.setLineDash([7 * u, 6 * u]); ctx.lineWidth = 3 * u; ctx.strokeStyle = 'rgba(255, 255, 255, .8)';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
  ctx.lineWidth = 1.8 * u; ctx.strokeStyle = 'rgba(60, 50, 40, .85)';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = `700 ${13 * u}px "Noto Sans KR", sans-serif`; ctx.textAlign = 'center';
  ctx.lineWidth = 3 * u; ctx.strokeStyle = 'rgba(255, 255, 255, .75)'; ctx.fillStyle = 'rgba(60, 50, 40, .9)';
  const t = `거울 보일 자리 ${state.hole}cm`;
  ctx.strokeText(t, cx, cy + 5 * u); ctx.fillText(t, cx, cy + 5 * u);
  ctx.restore();
}
const holeNote = () => isMirror() ? el('p', { class: 'small hole-note' }, '점선 안쪽은 거울이 보일 자리예요. 실선은 30cm 거울이에요. 거울 바깥 모양은 마감하기 단계에서 자유롭게 오려요') : null;

/* ===== 1. 만들 것 고르기 ===== */
const chooseStep = {
  enter() {
    $('choose').hidden = false;
    for (const b of document.querySelectorAll('#choose [data-product]')) {
      b.querySelector('.price').textContent = won(CONFIG.price[b.dataset.product]);
      b.setAttribute('aria-pressed', String(state.product === b.dataset.product));
    }
    refresh();
  },
  leave() { $('choose').hidden = true; },
  pick(kind) {
    if (state.product !== kind) {
      const had = state.strokes.length || state.guide;
      state.product = kind; state.strokes = []; state.guide = null; state.shave = null; state.cut = null; state.outer = null; state.dots = []; state.punch = false; state.sketch = [];
      guideCv = null; guideOut = null; guideKey = '';
      if (photoImg) fitPhoto(photoImg);
      if (had) setMsg('작업판 모양이 달라져서 쏜 털은 비웠어요');
    }
    tone(660, 990, 0.12, 0.2); buzz(10);
    layout(); this.enter();
  },
  draw() {},
  refresh() {}
};
function refresh() {
  const s = steps[state.step - 1];
  if (s.refresh) s.refresh();
}
chooseStep.refresh = () => {
  for (const b of document.querySelectorAll('#choose [data-product]')) b.setAttribute('aria-pressed', String(state.product === b.dataset.product));
  if (!state.product) setMsg('무엇을 만들까요? 만들기 체험은 무료이고, 주문할 때만 결제해요');
  else setMsg(`${product().name} · 기본 ${won(CONFIG.price[state.product])} (실 ${CONFIG.baseColors}색 포함)`);
  $('holePreview').hidden = !isMirror();
  setExtra(isMirror() ? holePicker() : null);
  if (isMirror()) setHole(state.hole, true);
  setActions([{ label: '이걸로 만들기', disabled: !state.product, on: () => go(2) }]);
};

// 거울: 보일 거울 크기(가운데 구멍 지름) 고르기. 막대와 −/+ 버튼, 1cm씩
function setHole(v, quiet = false) {
  const lim = holeLimits(), d = clamp(Math.round(v), lim.min, lim.max);
  if (d !== state.hole) { state.hole = d; state.cut = null; saveDraft(); if (!quiet) { tone(500 + d * 20, 500 + d * 20, 0.05, 0.1); buzz(5); } }
  const r = d * 1.5;   // 미리보기: 1cm = 3칸, 원단 45cm = 135칸
  $('holeGlass').setAttribute('r', r); $('holeLine').setAttribute('r', r);
  $('holeText').textContent = `${d}cm`;
  const range = $('holeRange'), out = $('holeOut');
  if (range && +range.value !== d) range.value = d;
  if (out) out.textContent = `보일 거울 지름 ${d}cm · 둘레 터프팅 ${(product().glass - d) / 2}cm`;
}
function holePicker() {
  const lim = holeLimits();
  const range = el('input', { type: 'range', id: 'holeRange', min: lim.min, max: lim.max, step: 1, value: state.hole, 'aria-label': '보일 거울 지름(cm)' });
  range.addEventListener('input', () => setHole(+range.value));
  return el('div', {},
    el('output', { id: 'holeOut', for: 'holeRange' }),
    el('div', { class: 'size-pick' },
      el('button', { type: 'button', class: 'round', 'aria-label': '1cm 작게', on: () => setHole(state.hole - 1) }, '−'),
      range,
      el('button', { type: 'button', class: 'round', 'aria-label': '1cm 크게', on: () => setHole(state.hole + 1) }, '+')),
    el('p', { class: 'small' }, `${lim.min}~${lim.max}cm 사이에서 골라요. 거울 둘레로 터프팅이 ${product().rim}cm 넘게 남아요`));
}

/* ===== 3. 사진 넣기 → 빔프로젝터 ===== */
const photoStep = (() => {
  let light = 0, lightTo = 0, pts = new Map(), start = null, busy = false;
  let cropping = false, lasso = null;   // 주인공 오리기: 그리는 중인 테두리(cm)
  // 좌우 뒤집기: 뒷면에서 쏘니까 비추는 사진은 거울처럼 뒤집힘. f 0 = 원래 방향(앞면), 1 = 뒤집힘(뒷면)
  // 사진을 올리면 원본을 잠깐(holdUntil까지) 보여 준 뒤 가로로 휙 뒤집음. "앞면에서 보기"는 보기만 바꿈 (반전을 끄는 기능은 없음)
  let view = 'back', f = 1, holdUntil = 0, fresh = false;
  const flipping = () => holdUntil > 0 || Math.abs(f - (view === 'back' ? 1 : 0)) > 0.001;
  const whoosh = () => { tone(260, 760, 0.22, 0.1, 'triangle'); tone(900, 1500, 0.12, 0.04, 'sine', 0.08); buzz(12); };
  const regen = () => scheduleGuide(() => { if (!cropping) show(); });
  /* 처음 한 번 안내 말풍선 (작업판 위) */
  const TIP = ['지금 보이는 쪽은 실을 쏘는 뒷면이에요. 털은 반대쪽인 앞면으로 나오기 때문에, 사진을 거울처럼 뒤집어 비춰야 완성품에서 원래 방향으로 보여요.',
    '뒷면에서는 글씨가 거꾸로 보여도 괜찮아요'];
  function tip(on) {
    if (!on) { if (!$('mirrorTip').hidden) hideTip(); return; }
    // "앞면에서 보기": 사진이 잘 보이게 말풍선은 닫고 앞면으로 (돌아가기는 아래 버튼)
    showTip(TIP[0], TIP[1], () => { tipDone(); toggleFront(); }, () => { state.mirrorTip = true; saveDraft(); });
  }
  function tipDone() { state.mirrorTip = true; saveDraft(); tip(false); }
  function toggleFront() {
    if (!state.hasPhoto || !photoImg || flipping() || cropping) return;
    view = view === 'back' ? 'front' : 'back';
    pts.clear(); start = null;
    whoosh(); show();
  }
  function colorChips() {
    const wrap = el('div', { class: 'chips', role: 'group', 'aria-label': '사진에서 뽑을 색 수' });
    for (let n = 1; n <= CONFIG.maxColors; n++) {
      const extra = Math.max(0, n - CONFIG.baseColors) * CONFIG.price.extraColor;
      wrap.append(el('button', {
        type: 'button', class: 'chip', 'aria-pressed': String(state.guideColors === n),
        on: () => { state.guideColors = n; ensureGuide(); saveDraft(); tone(520 + n * 60, 520 + n * 60, 0.08, 0.15); show(); }
      }, `${n}색`, extra ? el('small', {}, ` +${won(extra)}`) : null));
    }
    return wrap;
  }
  function detailSlider() {
    const range = el('input', { type: 'range', min: 0, max: 100, step: 5, value: Math.round(state.guideDetail * 100), 'aria-label': '단순하게 또는 자세하게' });
    range.addEventListener('input', () => { state.guideDetail = +range.value / 100; scheduleGuide(); });
    return el('div', { class: 'detail-pick' }, el('span', {}, '단순하게'), range, el('span', {}, '자세하게'));
  }
  const mirrorNote = () => el('p', { class: 'small tip' }, '뒷면이라 사진이 좌우로 뒤집혀 비춰요. 글씨가 거꾸로여도 괜찮아요');
  function show() {
    if (!state.hasPhoto || !photoImg) {
      setMsg('직접 찍었거나 사용 권리가 있는 사진만 올려 주세요. 연예인이나 캐릭터 사진은 제작할 수 없어요.');
      setExtra(el('p', { class: 'big-tip' }, '큼직하고 단순한 그림일수록 예쁘게 나와요'),
        el('p', { class: 'small tip' }, '배경이 단순하고 주인공이 크게 나온 사진일수록 예쁘게 나와요'),
        holeNote(), el('p', { class: 'small' }, '사진은 이 휴대폰 안에서만 쓰여요. 주문하지 않으면 공방으로 보내지 않아요.'));
      setActions([
        { label: '사진 없이 그리기', kind: 'light', on: () => { state.guide = null; go(4); } },
        { label: busy ? '사진 여는 중…' : '사진 올리기', disabled: busy, on: () => $('file').click() }
      ]);
      return;
    }
    if (fresh) {   // 올린 사진을 원래 방향으로 잠깐 보여 준 뒤 뒤집는 중
      setMsg('올린 사진이에요. 실을 쏘는 뒷면에 비추려고 좌우를 휙 뒤집어요');
      setExtra(mirrorNote(), holeNote());
      setActions([
        { label: '다른 사진', kind: 'light', disabled: true, on: () => {} },
        { label: '이 사진으로', disabled: true, on: () => {} }
      ]);
      return;
    }
    if (cropping) {
      setMsg('주인공 둘레를 손가락으로 빙 둘러 그려요. 손을 떼면 처음 자리와 이어져요');
      setExtra(el('p', { class: 'small' }, '둘레 안쪽만 남고 바깥 배경은 비춰지지 않아요'));
      setActions([
        { label: '자르기 없애기', kind: 'light', disabled: !state.crop, on: () => { state.crop = null; lasso = null; ensureGuide(); saveDraft(); tone(500, 300, 0.08, 0.1); show(); } },
        { label: '다 됐어요', on: () => { cropping = false; lasso = null; tone(660, 880, 0.08, 0.12); show(); } }
      ]);
      return;
    }
    if (view === 'front') {
      setMsg('앞면에서 본 모습이에요. 완성품에서는 사진이 이 방향으로 나와요');
      setExtra(el('p', { class: 'small' }, '보기만 바뀌어요. 실을 쏘는 뒷면에는 계속 좌우가 뒤집힌 사진이 비춰요'), holeNote());
      setActions([
        { label: '뒷면으로 돌아가기', kind: 'light', on: toggleFront },
        { label: '이 사진으로', on: () => go(4) }
      ]);
      return;
    }
    setMsg(state.guideShow
      ? '단순화 미리보기예요. 털로 쏘면 이런 색 덩어리가 돼요. 참고용이라 실제 털은 직접 쏜 대로 나와요'
      : '한 손가락으로 옮기고, 두 손가락으로 크기를 바꿔요');
    setExtra(
      el('div', { class: 'chips' },
        el('button', { type: 'button', class: 'chip', on: toggleFront }, '앞면에서 보기'),
        guideToggle(show),
        el('button', { type: 'button', class: 'chip', 'aria-pressed': String(!!state.crop), on: () => { if (!$('mirrorTip').hidden) tipDone(); cropping = true; lasso = null; tone(600, 700, 0.06, 0.1); show(); } },
          state.crop ? '주인공 다시 오리기' : '주인공만 오리기')),
      mirrorNote(),
      el('p', { class: 'small' }, '큼직하고 단순한 그림일수록 예쁘게 나와요'),
      state.guideShow ? colorChips() : null,
      state.guideShow ? detailSlider() : null,
      holeNote());
    setActions([
      { label: '다른 사진', kind: 'light', on: () => $('file').click() },
      { label: '이 사진으로', on: () => go(4) }
    ]);
  }
  $('file').addEventListener('change', async e => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    busy = true; show();
    try {
      const { img, dataUrl } = await shrinkPhoto(file);
      photoImg = img; state.hasPhoto = true; state.crop = null; cropping = false; lasso = null;
      fitPhoto(img); guideKey = ''; ensureGuide();
      const kept = savePhoto(dataUrl);
      light = 0; lightTo = 1; clickSound(); buzz(15);
      view = 'back'; f = 0; holdUntil = performance.now() + 1100; fresh = true; pts.clear(); start = null;   // 원본을 잠깐 보여 준 뒤 뒤집기
      tip(false);
      saveDraft();
      busy = false; show();
      if (!kept) setMsg('사진이 커서 임시 저장은 못 했어요. 나갔다 오면 다시 올려 주세요');
    } catch (err) {
      busy = false; show(); setMsg('이 사진은 열 수 없어요. 다른 사진을 골라 주세요');
    }
  });
  function flipDone() {   // 다 뒤집힘
    if (!fresh) return;
    fresh = false; chime([523, 659]);
    show();
    if (!state.mirrorTip) tip(true);
  }
  const snap = () => ({ pts: new Map([...pts].map(([k, v]) => [k, { ...v }])), photo: { ...state.photo } });
  return {
    enter() {
      light = state.hasPhoto && photoImg ? 1 : 0; lightTo = light; pts.clear(); cropping = false; lasso = null;
      view = 'back'; f = 1; holdUntil = 0; fresh = false;
      ensureGuide(); show();
      tip(state.hasPhoto && !!photoImg && !state.mirrorTip);
    },
    leave() { cropping = false; lasso = null; view = 'back'; f = 1; holdUntil = 0; fresh = false; tip(false); ensureGuide(); saveDraft(); },
    back() { return view === 'back'; },   // 손가락 자리도 좌우를 뒤집어 받음 (zoom.js)
    down(e, p) {
      if (!state.hasPhoto || !photoImg || view !== 'back' || flipping()) return;
      if (cropping) {
        if (lasso || pts.size) return;
        pts.set(e.pointerId, p);
        const cm = toCm(p); lasso = [cm.x, cm.y]; buzz(5);
        return;
      }
      pts.set(e.pointerId, p);
      start = snap();
    },
    move(e, p) {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, p);
      if (cropping) {
        if (!lasso) return;
        const cm = toCm(p), n = lasso.length;
        if (Math.hypot(cm.x - lasso[n - 2], cm.y - lasso[n - 1]) >= 0.3 && n < 4000) lasso.push(cm.x, cm.y);
        return;
      }
      if (!start) return;
      const ids = [...start.pts.keys()].filter(id => pts.has(id));
      const k = geo.k, ph = start.photo;
      if (ids.length >= 2) {
        const [a, b] = ids, a0 = start.pts.get(a), b0 = start.pts.get(b), a1 = pts.get(a), b1 = pts.get(b);
        const scale = clamp(Math.hypot(a1.x - b1.x, a1.y - b1.y) / Math.max(10, Math.hypot(a0.x - b0.x, a0.y - b0.y)), 0.2, 6);
        const w = clamp(ph.w * scale, boardN() * 0.3, boardN() * 4);
        const m0 = { x: (a0.x + b0.x) / 2, y: (a0.y + b0.y) / 2 }, m1 = { x: (a1.x + b1.x) / 2, y: (a1.y + b1.y) / 2 };
        state.photo = { x: ph.x + (m1.x - m0.x) / k, y: ph.y + (m1.y - m0.y) / k, w };
      } else if (ids.length === 1) {
        const p0 = start.pts.get(ids[0]), p1 = pts.get(ids[0]);
        state.photo = { x: ph.x + (p1.x - p0.x) / k, y: ph.y + (p1.y - p0.y) / k, w: ph.w };
      }
    },
    up(e) {
      if (!pts.has(e.pointerId)) return;
      pts.delete(e.pointerId);
      if (cropping) {
        if (!lasso) return;
        const line = lasso; lasso = null;
        if (line.length < 12 || polyArea(line) < 9) {
          tone(300, 240, 0.15, 0.12, 'triangle'); buzz([15, 40, 15]);
          setMsg('조금 더 크게 둘러 주세요. 주인공 둘레를 빙 돌아 처음 자리까지 그려요');
          return;
        }
        setCrop(line); ensureGuide(); saveDraft();
        tone(880, 1320, 0.1, 0.15); buzz(10); show();
        return;
      }
      start = pts.size ? snap() : null;
      if (!pts.size) { saveDraft(); regen(); }
    },
    draw(dt) {
      light = lerp(light, lightTo, Math.min(1, dt * 3));
      // 뒤집기: 원본을 잠깐 보여 준 뒤 가로로 휙
      if (dt > 0) {
        if (holdUntil && performance.now() >= holdUntil) { holdUntil = 0; whoosh(); }
        const target = view === 'back' ? 1 : 0;
        if (!holdUntil && f !== target) {
          f = target > f ? Math.min(target, f + dt * 1.9) : Math.max(target, f - dt * 1.9);
          if (f === target) flipDone();
        }
      }
      drawBoard({});
      // 어두운 작업실 + 빔프로젝터 빛
      ctx.fillStyle = `rgba(20, 16, 12, ${0.5 * light})`; ctx.fillRect(0, 0, W, H);
      if (light > 0.01) {
        const cx = W / 2, g = ctx.createRadialGradient(cx, geo.oy + geo.B / 2, 10, cx, geo.oy + geo.B / 2, geo.B * 0.9);
        g.addColorStop(0, `rgba(255, 250, 230, ${0.18 * light})`); g.addColorStop(1, 'rgba(255, 250, 230, 0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        // 빛이 나오는 프로젝터
        ctx.fillStyle = '#3a342e'; ctx.beginPath(); ctx.roundRect(cx - 22, H - 18, 44, 16, 4); ctx.fill();
        ctx.fillStyle = `rgba(255, 245, 210, ${light})`; ctx.beginPath(); ctx.arc(cx, H - 10, 4, 0, TAU); ctx.fill();
        // 비친 사진: 가로 폭이 cos로 줄었다가 뒤집혀 다시 펴짐 (f 1이면 작업판 가운데 기준 좌우 반전)
        flipView(f, () => {
        if (cropping) {
          // 오리는 중: 사진 전체를 비추고, 자른 둘레 바깥은 어둡게
          drawPhoto(0.8 * light, true);
          const { k, ox, oy, B } = geo, line = lasso || cropCm();
          if (line && line.length >= 6) {
            ctx.save();
            ctx.beginPath(); ctx.rect(ox, oy, B, B);
            for (let n = 0; n < line.length; n += 2) ctx[n ? 'lineTo' : 'moveTo'](ox + line[n] * k, oy + line[n + 1] * k);
            ctx.closePath();
            if (!lasso) { ctx.fillStyle = 'rgba(20, 16, 12, .55)'; ctx.fill('evenodd'); }
            if (lasso) { ctx.beginPath(); for (let n = 0; n < line.length; n += 2) ctx[n ? 'lineTo' : 'moveTo'](ox + line[n] * k, oy + line[n + 1] * k); }
            else polyPath(ctx, line, k, ox, oy);
            ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255, 255, 255, .9)'; ctx.lineJoin = 'round';
            ctx.stroke();
            ctx.lineWidth = 2; ctx.strokeStyle = '#c0475a'; ctx.setLineDash([8, 6]); ctx.stroke();
            ctx.restore();
          }
        } else {
          drawProjection(0.75 * light, 0.85 * light);   // 원본을 반투명하게, 켰으면 단순화도
        }
        });
      }
      drawHoleMark();
      if (state.hasPhoto && photoImg) sideTag(f >= 0.5 ? '뒷면 · 실 쏘는 쪽' : view === 'front' ? '앞면 · 털 쪽' : '원래 사진', f >= 0.5);
    }
  };
})();
// 작업판 왼쪽 위에 지금 보는 면 이름표 (화면 크기 그대로, 뒤집지 않음)
function sideTag(text, back) {
  ctx.save();
  ctx.font = '700 12px "Noto Sans KR", sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  const w = ctx.measureText(text).width + 18, x = geo.ox + 6, y = geo.oy + 6;
  ctx.fillStyle = back ? 'rgba(46, 41, 36, .82)' : 'rgba(246, 241, 230, .92)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 24, 12); ctx.fill();
  ctx.fillStyle = back ? '#f6f1e6' : '#3a342e'; ctx.fillText(text, x + 9, y + 12.5);
  ctx.restore();
}

/* ===== 5. 터프팅 건 ===== */
const gunStep = (() => {
  let cur = 0, live = null, last = null, lastT = 0, buzzAt = 0, swap = 0, blink = 0, blinkCells = null, warned = false, gunPos = null, kept = null;
  let phase = 'shoot', flipT = -1, flipEnd = null;   // shoot: 뒷면에서 쏘기, front: 뒤집어서 앞면 확인
  // 도구: line 선 쏘기(0.8cm 한 줄) · wide 넓게 쏘기(3cm) · fill 영역 채우기(닫힌 곳을 지그재그로)
  let tool = 'line', job = null, holding = false;
  let pullSize = 'tongs', strands = [], pullAt = 0, pulled = 0, hintOverlap = false, overYarn = false, before = null;   // before: 쏘기 시작할 때 칸 (이미 실이 있던 곳 알아보기)
  // 되돌리기: 이 단계에서 쏜 줄(채우기는 묶음 번호)만 최대 30번. 화면은 저장하지 않고 기록만 뺌
  const UNDO_MAX = 30;
  let undoList = [];
  const remember = item => { undoList.push(item); if (undoList.length > UNDO_MAX) undoList.shift(); };
  // 앞면 한 장을 그대로 이어 그려도 되는지 (크기가 맞고, 펀치니들 고리가 없을 때)
  const frontFresh = () => !yarnDirty && yarnCv.width === Math.ceil(geo.B * lsc()) && !(state.dots && state.dots.length);
  // 한 줄을 다 쏨: 이 줄이 새로 차지한 칸만 뒷면에서 지우고 그 줄의 실땀을 다시 찍음
  function finishBack(st) {
    if (backDirty || !before || backCv.width !== Math.ceil(geo.B * lsc())) { backDirty = true; return; }
    redrawBackStroke(backCv.getContext('2d'), geo.k * lsc(), st, before, ownMap());
  }
  const TOOLS = [
    ['line', '선 쏘기', '<svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true"><path d="M5 22C11 10 20 24 27 10" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>'],
    ['wide', '넓게 쏘기', '<svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true"><path d="M6 20C12 10 20 22 26 12" fill="none" stroke="currentColor" stroke-width="10" stroke-linecap="round" opacity=".9"/></svg>'],
    ['fill', '영역 채우기', '<svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true"><rect x="4" y="4" width="24" height="24" rx="5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M9 10h14L9 16h14L9 22h14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/></svg>'],
    ['pull', '실 뽑기', '<svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true"><path d="M10 4l4 18M22 4l-4 18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M16 22c-3 3 3 4 0 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>']
  ];
  const TOOL_MSG = {
    line: '선 쏘기: 실 한 줄(0.8cm)이 쏴져요. 테두리를 따요',
    wide: '넓게 쏘기: 3cm 폭이 한 번에 촘촘히 쏴져요. 넓은 곳을 문지르듯 채워요',
    fill: '영역 채우기: 선으로 둘러싼 안쪽을 꾹 누르고 있으면 건이 왔다 갔다 하며 채워요. 손을 떼면 멈춰요',
    pull: '실 뽑기: 잘못 쏜 곳을 문지르면 실이 쭉 뽑혀요. 뽑은 자리는 다시 쏠 수 있어요'
  };
  const PULL_NAME = { tongs: '집게 1.2cm', tweezers: '핀셋 0.4cm' };
  function pullBar() {   // 실 뽑기: 집게(넓게) / 핀셋(섬세하게)
    if (tool !== 'pull') return null;
    return el('div', { class: 'chips pull-size', role: 'group', 'aria-label': '뽑는 도구' },
      ...['tongs', 'tweezers'].map(k => el('button', {
        type: 'button', class: 'chip', 'aria-pressed': String(pullSize === k),
        on: () => { if (pullSize === k) return; pullSize = k; tone(700, 900, 0.05, 0.1, 'triangle'); buzz(6);
          show(k === 'tweezers' ? '핀셋: 0.4cm만 섬세하게 뽑아요. 확대해서 쓰면 더 정확해요' : '집게: 1.2cm 폭으로 쭉 뽑아요'); }
      }, PULL_NAME[k])));
  }
  function toolBar() {
    return el('div', { class: 'tools', role: 'group', 'aria-label': '쏘기 도구' },
      ...TOOLS.map(([k, name, svg]) => el('button', {
        type: 'button', class: 'tool-btn', 'aria-pressed': String(tool === k),
        on: () => {
          if (tool === k) return;
          tool = k; pauseFill(); tone(520, 760, 0.06, 0.12, 'triangle'); buzz(8); show(TOOL_MSG[k]);
        }
      }, el('span', { class: 'ico', innerHTML: svg }), el('span', {}, name))));
  }
  function startSlots() {
    if (state.slots.length) return;
    const fromGuide = guideColorList().slice(0, CONFIG.maxColors);
    state.slots = fromGuide.length ? fromGuide : [1, 6, 3];
    while (state.slots.length < Math.min(CONFIG.baseColors, YARN.length)) {
      const next = YARN.findIndex((_, i) => !state.slots.includes(i));
      state.slots.push(next);
    }
  }
  function threadBar() {
    const wrap = el('div', { class: 'threads', role: 'group', 'aria-label': '실 색' });
    state.slots.forEach((yi, s) => {
      wrap.append(el('button', {
        type: 'button', class: 'spool', 'aria-pressed': String(s === cur), 'aria-label': `${s + 1}번 실 ${YARN[yi].name}`,
        style: `--yarn:${YARN[yi].hex}`,
        on: () => { if (s === cur) palette(s); else pickSlot(s); }
      }, el('span', { class: 'ball' }), el('small', {}, YARN[yi].name)));
    });
    if (state.slots.length < CONFIG.maxColors) {
      wrap.append(el('button', { type: 'button', class: 'spool add', on: () => palette(state.slots.length) },
        el('span', { class: 'ball' }, '+'),
        el('small', {}, state.slots.length >= CONFIG.baseColors ? `+${won(CONFIG.price.extraColor)}` : '색 추가')));
    }
    return wrap;
  }
  function priceLine() {
    const extra = Math.max(0, state.slots.length - CONFIG.baseColors);
    return el('p', { class: 'small' }, `실 ${state.slots.length}색` + (extra ? ` · 색 추가 +${won(extra * CONFIG.price.extraColor)}` : ` · 기본 ${CONFIG.baseColors}색까지 추가 금액 없음`));
  }
  function startFlip(end) {   // 뒤집는 동안 버튼은 자리를 지키되 눌리지 않게 (화면이 흔들리지 않게)
    flipT = 0; flipEnd = end; tone(220, 520, 0.4, 0.12, 'triangle'); buzz(15);
    for (const b of document.querySelectorAll('#actions button')) b.disabled = true;
  }
  function show(msg) {
    if (phase === 'front') {
      setMsg(msg || '앞면이에요! 뒷면에서 쏜 실이 이렇게 복슬한 털로 올라왔어요');
      setExtra(el('p', { class: 'small' }, '더 쏘고 싶으면 다시 뒤집어서 이어 쏠 수 있어요'), holeNote());
      setTools();
      setActions([
        { label: '더 쏘기', kind: 'light', on: () => startFlip(() => { phase = 'shoot'; show('다시 뒷면이에요. 이어서 쏴요'); }) },
        { label: '다시 뒤집어서 다음으로', on: () => startFlip(() => { chime([523, 659, 784]); go(6); }) }
      ]);
      return;
    }
    setMsg(msg || '지금 보이는 쪽은 원단 뒷면이에요. 실과 도구를 고르고 꾹 누른 채 움직이면 실이 박혀요. 털은 반대쪽 앞면으로 올라와요');
    // 도구 버튼이 화면 안에 보이게, 거울 안내는 짧게
    const shortHole = isMirror() ? el('p', { class: 'small hole-note' }, '점선 안 = 거울 보일 자리 · 실선 = 30cm 거울') : null;
    setExtra(tool === 'pull' ? pullBar() : threadBar(), priceLine(), el('div', { class: 'chips' }, guideToggle(() => show())), shortHole,
      state.sketch.length ? el('p', { class: 'small' }, '스케치 선은 참고용이에요. 실제로 쏜 색과 자리대로 만들어요') : null);
    setTools(toolBar());
    setActions([
      { label: '되돌리기', kind: 'light', disabled: !undoList.length, on: undo },
      { label: '뒤집어서 확인하기', on: finish }
    ]);
  }
  function pickSlot(s) {
    cur = s; swap = 1;
    tone(300, 900, 0.18, 0.15, 'triangle'); tone(900, 500, 0.1, 0.08, 'sine', 0.18); buzz(12);
    show(`${YARN[state.slots[s]].name} 실로 갈아 끼웠어요`);
  }
  // 12색 팔레트: slot 자리에 넣거나 바꿈
  function palette(slot) {
    const adding = slot >= state.slots.length;
    const used = state.strokes.some(st => st.s === slot);
    const grid = el('div', { class: 'palette' });
    YARN.forEach((y, i) => {
      const taken = state.slots.includes(i) && state.slots[slot] !== i;
      grid.append(el('button', {
        type: 'button', class: 'swatch', disabled: taken, style: `--yarn:${y.hex}`, 'aria-label': `실 ${y.no} ${y.name}${taken ? ' (이미 고름)' : ''}`,
        on: () => {
          if (adding) state.slots.push(i); else state.slots[slot] = i;
          closeSheet(); yarnDirty = backDirty = true; saveDraft(); pickSlot(slot);
        }
      }, el('span', { class: 'ball' }), el('small', {}, `${y.no} ${y.name}`)));
    });
    const note = adding
      ? (slot >= CONFIG.baseColors ? `${slot + 1}번째 색은 +${won(CONFIG.price.extraColor)}이 붙어요` : '실 색을 골라요')
      : (used ? '이 실로 쏜 곳도 새 색으로 같이 바뀌어요' : '바꿀 색을 골라요');
    const kids = [el('p', { class: 'small' }, note), grid];
    if (!adding && !used && state.slots.length > 1) {
      kids.push(el('button', {
        type: 'button', class: 'btn light', on: () => {
          state.slots.splice(slot, 1);
          for (const st of state.strokes) if (st.s > slot) st.s--;
          bumpStrokes(); cur = Math.min(cur, state.slots.length - 1); closeSheet(); yarnDirty = backDirty = true; saveDraft(); show('실 칸을 뺐어요');
        }
      }, '이 실 칸 빼기'));
    }
    openSheet(adding ? `${slot + 1}번째 실 고르기` : `${slot + 1}번 실 바꾸기`, ...kids);
  }
  function undo() {
    job = null; holding = false; gunPos = null; gunSound.stop();
    // 영역 채우기는 묶음째 한 번에. 아무것도 안 쏘고 멈춘 채우기처럼 뺄 게 없는 기록은 건너뜀
    let item, group = false;
    for (;;) {
      item = undoList.pop();
      if (item === undefined) { show(); return; }
      group = typeof item === 'number';
      const n = state.strokes.length;
      state.strokes = state.strokes.filter(o => group ? o.g !== item : o !== item);
      if (state.strokes.length !== n) break;
    }
    bumpStrokes();
    state.shave = null; state.cut = null; state.outer = null; yarnDirty = backDirty = true; saveSoon();
    tone(500, 300, 0.1, 0.12);
    const left = undoList.length ? '' : ` (되돌리기는 ${UNDO_MAX}번까지예요)`;
    show((!group && isPull(item) ? '뽑은 실을 다시 넣었어요' : group ? '방금 채운 곳을 뺐어요' : '마지막 줄을 뺐어요') + left);
  }
  function emptyNeeded() {
    const N = boardN(), g = computeGrid(), out = [];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      if (g[j * N + i] >= 0) continue;
      if (mustFill(i, j)) out.push(j * N + i);
    }
    return out;
  }
  function finish() {
    const empty = emptyNeeded();
    if (empty.length && isMirror()) {
      blinkCells = empty; blink = 2.2; buzz([20, 60, 20]); tone(300, 240, 0.2, 0.15, 'triangle');
      show(`점선 바로 안쪽부터 거울 바깥 ${product().fillPad}cm까지는 다 채워야 오린 가장자리에도 털이 있어요. 빈 곳 ${empty.length}칸이 깜빡여요`);
      return;
    }
    if (empty.length && !warned) {
      blinkCells = empty; blink = 2.2; warned = true;
      show(`빈 곳 ${empty.length}칸은 원단이 그대로 보여요. 그래도 괜찮으면 한 번 더 눌러요`);
      return;
    }
    // 실이 남아 있는 칸 수 (다 뽑힌 색은 안 쓴 색)
    const own = ownMap(), left = new Array(state.slots.length).fill(0);
    for (const o of own) if (o >= 0) left[o]++;
    if (!left.some(Boolean)) { show('아직 쏜 털이 없어요. 꾹 누른 채 움직여 보세요'); return; }
    // 안 쓴 실 칸은 빼서 값이 붙지 않게 함. 그 색 획은 자리만 남기고(s: -1) 그리지 않음
    const used = left.map(Boolean);
    if (used.includes(false)) {
      const map = []; let n = 0;
      used.forEach((u, i) => { map[i] = u ? n++ : -1; });
      state.slots = state.slots.filter((_, i) => used[i]);
      for (const st of state.strokes) if (!isPull(st) && st.s >= 0) st.s = map[st.s];
      bumpStrokes(); cur = 0; yarnDirty = backDirty = true;
    }
    yarnDirty = true;
    startFlip(() => { phase = 'front'; chime([523, 659, 784]); show(); });
  }
  function addPoint(p, raw = false) {
    const q = raw ? p : softClamp(p.x, p.y);
    const x = Math.round(q.x * 10) / 10, y = Math.round(q.y * 10) / 10;
    const pp = live.p, n = pp.length;
    if (n && Math.hypot(pp[n - 2] - x, pp[n - 1] - y) < 0.15) return false;
    const c = backLayer().getContext('2d'), k = geo.k * lsc();   // 쏘는 쪽은 뒷면 (그림을 먼저 맞춰 둠)
    const own = ownMap();               // 칸 표는 점 하나에 한 번만 가져옴 (아래에서 같은 표를 씀)
    pp.push(x, y);
    const idx = Math.max(0, pp.length / 2 - 2), fresh = claimLive(own, live, idx);
    if (isPull(live)) { pullCells(c, k, fresh); return true; }
    stampBackLive(c, k, live, idx, before, own);
    // 앞면도 새 구간의 땀만 한 장에 더함. 한 장이 낡았거나(크기 바뀜 등) 펀치니들 고리가 있으면 나중에 전체를 다시 그림
    if (frontFresh()) { stampFrontLive(yarnCv.getContext('2d'), k, live, idx, before, own); pv.dirty = true; }
    else yarnDirty = true;
    // 손가락이 지나간 길(직전 점 → 지금 점) 가운데가 쏘기 전부터 실이 있던 곳이면 겹친 것
    const M = boardN() * SUB, px = pp[pp.length - 4] ?? x, py = pp[pp.length - 3] ?? y;
    const steps = Math.max(1, Math.ceil(Math.hypot(x - px, y - py) / 0.1));
    let hit = false;
    for (let t = 1; t <= steps && before && !hit; t++) {
      const u = Math.floor(lerp(px, x, t / steps) * SUB), v = Math.floor(lerp(py, y, t / steps) * SUB);
      hit = u >= 0 && v >= 0 && u < M && v < M && before[v * M + u] !== -1;
    }
    overlap(hit);
    return true;
  }
  // 이미 실이 박힌 곳을 지날 때: 소리를 잠깐 끄고, 처음 한 번만 안내
  function overlap(on) {
    overYarn = on;
    gunSound.mute(on);
    if (on && !hintOverlap) {
      hintOverlap = true; tone(420, 380, 0.08, 0.08, 'sine');
      setMsg('이미 실이 박힌 곳이에요. 실제 터프팅처럼 빈 곳에만 실이 박혀요');
    }
  }
  /* ----- 실 뽑기 ----- */
  // 비운 칸: 뒷면 그림에서 지우고, 그 실 색 가닥이 쭉 뽑혀 나가는 연출
  function pullCells(c, k, freed) {
    if (!freed.length) return;
    clearBackCells(c, k, freed);
    // 앞면은 뽑은 칸만 지워 둠 (미리보기 창용). 털 퍼짐까지 정확한 모양은 손을 뗄 때 한 번에 다시 그림
    if (frontFresh()) { clearBackCells(yarnCv.getContext('2d'), k, freed); pv.dirty = true; } else yarnDirty = true;
    pulled += freed.length / 2;
    const M = boardN() * SUB, now = performance.now();
    const want = Math.min(40 - strands.length, Math.ceil(freed.length / 2 / 6));
    for (let t = 0; t < want; t++) {
      const i = Math.floor(Math.random() * freed.length / 2) * 2, n = freed[i], was = freed[i + 1];
      if (was < 0) continue;
      const u = n % M, v = (n - u) / M;
      strands.push({ x: geo.ox + (u + 0.5) / SUB * geo.k, y: geo.oy + (v + 0.5) / SUB * geo.k, hex: YARN[state.slots[was]]?.hex || '#999', t: 0, a: Math.random() * TAU, sway: (Math.random() - 0.5) * 2 });
    }
    if (now > pullAt) {   // "쭈욱"
      pullAt = now + 140;
      tone(900, 260, 0.14, 0.1, 'sawtooth'); tone(1600, 700, 0.06, 0.05, 'triangle', 0.02); buzz(10);
    }
  }
  function drawStrands(dt) {
    const z = zu();
    for (const s of strands) s.t += dt;
    strands = strands.filter(s => s.t < 0.6);
    ctx.save(); ctx.lineCap = 'round';
    for (const s of strands) {
      const f = s.t / 0.6, lift = (10 + 60 * f) * z, len = (8 + 26 * f) * z;
      ctx.globalAlpha = 1 - f * f;
      ctx.strokeStyle = s.hex; ctx.lineWidth = 2.2 * z;
      const x = s.x + s.sway * 14 * f * z, y = s.y - lift;
      ctx.beginPath(); ctx.moveTo(x, y);
      // 곱슬한 실 가닥: 아래로 늘어진 꼬불꼬불한 선
      for (let i = 1; i <= 6; i++) ctx.lineTo(x + Math.sin(s.a + i * 1.7 + f * 6) * 3 * z, y + len * i / 6);
      ctx.stroke();
    }
    ctx.restore();
  }
  function drawTongs(p) {
    const tw = pullSize === 'tweezers';
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(zu(), zu()); ctx.translate(0, -8);
    ctx.rotate(-0.35 + Math.sin(time * 30) * (strands.length ? 0.06 : 0));
    const open = strands.length ? 1 : 3, L = tw ? 64 : 52, Wd = tw ? 2.6 : 4.5;
    ctx.strokeStyle = tw ? '#b9c0c6' : '#8d939a'; ctx.lineWidth = Wd; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-open, 0); ctx.lineTo(-7, -L); ctx.moveTo(open, 0); ctx.lineTo(7, -L); ctx.stroke();
    ctx.fillStyle = '#6b655e'; ctx.beginPath(); ctx.arc(0, -L, 5, 0, TAU); ctx.fill();
    ctx.restore();
  }
  /* ----- 쏘는 동안 앞면 미리보기 창 -----
     화면 구석에 작게: 뒤에서 쏜 실이 앞면에서 털로 어떻게 풍성해지는지 바로 보임
     건 끝이나 손가락이 다가가면 다른 구석으로 피함 */
  const preview = { a: 0, until: 0, x: -1, y: 0 };
  // 미리보기 창은 작은 한 장(pv.cv)에 1초에 4번만 새로 그리고, 화면마다 그 장을 붙이기만 함
  const pv = { cv: document.createElement('canvas'), at: 0, dirty: true, S: 0 };
  function drawPreview(dt) {
    const now = performance.now(), busy = !!live || holding;
    if (busy) preview.until = now + 1200;
    preview.a = clamp(preview.a + (now < preview.until ? dt * 5 : -dt * 3), 0, 1);
    if (preview.a <= 0) { preview.x = -1; return; }
    const S = mapSize(), pad = 10, box = { w: S + 8, h: S + 26 };
    // 피할 곳: 건 끝(화면 좌표)과 손가락
    const T = ctx.getTransform(), avoid = [];
    if (gunPos) avoid.push({ x: (T.a * gunPos.x + T.e) / dpr, y: (T.d * gunPos.y + T.f) / dpr });
    if (aim.finger) avoid.push(aim.finger);
    const spots = [{ x: W - box.w - pad, y: pad }, zoomed() ? { x: pad, y: H - box.h - pad } : { x: pad, y: pad }];
    const near = sp => avoid.some(q => q.x > sp.x - 30 && q.x < sp.x + box.w + 30 && q.y > sp.y - 30 && q.y < sp.y + box.h + 30);
    const want = near(spots[0]) && !near(spots[1]) ? spots[1] : spots[0];
    if (preview.x < 0) { preview.x = want.x; preview.y = want.y; }
    else { const f = Math.min(1, dt * 10); preview.x += (want.x - preview.x) * f; preview.y += (want.y - preview.y) * f; }
    if (pv.S !== S) { pv.S = S; pv.dirty = true; }
    if ((pv.dirty || yarnDirty) && now - pv.at >= 250) { pv.at = now; pv.dirty = false; paintPreview(S, box); }
    const x = preview.x, y = preview.y, m = 12;
    ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = preview.a;
    if (pv.cv.width) ctx.drawImage(pv.cv, x - m, y - m, box.w + m * 2, box.h + m * 2);
    ctx.restore();
  }
  // 작은 장에 창 전체(그림자·바탕·앞면·이름)를 그림. 앞면 한 장이 낡았으면 여기서만 다시 그림
  function paintPreview(S, box) {
    const layer = yarnLayer(), m = 12, c = pv.cv, s = dpr;
    c.width = Math.ceil((box.w + m * 2) * s); c.height = Math.ceil((box.h + m * 2) * s);
    const g = c.getContext('2d');
    g.setTransform(s, 0, 0, s, m * s, m * s);
    g.shadowColor = 'rgba(46, 41, 36, .3)'; g.shadowBlur = 8; g.shadowOffsetY = 2;
    g.fillStyle = '#f6f1e6'; g.beginPath(); g.roundRect(0, 0, box.w, box.h, 10); g.fill();
    g.shadowColor = 'transparent';
    g.save(); g.beginPath(); g.roundRect(4, 4, S, S, 7); g.clip();
    drawFabric(g, 4, 4, S, S, S / boardN());
    if (layer.width) g.drawImage(layer, 4, 4, S, S);
    g.restore();
    g.font = '700 11px "Noto Sans KR", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#3a342e'; g.fillText('앞면 미리보기', box.w / 2, S + 15);
  }
  /* ----- 영역 채우기 ----- */
  // job: { g, s, cells(Set), rows, row, d, speed }. 손을 떼면 그 자리에서 멈추고, 같은 곳을 누르면 이어서
  function pauseFill() {
    if (holding) { holding = false; gunSound.stop(); }
    if (live && job) { if (live.p.length < 4) { state.strokes.pop(); bumpStrokes(); } else finishBack(live); live = null; }
    gunPos = null;
  }
  function startFill(cm) {
    const N = boardN(), i = Math.floor(cm.x), j = Math.floor(cm.y), n = j * N + i;
    if (job && job.s === cur && job.cells.has(n) && job.row < job.rows.length) return true;   // 이어서
    const grid = computeGrid(), r = findRegion(cm.x, cm.y, grid);
    if (r.outside) return false;
    if (r.yarn) { buzz([8, 30, 8]); show('이미 털이 있는 곳이에요. 선 안쪽 빈 곳을 꾹 눌러요'); return false; }
    if (r.gaps) {
      blinkCells = r.gaps; blink = 2.4; buzz([20, 60, 20]); tone(300, 240, 0.2, 0.15, 'triangle');
      show('테두리가 이어지지 않았어요. 반짝이는 틈을 선 쏘기로 이어 주세요');
      return false;
    }
    const rows = fillRows(r.cells, grid);
    if (!rows.length) return false;
    const total = rows.reduce((a, q) => a + Math.abs(q[2] - q[0]), 0);
    const g = state.strokes.reduce((m, st) => Math.max(m, Number.isInteger(st.g) ? st.g + 1 : 0), 0);
    job = { g, s: cur, cells: new Set(r.cells), rows, row: 0, d: 0, speed: total / clamp(total / 12, 2, 4) };   // 2~4초
    remember(g);
    kept = { shave: state.shave, cut: state.cut, outer: state.outer };
    state.shave = null; state.cut = null; state.outer = null;
    return true;
  }
  // 건을 dist(cm)만큼 앞으로. 줄 끝에 닿으면 다음 줄로 (1cm마다 점, 살짝 삐뚤게)
  function advanceFill(dist) {
    while (dist > 0 && job.row < job.rows.length) {
      const [x0, y, x1] = job.rows[job.row], L = Math.abs(x1 - x0), dir = Math.sign(x1 - x0) || 1;
      if (!live) {
        live = { s: job.s, p: [], g: job.g }; state.strokes.push(live);
        addPoint({ x: x0 + job.d * dir, y }, true);
      }
      const step = Math.min(dist, L - job.d, 1);
      job.d += step; dist -= step;
      const wob = job.d < L ? (seeded((job.row * 131 + Math.round(job.d * 10)) | 0)() - 0.5) * 0.08 : 0;
      addPoint({ x: x0 + job.d * dir, y: y + wob }, true);
      gunPos = { x: geo.ox + (x0 + job.d * dir) * geo.k, y: geo.oy + (y + wob) * geo.k };
      if (job.d >= L - 1e-6) {
        if (live.p.length < 4) { state.strokes.pop(); bumpStrokes(); } else finishBack(live);
        live = null; job.row++; job.d = 0;
      }
    }
    if (job.row >= job.rows.length) {   // 다 채움
      holding = false; gunSound.stop(); gunPos = null; job = null; saveSoon();
      chime([523, 659]); show('다 채웠어요! 다른 곳도 꾹 눌러 채울 수 있어요');
    }
  }
  return {
    enter() { ensureGuide(); startSlots(); cur = clamp(cur, 0, state.slots.length - 1); warned = false; phase = 'shoot'; flipT = -1; undoList = []; pv.dirty = true; show(); },
    leave() { pauseFill(); job = null; gunSound.stop(); saveDraft(); },
    aim() { return phase === 'shoot' && flipT < 0; },   // 건 끝 띄우기·손떨림 보정 (aim.js)
    back() { return phase === 'shoot' && flipT < 0; },  // 뒷면: 손가락 자리를 좌우 뒤집어 받음 (zoom.js)
    down(e, p) {
      if (live || holding || phase !== 'shoot' || flipT >= 0) return;
      if (tool === 'fill') {
        if (!startFill(toCm(p))) return;
        holding = true; overYarn = false; before = ownMap().slice(); holdSave(); gunSound.start(); gunSound.speed(0.75); buzz(20);
        if (job) show('드르륵… 손을 떼면 멈추고, 다시 누르면 이어서 채워요');
        return;
      }
      job = null;   // 선을 새로 쏘면 멈춰 둔 채우기는 끝
      kept = { shave: state.shave, cut: state.cut, outer: state.outer };   // 두 손가락으로 바뀌면 되돌릴 것
      if (tool === 'pull') live = { x: 1, p: [], w: PULL_W[pullSize] };
      else { live = { s: cur, p: [] }; if (tool === 'wide') live.w = WIDE_W; }
      state.strokes.push(live); state.shave = null; state.cut = null; state.outer = null;   // 털이 바뀌면 길이 조절과 오리기는 다시
      bumpStrokes(); holdSave();
      gunPos = p; last = p; lastT = performance.now(); pulled = 0; overYarn = false; before = ownMap().slice();
      if (tool !== 'pull') { gunSound.start(); buzz(20); }
      addPoint(toCm(p));
    },
    move(e, p) {
      if (!live || holding) return;
      gunPos = p;
      const now = performance.now(), v = clamp(Math.hypot(p.x - last.x, p.y - last.y) / Math.max(1, now - lastT) / 1.2, 0, 1);
      last = p; lastT = now;
      gunSound.speed(v);
      if (addPoint(toCm(p)) && !isPull(live) && !overYarn && now > buzzAt) { buzz(12); buzzAt = now + 90; }
    },
    up() {
      if (holding) { pauseFill(); saveSoon(); if (job) show('멈췄어요. 같은 곳을 다시 꾹 누르면 이어서 채워요'); return; }
      if (!live) return;
      if (isPull(live)) {
        const any = pulled > 0;
        if (!any) { state.strokes.pop(); bumpStrokes(); if (kept) Object.assign(state, kept); }
        else { remember(live); yarnDirty = true; }   // 뽑은 자리 둘레 털 퍼짐까지 앞면을 한 번 다시 그림
        live = null; gunPos = null; saveSoon();
        show(any ? '실을 쭉 뽑았어요. 뽑은 자리는 다시 쏠 수 있어요' : '여기는 뽑을 실이 없어요. 실이 박힌 곳을 문질러요');
        return;
      }
      if (live.p.length < 2) { state.strokes.pop(); bumpStrokes(); }
      else { remember(live); finishBack(live); }   // 줄 끝 둥근 부분까지: 이 줄이 차지한 칸만 뒷면을 다시 그림 (전체는 안 그림)
      live = null; gunPos = null; gunSound.stop(); saveSoon(); show();
    },
    cancel() {   // 두 번째 손가락이 닿음: 방금 쏜 한 줄은 없던 일로 (채우기는 멈추기만)
      if (holding) { pauseFill(); return; }
      if (!live) return;
      if (state.strokes[state.strokes.length - 1] === live) { state.strokes.pop(); bumpStrokes(); }
      if (kept) Object.assign(state, kept);
      live = null; gunPos = null; kept = null; gunSound.stop(); yarnDirty = backDirty = true;
    },
    draw(dt) {
      // 뒷면(쏘는 쪽)은 좌우를 뒤집어 그림: 비친 사진·스케치·실땀이 모두 거울처럼. 앞면은 원래 방향
      const backFace = () => { drawBoard({ photo: 0.3, simple: 0.35 }); drawSketch(0.45); ctx.drawImage(backLayer(), geo.ox, geo.oy, geo.B, geo.B); drawHoleMark(); };
      const back = () => withBack(backFace);
      const front = () => { drawBoard({}); ctx.drawImage(yarnLayer(), geo.ox, geo.oy, geo.B, geo.B); drawHoleMark(); };
      if (flipT >= 0) {   // 원단 뒤집는 중
        flipT = Math.min(1, flipT + dt * 1.4);
        ctx.clearRect(0, 0, W, H);
        flipDraw(flipT, phase === 'shoot' ? back : front, phase === 'shoot' ? front : back, phase === 'shoot');
        if (flipT >= 1) { flipT = -1; const f = flipEnd; flipEnd = null; if (f) f(); }
        return;
      }
      if (phase === 'front') { front(); return; }
      if (holding && job) {
        const rowBefore = job.row;
        advanceFill(job.speed * Math.min(dt, 0.05));
        if (job && job.row !== rowBefore && !overYarn && performance.now() > buzzAt) { buzz(10); buzzAt = performance.now() + 120; }
      }
      withBack(() => {   // 쏘는 중: 손가락 자리도 뒤집어 받으므로(zoom.js) 건·실 뽑기 그림도 같은 뒤집힌 화면에
        backFace();
        const { k, ox, oy } = geo, N = boardN();
        if (gunPos && !holding && tool !== 'fill') {   // 손가락 밑: 지금 도구로 쏴지는 폭
          ctx.save(); ctx.fillStyle = 'rgba(255, 255, 255, .28)'; ctx.strokeStyle = 'rgba(60, 50, 40, .55)'; ctx.lineWidth = 1.5 * zu();
          const r = (tool === 'wide' ? WIDE_W : tool === 'pull' ? PULL_W[pullSize] : LINE_W) / 2 * k;
          ctx.beginPath(); ctx.arc(gunPos.x, gunPos.y, r, 0, TAU); ctx.fill(); ctx.stroke(); ctx.restore();
        }
        if (blink > 0 && blinkCells) {
          blink -= dt;
          if (Math.sin(blink * 14) > 0) {
            ctx.fillStyle = 'rgba(200, 60, 50, .45)';
            for (const n of blinkCells) ctx.fillRect(ox + (n % N) * k, oy + Math.floor(n / N) * k, k, k);
          }
        }
        if (strands.length) drawStrands(dt);
        if (gunPos && tool === 'pull' && live) upright(gunPos.x, () => drawTongs(gunPos));
        else if (gunPos) upright(gunPos.x, () => drawGun(ctx, gunPos.x, gunPos.y, {   // 손가락 위 터프팅 건 (tuft/gun.js). 바늘 끝 = 쏘는 자리, 건은 뒤집지 않음
          scale: zu(), time, firing: !!live || holding, yarn: YARN[state.slots[cur]].hex, faded: !aimLifted() && !holding
        }));
        if (dt > 0) drawPreview(dt);   // (작은 지도 찍을 때는 dt 0이라 안 그림)
        if (swap > 0) {         // 실 갈아 끼우기 (화면 오른쪽 위, 확대와 상관없이)
          swap = Math.max(0, swap - dt * 1.6);
          ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          const hex = YARN[state.slots[cur]].hex, r = 26 + (1 - swap) * 6;
          ctx.globalAlpha = Math.min(1, swap * 2);
          ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.arc(W - 44, 44, r + 8, 0, TAU); ctx.fill();
          ctx.fillStyle = hex; ctx.beginPath(); ctx.arc(W - 44, 44, r, 0, TAU); ctx.fill();
          ctx.strokeStyle = shade(hex, -0.3); ctx.lineWidth = 2;
          for (let t = 0; t < 4; t++) { ctx.beginPath(); ctx.arc(W - 44, 44, r * (0.3 + t * 0.2), swap * 8 + t, swap * 8 + t + 2.4); ctx.stroke(); }
          ctx.restore();
        }
      });
    }
  };
})();

/* ===== 9. 마감 (자리만) ===== */
/* ===== 10. 완성·주문 ===== */
const doneStep = {
  enter() { this.render(); this.panel(); },
  render() {
    const art = renderProduct(Math.ceil(Math.min(W, H) * dpr));
    this.scene = document.createElement('canvas');
    this.scene.width = canvas.width; this.scene.height = canvas.height;
    drawRoom(this.scene.getContext('2d'), canvas.width, canvas.height, state.room, art);
  },
  panel(note) {
    const tabs = el('div', { class: 'chips', role: 'group', 'aria-label': '걸어 볼 곳' },
      ...ROOMS.map((name, i) => el('button', {
        type: 'button', class: 'chip', 'aria-pressed': String(state.room === i),
        on: () => { state.room = i; saveDraft(); tone(600, 700, 0.06, 0.12); this.render(); this.panel(); }
      }, name)));
    const list = el('dl', { class: 'bill' });
    for (const p of priceParts()) list.append(el('dt', {}, p.label), el('dd', {}, won(p.value)));
    list.append(el('dt', { class: 'total' }, '합계'), el('dd', { class: 'total' }, won(priceTotal())));
    setMsg(note || '새집 벽에 걸어 보았어요');
    setExtra(tabs, list,
      el('p', { class: 'small' }, '손으로 만들어서 화면과 조금 다를 수 있어요.'),
      el('p', { class: 'small' }, '주문 제작 상품이라 제작이 시작되면 취소나 환불이 어려워요.'),
      el('div', { class: 'row' },
        el('button', { type: 'button', class: 'btn light', on: () => saveCanvas(this.scene, 'tufting-wall.png', t => this.panel(t)) }, '이미지로 저장'),
        el('button', { type: 'button', class: 'btn light', on: () => saveCanvas(workOrder(), 'tufting-work-order.png', t => this.panel(t)) }, '작업 지시서 받기')),
      el('button', { type: 'button', class: 'btn light wide', on: restart }, '처음부터 다시 만들기'));
    setActions([{ label: '주문하기 (준비 중)', disabled: true }]);
  },
  draw() { if (this.scene) ctx.drawImage(this.scene, 0, 0, W, H); }
};

const steps = [
  chooseStep,
  fabricStep,
  photoStep,
  sketchStep,
  gunStep,
  punchStep,
  glueStep,
  lengthStep,
  {   // 9. 거울은 오려 내기, 액자는 끼우기
    enter() { (isMirror() ? cutStep : frameStep).enter(); },
    leave() { const s = isMirror() ? cutStep : frameStep; if (s.leave) s.leave(); },
    resize() { (isMirror() ? cutStep : frameStep).resize(); },
    down(e, p) { (isMirror() ? cutStep : frameStep).down(e, p); },
    move(e, p) { (isMirror() ? cutStep : frameStep).move(e, p); },
    up(e, p) { (isMirror() ? cutStep : frameStep).up(e, p); },
    draw(dt) { (isMirror() ? cutStep : frameStep).draw(dt); },
    canZoom() { return isMirror() && cutStep.canZoom(); },   // 거울 오리는 동안만 확대
    aim() { return isMirror() && cutStep.aim(); },           // 거울 오리는 동안만 건 끝 띄우기·손떨림 보정
    cancel() { if (isMirror()) cutStep.cancel(); },
    sharpen() { if (isMirror()) cutStep.sharpen(); }
  },
  doneStep
];

function go(n) {
  const cur = steps[state.step - 1];
  if (cur && cur.leave) cur.leave();
  closeSheet(); setTools();
  if (n === 6 && !punchOn()) n = 7;   // 펀치니들을 꺼 두면 5번 다음 바로 7번 본드로
  state.step = clamp(n, 1, steps.length);
  if (state.step > 1 && !state.product) state.step = 1;
  resetZoom();   // 단계가 바뀌면 전체 보기로
  $('stepName').textContent = STEP_NAMES[state.step - 1];
  $('stepNo').textContent = stepLabel(state.step);
  layout();
  steps[state.step - 1].enter();
  saveDraft();
  $('work').scrollTop = 0;
}
function restart() {
  clearDraft(); state = freshState(); bumpStrokes(); photoImg = null; yarnDirty = backDirty = true;
  steps.forEach(s => { s.art = null; s.scene = null; });
  go(1);
}
