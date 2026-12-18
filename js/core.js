'use strict';

/* ===== 손맛 조절 (숫자만 바꿔 보세요) ===== */
const FEEL = {
  headLaps: 5,          // 머리를 몇 바퀴 감을지
  bodyLaps: 4,          // 몸통을 몇 바퀴 감을지
  twistTurns: 2,        // 꼬기를 몇 바퀴 돌릴지
  followSpeed: 22,      // 작을수록 모루가 더 늦게 따라옴
  followDamping: 0.62,  // 작을수록 더 출렁거림
  releaseSpeed: 28,     // 손 뗐을 때 튕기는 빠르기
  releaseDamping: 0.32, // 작을수록 오래 튕김
  furLength: 12,        // 잔털 길이
  furSway: 0.030,       // 잔털이 눕는 정도
  perfect: 0.12,        // 가이드에서 평균 12% 이내
  good: 0.25,           // 가이드에서 평균 25% 이내
  slowTime: 0.2,        // Perfect 슬로우 시간(초)
  slowRate: 0.22,       // 슬로우 중 속도
  vibrate: 20           // 한 단계 진동(밀리초)
};

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const $ = id => document.getElementById(id);

const canvas = $('c');
let ctx = canvas.getContext('2d');   // 그림을 따로 저장할 때 잠시 바뀜

/* ===== 만들고 있는 인형 ===== */
let doll;
function newDoll(color = 'brown') {
  return {
    color, earSize: [1, 1], headShape: 0, bodyShape: 0, limbs: [1, 1, 1, 1],
    face: defaultFace(), accessory: 'ribbon', keyring: true
  };
}
// 머리 가운데를 (0,0)으로 본 자리
function defaultFace() {
  return { muzzle: { x: 0, y: 32 }, eyeL: { x: -36, y: -8 }, eyeR: { x: 36, y: -8 }, nose: { x: 0, y: 18 } };
}

/* ===== 화면: 가운데가 (0,0), 가로 390 기준 ===== */
let W = 0, H = 0, dpr = 1, S = 1;
let area = { cy: 0, h: 400, bottom: 200 };   // 글자와 버튼 사이의 빈 공간
let areaDirty = true;
function resize() {
  W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  S = Math.min(W / 390, H / 640);
  areaDirty = true;
}
function measureArea() {
  if (!areaDirty) return;
  areaDirty = false;
  const top = document.querySelector('.top').getBoundingClientRect().bottom + 8;
  const bottom = document.querySelector('.bottom').getBoundingClientRect().top - 8;
  area = { cy: ((top + bottom) / 2 - H / 2) / S, h: Math.max(120, (bottom - top) / S), bottom: (bottom - H / 2) / S };
}
addEventListener('resize', resize);
resize();

/* ===== 글자와 버튼 ===== */
function setMsg(text) {
  if ($('msg').textContent === text) return;
  $('msg').textContent = text; areaDirty = true;
}
function setGo(text) {
  $('go').hidden = !text; $('go').textContent = text || ''; areaDirty = true;
}
function setDots(results, total) {
  const dots = $('dots');
  dots.hidden = !total;
  while (dots.children.length > total) dots.lastChild.remove();
  while (dots.children.length < total) dots.appendChild(document.createElement('i'));
  [...dots.children].forEach((d, i) => { d.className = results[i] || ''; });
  dots.setAttribute('aria-label', `${total}개 중 ${results.filter(Boolean).length}개 완료`);
  areaDirty = true;
}
// list: { label, css, color, on, pick }
function setOptions(list) {
  const box = $('opts');
  box.hidden = !list.length; box.replaceChildren();
  const buttons = list.map(o => {
    const b = document.createElement('button');
    b.className = o.color ? 'swatch' : 'chip';
    if (o.color) { b.style.background = o.color; b.setAttribute('aria-label', o.label); }
    else b.textContent = o.label;
    b.addEventListener('click', () => { wakeAudio(); o.pick(); tone(620, 480, 0.07, 0.2); refresh(); });
    box.appendChild(b);
    return b;
  });
  const refresh = () => buttons.forEach((b, i) => b.setAttribute('aria-pressed', !!list[i].on()));
  refresh(); areaDirty = true;
}

