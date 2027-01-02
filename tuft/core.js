'use strict';
/* ===== 공통: 상태, 작업판 크기, 임시 저장, 소리와 진동, 화면 틀 ===== */
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;
const won = n => n.toLocaleString('ko-KR') + '원';
const YARN = CONFIG.yarns;

const STEP_NAMES = ['만들 것 고르기', '원단 걸기', '사진 넣기', '스케치', '터프팅 건',
  '펀치니들', '본드 바르기', '길이 조절', '마감하기', '완성·주문'];

// 6번 펀치니들 단계를 쓰는지 (tuft/config.js의 features.punch)
const punchOn = () => !!(CONFIG.features && CONFIG.features.punch === true);
// 손님에게 보이는 단계 번호: 꺼진 단계는 빼고 순서대로 (속 번호 state.step은 1~10 그대로)
const shownSteps = () => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter(n => n !== 6 || punchOn());
const stepLabel = n => { const list = shownSteps(), i = list.indexOf(n); return `${i < 0 ? list.filter(m => m < n).length : i + 1}/${list.length}`; };

function freshState() {
  return {
    v: 3, step: 1, product: null,
    hole: CONFIG.products.mirror.holeStart,   // 거울: 보일 거울(가운데 구멍) 지름(cm)
    slots: [],          // 실 색(YARN 번호 0~11), 최대 5개
    strokes: [],        // { s: 실 칸 번호, p: [x, y, x, y, ...] } 단위 cm
    guide: null,        // 사진에서 만든 색 덩어리: 칸마다 YARN 번호 문자('a'~'l') 또는 '.'
    guideColors: 3,     // 사진에서 뽑을 색 수
    guideShow: false,   // 단순화 미리보기 켜짐 (3·4·5단계)
    guideDetail: 0.5,   // 단순화 정도: 0 단순하게 ~ 1 자세하게
    crop: null,         // 주인공만 오리기: 사진 기준 0~1 좌표 [u, v, ...], 없으면 안 자름
    photo: { x: 0, y: 0, w: 0 },   // 사진 가운데 위치와 폭(cm)
    hasPhoto: false, punch: false, room: 0,
    mirrorTip: false,   // 3단계 "사진을 좌우로 뒤집어 비춰요" 안내를 이미 봤음
    sketchTip: false,   // 4단계 "뒷면에 그린 그림은 앞면에서 좌우가 바뀌어요" 안내를 이미 봤음
    shave: null,        // 길이 조절: 칸마다 '1'이면 짧게 밀기, '0'이면 길게 남기기
    sketch: [],         // 4단계 연필 선: [x, y, x, y, ...] 단위 cm (쏠 때 보는 안내선, 실물에는 영향 없음)
    dots: [],           // 펀치니들 고리: [x, y, 실 번호, 묶음 번호]
    cut: null,          // 거울 가운데 구멍: 1도마다 가운데에서 잰 반지름(cm) 360개, 없으면 아직 안 오림
    outer: null         // 거울 바깥 둘레: 같은 방식 360개, 없으면 아직 안 오림
  };
}
let state = freshState();
let photoImg = null;    // 올린 사진(줄인 것). 서버로 보내지 않음

