'use strict';

/* ===== 단계 전환 ===== */
const STAGES = [colorStage, loopStage, earStage, earTwistStage, faceWrapStage, armStage, legStage, bodyWrapStage, tailStage, faceStage, decoStage, doneStage];
let stageNo = 0, stage = null, goingTo = null, fade = 1, timer = null;
let pointerId = null;

function later(seconds, fn) { timer = { left: seconds, fn }; }
function goStage(n) { if (goingTo === null) goingTo = n; }
function nextStage() { goStage(stageNo + 1); }
function openStage(n) {
  release();
  stageNo = n; stage = STAGES[n]; goingTo = null; timer = null;
  sparks = []; labels = []; slow = 0;
  if (n === 0) doll = newDoll(doll && doll.color);
  pal = COLORS[doll.color];
  setOptions([]); setGo(''); setDots([], 0); $('alt').hidden = true; $('order').hidden = true;
  $('shelf').hidden = n > 0 && n < STAGES.length - 1;   // 만드는 중에는 숨김
  $('title').textContent = stage.title;
  $('count').textContent = n > 0 && n < STAGES.length - 1 ? `${n}/${STAGES.length - 2}` : '';
  measureArea();
  stage.enter();
  areaDirty = true;
}

/* ===== 터치 ===== */
const toWorld = e => ({ x: (e.clientX - W / 2) / S, y: (e.clientY - H / 2) / S });
canvas.addEventListener('pointerdown', e => {
  wakeAudio();
  if (pointerId !== null || goingTo !== null || !stage.down) return;
  if (!stage.down(toWorld(e))) return;
  pointerId = e.pointerId;
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', e => {
  if (e.pointerId !== pointerId) return;
  const list = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
  (list.length ? list : [e]).forEach(m => stage.move(toWorld(m)));
});
function release() {
  if (pointerId === null) return;
  pointerId = null;
  stage.up();
}
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
  canvas.addEventListener(type, e => { if (e.pointerId === pointerId) release(); });
addEventListener('blur', release);
document.addEventListener('touchmove', e => { if (!shelf.isOpen()) e.preventDefault(); }, { passive: false });
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('contextmenu', e => e.preventDefault());

$('go').addEventListener('click', () => { wakeAudio(); if (goingTo === null && stage.go) stage.go(); });
$('alt').addEventListener('click', () => { wakeAudio(); if (goingTo === null && stage.alt) stage.alt(); });
$('sound').addEventListener('click', () => {
  soundOn = !soundOn;
  $('sound').setAttribute('aria-pressed', soundOn);
  wakeAudio();
  if (soundOn) lapSound(0);
});

/* ===== 그리기와 반복 ===== */
function draw() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#a9cfc4'; ctx.fillRect(0, 0, W, H);
  ctx.beginPath();          // 커팅 매트 눈금
  const g = 39 * S;
  for (let x = (W / 2) % g; x < W; x += g) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
  for (let y = (H / 2) % g; y < H; y += g) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
  ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.stroke();

  ctx.setTransform(dpr * S, 0, 0, dpr * S, dpr * W / 2, dpr * H / 2);
  ctx.lineCap = ctx.lineJoin = 'round';
  stage.draw();
  drawEffects();
  if (fade > 0) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = fade; ctx.fillStyle = '#a9cfc4'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
  }
}

const DT = 1 / 240;
let last = 0, bank = 0, avg = 16, sinceChange = 0;
function frame(now) {
  const raw = last ? (now - last) / 1000 : 0;
  const real = Math.min(raw, 0.05);
  last = now; time += real;
  if (raw < 0.2 && !shelf.isOpen()) avg = lerp(avg, raw * 1000, 0.04);
  sinceChange += real;
  if (avg > 23 && quality < 3 && sinceChange > 1.5) { quality++; sinceChange = 0; }

  if (timer && (timer.left -= real) <= 0) { const { fn } = timer; timer = null; fn(); }
  fade = clamp(fade + (goingTo === null ? -real : real) * 5, 0, 1);
  if (goingTo !== null && fade === 1) openStage(goingTo);
  measureArea();

  const slowPart = Math.min(slow, real);         // 슬로우는 실제 시간으로 잰다
  slow -= slowPart;
  bank += slowPart * FEEL.slowRate + (real - slowPart);
  while (bank >= DT) { if (stage.step) stage.step(DT); stepEffects(DT); bank -= DT; }
  sparks = sparks.filter(s => s.life > 0);
  for (const l of labels) l.age += real;
  labels = labels.filter(l => l.age < 0.95);
  if (!shelf.isOpen()) draw();
  requestAnimationFrame(frame);
}
openStage(0);
requestAnimationFrame(frame);