/* ===== 소리와 진동 ===== */
let audio = null, soundOn = true;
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
function lapSound(n) {
  const f = 420 * Math.pow(2, n * 2 / 12);
  tone(f * 1.7, f * 0.8, 0.09, 0.4);
  tone(f * 4, f * 2, 0.025, 0.1, 'triangle');
}
const chime = notes => notes.forEach((f, i) => tone(f, f, 0.35, 0.13, 'sine', 0.05 + i * 0.07));
const buzz = ms => { if (navigator.vibrate) navigator.vibrate(ms); };

/* ===== 반짝이와 칭찬 글자 ===== */
let sparks = [], labels = [], slow = 0, time = 0;
function burst(x, y, r, count = 34) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * TAU, v = 130 + Math.random() * 260;
    sparks.push({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 1, size: 4 + Math.random() * 8, spin: Math.random() * 3, color: i % 3 ? '#ffd84d' : '#fff' });
  }
}
// result: 'perfect' | 'good' | 'done'
function praise(result, n, x, y, r) {
  lapSound(n); buzz(FEEL.vibrate);
  if (result === 'perfect') {
    slow = FEEL.slowTime;
    chime([1047, 1319, 1568]);
    burst(x, y, r);
  }
  if (result !== 'done') labels.push({ text: result === 'perfect' ? 'Perfect!' : 'Good', perfect: result === 'perfect', age: 0 });
}
function stepEffects(dt) {
  for (const s of sparks) {
    s.x += s.vx * dt; s.y += s.vy * dt;
    s.vx *= 1 - 3 * dt; s.vy *= 1 - 3 * dt;
    s.life -= dt * 1.5; s.spin += dt * 3;
  }
}
function drawEffects() {
  for (const s of sparks) {
    const r = s.size * clamp(s.life * 1.6, 0, 1);
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = s.spin + i * TAU / 8, q = i % 2 ? r * 0.35 : r;
      ctx.lineTo(s.x + Math.cos(a) * q, s.y + Math.sin(a) * q);
    }
    ctx.fillStyle = s.color; ctx.fill();
  }
  for (const l of labels) {
    const size = (l.perfect ? 46 : 36) * (1 + 0.35 * Math.exp(-l.age * 12) * Math.cos(l.age * 24));
    const y = -178 - l.age * 14;
    ctx.globalAlpha = clamp((0.95 - l.age) * 4, 0, 1);
    ctx.font = `900 ${size}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.lineWidth = 9;
    ctx.strokeStyle = '#3d2415'; ctx.strokeText(l.text, 0, y);
    ctx.fillStyle = l.perfect ? '#ffd84d' : '#fff'; ctx.fillText(l.text, 0, y);
    ctx.globalAlpha = 1;
  }
}
// 잡을 곳 표시
function drawGrab(x, y) {
  const u = (time * 0.9) % 1;
  ctx.beginPath(); ctx.arc(x, y, 20 + u * 16, 0, TAU);
  ctx.lineWidth = 4; ctx.strokeStyle = `rgba(255,255,255,${1 - u})`; ctx.stroke();
}
// 빙글빙글 돌리라는 표시. t는 0~1 진행
function drawTurnGuide(x, y, r, t) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
  ctx.setLineDash([3, 13]); ctx.lineDashOffset = -time * 8;
  ctx.lineWidth = 5; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.setLineDash([]);
  ctx.beginPath(); ctx.arc(x, y, r, -TAU / 4, -TAU / 4 + TAU * clamp(t, 0, 1));
  ctx.lineWidth = 8; ctx.strokeStyle = '#ffd84d'; ctx.stroke();
}