/* ===== 작업판: 칸 1개 = 1cm ===== */
const product = () => CONFIG.products[state.product || 'frame'];
const boardN = () => product().board;
const isMirror = () => state.product === 'mirror';
function cellR(i, j) {                 // 칸 가운데에서 판 가운데까지 거리(cm)
  const c = boardN() / 2;
  return Math.hypot(i + 0.5 - c, j + 0.5 - c);
}
// 거울: 고른 구멍 크기, 구멍이 될 수 있는 반지름 범위
const holeLimits = () => {
  const m = CONFIG.products.mirror;
  return { min: m.holeMin, max: Math.min(m.holeMax, m.glass - m.rim * 2) };
};
const holeR = () => clamp(state.hole, holeLimits().min, holeLimits().max) / 2;
const glassR = () => CONFIG.products.mirror.glass / 2;                                  // 거울 반지름 15cm
const areaR = () => CONFIG.products.mirror.maxWidth / 2;                                // 털을 쏠 수 있는 원 = 바깥 둘레 최대
const outerMinR = () => glassR() + CONFIG.products.mirror.edgeGap;                      // 바깥 둘레 최소 (거울 + 1cm)
const fillR = () => glassR() + CONFIG.products.mirror.fillPad;                          // 꼭 채울 바깥 끝
function inArea(i, j) {                // 털을 쏠 수 있는 칸 (거울: 지름 45cm 원 안)
  if (!isMirror()) return true;
  return cellR(i, j) < areaR() + 0.3;   // 둘레에 걸친 칸도 대부분 원 안이면 쏨
}
function mustFill(i, j) {              // 꼭 채워야 하는 칸: 점선 바로 안쪽(손으로 오릴 폭)부터 거울 바깥 1.5cm까지
  if (!isMirror()) return true;
  const r = cellR(i, j);
  return r >= holeR() - product().wobble && r < fillR();
}
// 영역 밖으로 0.5cm 넘게 나간 점만 살짝 당김 (손으로 쏜 삐뚤거림은 그대로)
function softClamp(x, y) {
  const N = boardN(), slack = 0.5;
  if (!isMirror()) return { x: clamp(x, -slack, N + slack), y: clamp(y, -slack, N + slack) };
  const c = N / 2, dx = x - c, dy = y - c, r = Math.hypot(dx, dy) || 0.001;
  const r2 = Math.min(r, areaR() + slack);
  return { x: c + dx / r * r2, y: c + dy / r * r2 };
}

/* ===== 실이 자리 잡은 곳: 0.25cm 칸마다 누가 차지했는지 =====
   실제 터프팅처럼 이미 실이 박힌 곳에는 다시 박히지 않음. 획을 처음부터 순서대로 다시 계산하므로 따로 저장하지 않음
   - 쏜 획 { s, p, w?, g? }: 폭 안의 빈 칸만 차지 (s가 -1이면 다 뽑혀 빠진 색: 자리만 차지하고 그리지 않음)
   - 뽑은 획 { x: 1, p, w }: 폭 안의 칸을 비움 */
