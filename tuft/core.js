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
    shave: null,        // 길이 조절: 칸마다 '1'이면 짧게 밀기, '0'이면 길게 남기기
    sketch: [],         // 4단계 펜 선: [x, y, x, y, ...] 단위 cm (쏠 때 보는 안내선, 실물에는 영향 없음)
    sketchAuto: true,   // 사진에서 자동으로 만든 선 그대로인지 (직접 고치면 false)
    sketchKey: '',      // 자동 선을 어떤 단순화에서 뽑았는지 (바뀌면 다시 뽑음)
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

/* ===== 칸 기록: 건이 지나간 칸에 실 칸 번호를 남김 ===== */
// 실 한 줄은 0.8cm지만 칸은 1cm라서, 칸 가운데가 줄에서 (폭/2 + 0.15)cm 안이면 기록함
// (칸 경계를 따라 쏴도 칸이 꼭 한 줄은 기록되게. 0.8cm 줄이면 0.55)
const LINE_W = 0.8, WIDE_W = 3;   // 선 쏘기, 넓게 쏘기 폭(cm)
const strokeW = st => st.w || LINE_W;
const markR = st => strokeW(st) / 2 + 0.15;
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
  const t = L ? clamp(((px - ax) * dx + (py - ay) * dy) / L, 0, 1) : 0;
  return Math.hypot(px - ax - dx * t, py - ay - dy * t);
}
function markStroke(grid, st) {
  const N = boardN(), p = st.p, GUN_R = markR(st);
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
      .filter(st => st && Number.isInteger(st.s) && st.s >= 0 && st.s < s.slots.length && Array.isArray(st.p) && st.p.every(Number.isFinite))
      .map(st => {
        const o = { s: st.s, p: shift(st.p) };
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
    s.sketch = (Array.isArray(d.sketch) ? d.sketch : []).filter(t => Array.isArray(t) && t.length >= 4 && t.length % 2 === 0 && t.every(Number.isFinite)).slice(0, 300).map(shift);
    s.sketchAuto = d.sketchAuto !== false;
    s.sketchKey = typeof d.sketchKey === 'string' && d.sketchKey.length < 4000 ? d.sketchKey : '';
    if (move && s.step > 9) s.step = 9;   // 바깥 둘레를 아직 안 오렸으니 마감부터
    s.hasPhoto = !!d.hasPhoto; s.punch = s.dots.length > 0; s.room = clamp(d.room | 0, 0, 2);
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
