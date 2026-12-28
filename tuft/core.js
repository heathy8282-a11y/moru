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

function freshState() {
  return {
    v: 1, step: 1, product: null,
    slots: [],          // 실 색(YARN 번호 0~11), 최대 5개
    strokes: [],        // { s: 실 칸 번호, p: [x, y, x, y, ...] } 단위 cm
    guide: null,        // 사진에서 만든 색 덩어리: 칸마다 YARN 번호 문자('a'~'l') 또는 '.'
    guideColors: 3,     // 사진에서 뽑을 색 수
    photo: { x: 0, y: 0, w: 0 },   // 사진 가운데 위치와 폭(cm)
    hasPhoto: false, punch: false, room: 0,
    shave: null         // 길이 조절: 칸마다 '1'이면 짧게 밀기, '0'이면 길게 남기기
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
function inArea(i, j) {
  if (!isMirror()) return true;
  const r = cellR(i, j), m = product();
  return r >= m.glass / 2 && r < m.maxOuter / 2;
}
function inRim(i, j) {                 // 거울 둘레에 꼭 채워야 하는 칸
  if (!isMirror()) return false;
  const r = cellR(i, j), m = product();
  return r >= m.glass / 2 && r < m.glass / 2 + m.rim;
}
// 영역 밖으로 0.5cm 넘게 나간 점만 살짝 당김 (손으로 쏜 삐뚤거림은 그대로)
function softClamp(x, y) {
  const N = boardN(), slack = 0.5;
  if (!isMirror()) return { x: clamp(x, -slack, N + slack), y: clamp(y, -slack, N + slack) };
  const c = N / 2, m = product(), dx = x - c, dy = y - c, r = Math.hypot(dx, dy) || 0.001;
  const r2 = clamp(r, m.glass / 2 - slack, m.maxOuter / 2 + slack);
  return { x: c + dx / r * r2, y: c + dy / r * r2 };
}

/* ===== 칸 기록: 건이 지나간 칸에 실 칸 번호를 남김 ===== */
const GUN_R = 0.9;      // 건 한 줄이 덮는 반지름(cm)
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
  const t = L ? clamp(((px - ax) * dx + (py - ay) * dy) / L, 0, 1) : 0;
  return Math.hypot(px - ax - dx * t, py - ay - dy * t);
}
function markStroke(grid, st) {
  const N = boardN(), p = st.p;
  for (let k = 0; k < p.length; k += 2) {
    const ax = p[k], ay = p[k + 1], bx = p[k + 2] ?? ax, by = p[k + 3] ?? ay;
    const i0 = Math.max(0, Math.floor(Math.min(ax, bx) - GUN_R)), i1 = Math.min(N - 1, Math.floor(Math.max(ax, bx) + GUN_R));
    const j0 = Math.max(0, Math.floor(Math.min(ay, by) - GUN_R)), j1 = Math.min(N - 1, Math.floor(Math.max(ay, by) + GUN_R));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      if (inArea(i, j) && segDist(i + 0.5, j + 0.5, ax, ay, bx, by) <= GUN_R) grid[j * N + i] = st.s;
    }
  }
}
function computeGrid() {
  const N = boardN(), grid = new Int8Array(N * N).fill(-1);
  for (const st of state.strokes) markStroke(grid, st);
  return grid;
}
// 거울: 가늘거나 뾰족한 바깥 칸(이웃한 칠한 칸이 1개 이하)은 마감할 때 잘림
function trimThin(grid) {
  const N = boardN(), g = grid.slice(), cut = new Uint8Array(N * N);
  if (!isMirror()) return { grid: g, cut, count: 0 };
  let changed = true, count = 0;
  while (changed) {
    changed = false;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const n = j * N + i;
      if (g[n] < 0 || inRim(i, j)) continue;
      let near = 0;
      if (i > 0 && g[n - 1] >= 0) near++;
      if (i < N - 1 && g[n + 1] >= 0) near++;
      if (j > 0 && g[n - N] >= 0) near++;
      if (j < N - 1 && g[n + N] >= 0) near++;
      if (near <= 1) { g[n] = -1; cut[n] = 1; count++; changed = true; }
    }
  }
  return { grid: g, cut, count };
}
function outerSize(grid) {             // 거울 바깥 지름(cm, 대략)
  const N = boardN();
  let r = 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (grid[j * N + i] >= 0) r = Math.max(r, cellR(i, j) + 0.5);
  return Math.min(product().maxOuter || N, Math.round(r * 2));
}

/* ===== 가격 ===== */
function priceParts() {
  const P = CONFIG.price, extra = Math.max(0, state.slots.length - CONFIG.baseColors);
  const parts = [{ label: product().name, value: P[state.product || 'frame'] }];
  if (extra) parts.push({ label: `실 색 추가 ${extra}개`, value: extra * P.extraColor });
  if (state.punch) parts.push({ label: '펀치니들 포인트', value: P.punch });
  return parts;
}
const priceTotal = () => priceParts().reduce((a, p) => a + p.value, 0);

/* ===== 임시 저장 (이 브라우저에만) ===== */
const DRAFT = 'tuft-draft', PHOTO = 'tuft-photo';
let saveNote = '';
function saveDraft() {
  try { localStorage.setItem(DRAFT, JSON.stringify(state)); } catch (e) { saveNote = '저장 공간이 부족해서 임시 저장을 못 했어요'; }
}
function savePhoto(dataUrl) {
  try { localStorage.setItem(PHOTO, dataUrl); return true; }
  catch (e) { try { localStorage.removeItem(PHOTO); } catch (e2) { /* 무시 */ } return false; }
}
function loadDraft() {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT) || 'null');
    if (!d || d.v !== 1 || !CONFIG.products[d.product]) return null;
    const s = freshState();
    s.step = clamp(d.step | 0, 1, 10); s.product = d.product;
    s.slots = (Array.isArray(d.slots) ? d.slots : []).filter(n => Number.isInteger(n) && YARN[n]).slice(0, CONFIG.maxColors);
    s.strokes = (Array.isArray(d.strokes) ? d.strokes : [])
      .filter(st => st && Number.isInteger(st.s) && st.s >= 0 && st.s < s.slots.length && Array.isArray(st.p) && st.p.every(Number.isFinite))
      .map(st => ({ s: st.s, p: st.p }));
    const N = CONFIG.products[d.product].board;
    s.guide = typeof d.guide === 'string' && d.guide.length === N * N && /^[a-l.]+$/.test(d.guide) ? d.guide : null;
    s.guideColors = clamp(d.guideColors | 0 || 3, 1, CONFIG.maxColors);
    const ph = d.photo || {};
    s.photo = { x: +ph.x || 0, y: +ph.y || 0, w: +ph.w || 0 };
    s.shave = typeof d.shave === 'string' && d.shave.length === N * N && /^[01]+$/.test(d.shave) ? d.shave : null;
    s.hasPhoto = !!d.hasPhoto; s.punch = false; s.room = clamp(d.room | 0, 0, 2);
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
  let osc = null, lfo = null, amp = null, out = null;
  return {
    start() {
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
      osc.frequency.setTargetAtTime(70 + v * 70, t, 0.05);
      lfo.frequency.setTargetAtTime(20 + v * 22, t, 0.05);
      out.gain.setTargetAtTime(0.05 + v * 0.14, t, 0.05);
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