const LINE_W = 0.8, WIDE_W = 3;          // 선 쏘기, 넓게 쏘기 폭(cm)
const PULL_W = { tongs: 1.2, tweezers: 0.4 };   // 실 뽑기: 집게, 핀셋 폭(cm)
const SUB = 4;                            // 1cm를 4칸으로 (0.25cm)
const GHOST = -2;                         // s가 -1인 획이 차지한 칸
const strokeW = st => st.w || LINE_W;
const isPull = st => st.x === 1;
const markR = st => strokeW(st) / 2 + 0.15;   // 끊긴 실 끝 찾기에서 쓰는 반지름
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
  const t = L ? clamp(((px - ax) * dx + (py - ay) * dy) / L, 0, 1) : 0;
  return Math.hypot(px - ax - dx * t, py - ay - dy * t);
}
// 획의 점 idx → idx+1 구간(점이 하나면 그 점)을 칸에 반영. 새로 바뀐 칸 [번호, 전 값, ...]을 돌려줌
function claimSegment(own, st, idx) {
  const N = boardN(), M = N * SUB, p = st.p;
  // 쏜 획은 털 고리가 닿는 곳(폭/2)보다 0.1cm 안쪽까지만 차지: 고리가 자기 칸을 빈틈 없이 덮고 옆 칸과 살짝 맞물림
  const R = isPull(st) ? strokeW(st) / 2 : strokeW(st) / 2 - 0.1;
  const ax = p[idx * 2], ay = p[idx * 2 + 1], bx = p[idx * 2 + 2] ?? ax, by = p[idx * 2 + 3] ?? ay;
  if (!Number.isFinite(ax)) return [];
  const val = isPull(st) ? -1 : (st.s >= 0 ? st.s : GHOST), out = [];
  const u0 = Math.max(0, Math.floor((Math.min(ax, bx) - R) * SUB)), u1 = Math.min(M - 1, Math.floor((Math.max(ax, bx) + R) * SUB));
  const v0 = Math.max(0, Math.floor((Math.min(ay, by) - R) * SUB)), v1 = Math.min(M - 1, Math.floor((Math.max(ay, by) + R) * SUB));
  for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) {
    const n = v * M + u, was = own[n];
    if (isPull(st) ? was === -1 : was !== -1) continue;
    if (!inArea(Math.floor(u / SUB), Math.floor(v / SUB))) continue;
    if (segDist((u + 0.5) / SUB, (v + 0.5) / SUB, ax, ay, bx, by) > R) continue;
    own[n] = val; out.push(n, was);
  }
  return out;
}
function claimStroke(own, st) {
  const n = st.p.length / 2;
  for (let i = 0; i < Math.max(1, n - 1); i++) claimSegment(own, st, i);
}
// 획이 바뀌었는지 알아보는 값: 획을 바꾸는 곳마다 bumpStrokes()로 번호를 올림
// (예전에는 점을 전부 훑어서 만들었는데, 원단이 가득 차면 점 하나 찍을 때마다 몇 ms씩 걸려 렉의 주원인이었음)
// 안전장치로 획 수·마지막 획 점 수도 같이 봄 → 번호를 빠뜨린 곳이 있어도 점을 더하거나 줄을 빼면 바로 알아챔
let strokesRev = 0;
function bumpStrokes() { strokesRev++; }
function strokesKey() {
  const a = state.strokes, last = a[a.length - 1];
  return `${boardN()}|${a.length}|${last ? last.p.length : 0}|${strokesRev}`;
}
const ownCache = { key: '', own: null, grid: null, arr: null };
function ownMap() {
  const key = strokesKey();
  if (ownCache.key !== key || ownCache.arr !== state.strokes || !ownCache.own) {
    const M = boardN() * SUB, own = new Int8Array(M * M).fill(-1);
    for (const st of state.strokes) claimStroke(own, st);
    ownCache.own = own; ownCache.grid = null; ownCache.key = key; ownCache.arr = state.strokes;
  }
  return ownCache.own;
}
// 쏘는 중: 점을 더하기 전에 받아 둔 칸(own)에 방금 더한 구간만 반영하고 기억 값을 맞춤
function claimLive(own, st, idx) {
  const out = claimSegment(own, st, idx);
  bumpStrokes();
  ownCache.own = own; ownCache.grid = null; ownCache.key = strokesKey(); ownCache.arr = state.strokes;
  return out;
}
/* ----- 1cm 칸 기록: 0.25cm 칸 16개 중 4개 이상을 같은 색이 차지하면 그 색 ----- */
function computeGrid() {
  const own = ownMap();
  if (ownCache.grid) return ownCache.grid.slice();
  const N = boardN(), M = N * SUB, grid = new Int8Array(N * N).fill(-1), cnt = new Uint8Array(CONFIG.maxColors);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    cnt.fill(0);
    for (let v = j * SUB; v < j * SUB + SUB; v++) for (let u = i * SUB; u < i * SUB + SUB; u++) {
      const c = own[v * M + u]; if (c >= 0) cnt[c]++;
    }
    let best = -1, bc = 3;
    for (let c = 0; c < cnt.length; c++) if (cnt[c] > bc) { bc = cnt[c]; best = c; }
    grid[j * N + i] = best;
  }
  ownCache.grid = grid;
  return grid.slice();
}
/* ===== 가격 ===== */
function priceParts() {
  const P = CONFIG.price, extra = Math.max(0, state.slots.length - CONFIG.baseColors);
  const parts = [{ label: product().name, value: P[state.product || 'frame'] }];
  if (extra) parts.push({ label: `실 색 추가 ${extra}개`, value: extra * P.extraColor });
  if (state.punch && punchOn()) parts.push({ label: '펀치니들 포인트', value: P.punch });
  return parts;
}
const priceTotal = () => priceParts().reduce((a, p) => a + p.value, 0);

/* ===== 임시 저장 (이 브라우저에만) ===== */
const DRAFT = 'tuft-draft', PHOTO = 'tuft-photo';
let saveNote = '';
let saveTimer = 0;
function saveDraft() {
  if (saveTimer) { clearTimeout(saveTimer); saveTimer = 0; }
  try { localStorage.setItem(DRAFT, JSON.stringify(state)); } catch (e) { saveNote = '저장 공간이 부족해서 임시 저장을 못 했어요'; }
}
// 쏘는 중에는 손을 떼고 1초 동안 가만히 있으면 한 번만 저장 (다시 누르면 미룸). 단계를 넘기거나 나갈 때는 바로 저장
function saveSoon() { if (saveTimer) clearTimeout(saveTimer); saveTimer = setTimeout(saveDraft, 1000); }
function holdSave() { if (saveTimer) { clearTimeout(saveTimer); saveTimer = -1; } }   // 누르는 동안: 기다리던 저장은 뗀 뒤로
function saveNow() { if (saveTimer) saveDraft(); }
window.addEventListener('pagehide', saveNow);
document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });
function savePhoto(dataUrl) {
  try { localStorage.setItem(PHOTO, dataUrl); return true; }
  catch (e) { try { localStorage.removeItem(PHOTO); } catch (e2) { /* 무시 */ } return false; }
}
function loadDraft() {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT) || 'null');
    if (!d || !CONFIG.products[d.product]) return null;
    if (d.v !== 3 && d.v !== 2 && !(d.v === 1 && d.product === 'frame')) return null;   // 예전 거울(20cm)은 작업판 크기가 달라 못 이어 함
    // 30cm 원단 거울(v2)은 45cm 원단 가운데로 옮김: 좌표를 7.5cm씩 밀고, 칸으로 기록한 밑그림·길이 조절은 다시
    const move = d.v === 2 && d.product === 'mirror' ? (CONFIG.products.mirror.board - 30) / 2 : 0;
    const shift = a => move ? a.map(v => +(v + move).toFixed(2)) : a;
    const s = freshState();
    s.step = clamp(d.step | 0, 1, 10); s.product = d.product;
    const hl = holeLimits();
    if (Number.isFinite(d.hole)) s.hole = clamp(Math.round(d.hole), hl.min, hl.max);
    s.slots = (Array.isArray(d.slots) ? d.slots : []).filter(n => Number.isInteger(n) && YARN[n]).slice(0, CONFIG.maxColors);
    s.strokes = (Array.isArray(d.strokes) ? d.strokes : [])
      .filter(st => st && Array.isArray(st.p) && st.p.every(Number.isFinite) &&
        (st.x === 1 || (Number.isInteger(st.s) && st.s >= -1 && st.s < s.slots.length)))
      .map(st => {
        const o = st.x === 1 ? { x: 1, p: shift(st.p) } : { s: st.s, p: shift(st.p) };
        if (Number.isFinite(st.w) && st.w >= 0.5 && st.w <= 4) o.w = st.w;   // 넓게 쏘기 폭
        if (Number.isInteger(st.g)) o.g = st.g;                              // 영역 채우기 묶음
        return o;
      });
    const N = CONFIG.products[d.product].board;
    s.guide = !move && typeof d.guide === 'string' && d.guide.length === N * N && /^[a-l.]+$/.test(d.guide) ? d.guide : null;
    s.guideColors = clamp(d.guideColors | 0 || 3, 1, CONFIG.maxColors);
    s.guideShow = d.guideShow === true;
    s.guideDetail = Number.isFinite(d.guideDetail) ? clamp(d.guideDetail, 0, 1) : 0.5;
    s.crop = Array.isArray(d.crop) && d.crop.length >= 6 && d.crop.length <= 400 && d.crop.length % 2 === 0 && d.crop.every(Number.isFinite) ? d.crop : null;
    const ph = d.photo || {};
    s.photo = { x: (+ph.x || 0) + move, y: (+ph.y || 0) + move, w: +ph.w || 0 };
    s.shave = !move && typeof d.shave === 'string' && d.shave.length === N * N && /^[01]+$/.test(d.shave) ? d.shave : null;
    s.cut = Array.isArray(d.cut) && d.cut.length === 360 && d.cut.every(Number.isFinite) ? d.cut.map(r => clamp(r, holeLimits().min / 2, holeLimits().max / 2)) : null;
    const outerOk = Array.isArray(d.outer) && d.outer.length === 360 && d.outer.every(Number.isFinite);
    s.outer = !move && outerOk ? d.outer.map(r => clamp(r, outerMinR(), areaR())) : null;
    s.dots = (Array.isArray(d.dots) ? d.dots : []).filter(t => Array.isArray(t) && t.length === 4 && t.every(Number.isFinite) && YARN[t[2]]).slice(0, 600)
      .map(t => [t[0] + move, t[1] + move, t[2], t[3]]);
    // 예전 자동 밑그림 선(sketchAuto)은 버리고, 직접 그린 선만 이어 씀
    s.sketch = (d.sketchAuto === true ? [] : Array.isArray(d.sketch) ? d.sketch : []).filter(t => Array.isArray(t) && t.length >= 4 && t.length % 2 === 0 && t.every(Number.isFinite)).slice(0, 300).map(shift);
    if (move && s.step > 9) s.step = 9;   // 바깥 둘레를 아직 안 오렸으니 마감부터
    if (!punchOn()) s.dots = [];   // 펀치니들을 꺼 두면 예전에 찍은 고리도 쓰지 않음
    s.hasPhoto = !!d.hasPhoto; s.punch = s.dots.length > 0; s.room = clamp(d.room | 0, 0, 2);
    s.mirrorTip = d.mirrorTip === true;
    s.sketchTip = d.sketchTip === true;
    bumpStrokes();
    return s;
  } catch (e) { return null; }
}
function clearDraft() {
  try { localStorage.removeItem(DRAFT); localStorage.removeItem(PHOTO); } catch (e) { /* 무시 */ }
}
function loadPhoto() {
  return new Promise(done => {
    let url = null;
    try { url = localStorage.getItem(PHOTO); } catch (e) { url = null; }
    if (!url || !url.startsWith('data:image/')) return done(null);
    const img = new Image();
    img.onload = () => done(img); img.onerror = () => done(null);
    img.src = url;
  });
}

/* ===== 소리와 진동 ===== */
let audio = null, soundOn = true;
try { soundOn = localStorage.getItem('tuft-sound') !== 'off'; } catch (e) { soundOn = true; }
function wakeAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!audio && AC) audio = new AC();
  if (audio && audio.state !== 'running') audio.resume().catch(() => {});
}
function tone(from, to, len, vol, type = 'sine', delay = 0) {
  if (!audio || !soundOn) return;
  const t = audio.currentTime + delay, o = audio.createOscillator(), g = audio.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(audio.destination);
  o.start(t); o.stop(t + len + 0.02);
}
const chime = notes => notes.forEach((f, i) => tone(f, f, 0.35, 0.13, 'sine', 0.05 + i * 0.07));
const buzz = ms => {   // 한 번이라도 누른 뒤에만 (브라우저가 막음)
  if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(ms);
};
const clickSound = () => { tone(2400, 900, 0.03, 0.3, 'square'); tone(180, 90, 0.08, 0.35, 'triangle', 0.01); };

// 터프팅 건 "드르륵": 톱니파를 빠르게 끊어서 냄. speed(0~1)에 따라 높낮이가 바뀜
const gunSound = (() => {
  let osc = null, lfo = null, amp = null, out = null, muted = false, lastV = 0.5;
  return {
    start() {
      muted = false;
      if (!audio || !soundOn || osc) return;
      const t = audio.currentTime;
      osc = audio.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = 80;
      amp = audio.createGain(); amp.gain.value = 0;
      lfo = audio.createOscillator(); lfo.type = 'square'; lfo.frequency.value = 26;
      const depth = audio.createGain(); depth.gain.value = 0.5;
      out = audio.createGain(); out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(0.16, t + 0.03);
      const lp = audio.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
      lfo.connect(depth).connect(amp.gain); amp.gain.value = 0.5;
      osc.connect(amp).connect(lp).connect(out).connect(audio.destination);
      osc.start(t); lfo.start(t);
    },
    speed(v) {
      if (!osc) return;
      const t = audio.currentTime;
      lastV = v;
      osc.frequency.setTargetAtTime(70 + v * 70, t, 0.05);
      lfo.frequency.setTargetAtTime(20 + v * 22, t, 0.05);
      out.gain.setTargetAtTime(muted ? 0.0001 : 0.05 + v * 0.14, t, muted ? 0.015 : 0.05);
    },
    // 이미 실이 있는 곳을 지나는 동안 잠깐 소리를 끔
    mute(on) {
      if (muted === on) return;
      muted = on;
      if (osc) out.gain.setTargetAtTime(on ? 0.0001 : 0.05 + lastV * 0.14, audio.currentTime, 0.015);
    },
    stop() {
      if (!osc) return;
      const t = audio.currentTime;
      out.gain.setTargetAtTime(0.0001, t, 0.03);
      osc.stop(t + 0.15); lfo.stop(t + 0.15);
      osc = lfo = amp = out = null;
    }
  };
})();

/* ===== 화면 틀: 안내 글, 버튼 ===== */
function setMsg(text) { $('msg').textContent = text; }
function setExtra(...nodes) { $('extra').replaceChildren(...nodes.filter(Boolean)); }
// 도구 버튼: 안내 글이 길어도 늘 보이게 아래 버튼 바로 위에 따로 둠
function setTools(...nodes) { $('tools').replaceChildren(...nodes.filter(Boolean)); }
function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'on') n.addEventListener('click', v);
    else if (k === 'class') n.className = v;
    else if (k in n && k !== 'style') n[k] = v;
    else n.setAttribute(k, v);
  }
  n.append(...kids.filter(k => k !== null && k !== undefined));
  return n;
}
// list: [{ label, on, kind: 'main' | 'light', disabled }]
function setActions(list) {
  $('actions').replaceChildren(...list.map(a => el('button', {
    type: 'button', class: 'btn ' + (a.kind || 'main'), disabled: !!a.disabled, on: a.on
  }, a.label)));
}
// 아래에서 올라오는 판: 팔레트, 이어서 하기 등
function openSheet(title, ...nodes) {
  $('sheetTitle').textContent = title;
  $('sheetBody').replaceChildren(...nodes);
  $('sheet').hidden = false;
}
const closeSheet = () => { $('sheet').hidden = true; };

/* ===== 그림 저장: 공유 창이나 내려받기 ===== */
async function saveCanvas(cv, name, say) {
  try {
    const blob = await new Promise(done => cv.toBlob(done, 'image/png'));
    if (!blob) throw new Error('no image');
    const file = new File([blob], name, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; }
      catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    say('저장했어요');
  } catch (e) { say('저장하지 못했어요. 다시 눌러 주세요'); }
}

// 같은 값이면 늘 같은 결과가 나오는 난수 (털 모양이 다시 그려도 똑같게)
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shade(hex, k) {   // k<0 어둡게, k>0 밝게
  const n = parseInt(hex.slice(1), 16);
  const f = c => Math.round(k < 0 ? c * (1 + k) : c + (255 - c) * k);
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
