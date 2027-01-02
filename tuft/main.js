'use strict';
/* ===== 시작, 손가락 입력, 그리기 반복 ===== */
function point(e) {
  const r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
// 손가락은 확대 기능(zoom.js)을 거쳐 단계로 감: 한 손가락은 작업, 두 손가락은 확대·이동
// 움직임은 바로 처리하지 않고 모아 두었다가 화면을 그리기 직전에 한 번에 넘김 (신호가 화면보다 자주 와도 계산은 한 화면에 한 번)
// 누르기·떼기 전에는 모아 둔 움직임을 먼저 처리해서 순서가 바뀌지 않게 함
const moves = [];
function flushMoves() {
  if (!moves.length) return;
  const list = moves.splice(0);
  for (const m of list) zoomInput.move(m.e, m.p);
}
canvas.addEventListener('pointerdown', e => {
  wakeAudio();
  canvas.setPointerCapture(e.pointerId);
  flushMoves();
  zoomInput.down(e, point(e));
});
canvas.addEventListener('pointermove', e => moves.push({ e, p: point(e) }));
for (const type of ['pointerup', 'pointercancel']) {
  canvas.addEventListener(type, e => { flushMoves(); zoomInput.up(e, point(e)); });
}
document.addEventListener('pointerdown', wakeAudio, { once: true });

for (const b of document.querySelectorAll('#choose [data-product]')) {
  b.addEventListener('click', () => { wakeAudio(); chooseStep.pick(b.dataset.product); });
}
$('sound').setAttribute('aria-pressed', String(soundOn));
$('sound').addEventListener('click', () => {
  soundOn = !soundOn;
  try { localStorage.setItem('tuft-sound', soundOn ? 'on' : 'off'); } catch (e) { /* 무시 */ }
  $('sound').setAttribute('aria-pressed', String(soundOn));
  $('sound').setAttribute('aria-label', soundOn ? '소리 끄기' : '소리 켜기');
  wakeAudio();
  if (soundOn) tone(660, 880, 0.1, 0.2); else gunSound.stop();
});
$('aimSet').addEventListener('click', () => { wakeAudio(); openAimSettings(); });
$('sheetClose').addEventListener('click', closeSheet);
$('sheet').addEventListener('click', e => { if (e.target === $('sheet')) closeSheet(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });

let lastW = 0, lastH = 0;
new ResizeObserver(() => {
  const box = $('work').getBoundingClientRect();
  if (Math.abs(box.width - lastW) < 1 && Math.abs(box.height - lastH) < 1) return;
  lastW = box.width; lastH = box.height;
  layout();
  zoomResize();
  const s = steps[state.step - 1];
  if (s === doneStep && s.scene) s.render();
  if (s.resize) s.resize();
}).observe($('work'));

let prev = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - prev) / 1000); prev = now; time += dt;
  flushMoves();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);   // 바탕은 CSS(흐린 공방 사진 + 크림 작업판)
  const s = steps[state.step - 1];
  if (s.draw && (state.product || s === chooseStep)) drawZoomed(s, dt);
  requestAnimationFrame(frame);
}

// 만들다 나갔으면 이어서 하기
(async () => {
  const saved = loadDraft();
  if (saved && (saved.step > 1 || saved.strokes.length)) {
    state = saved;
    photoImg = state.hasPhoto ? await loadPhoto() : null;
    if (state.hasPhoto && !photoImg) { state.hasPhoto = false; }
    go(state.step);
    openSheet('이어서 할까요?',
      el('p', { class: 'small' }, `${product().name} · ${STEP_NAMES[state.step - 1]} 단계에서 멈췄어요`),
      el('div', { class: 'row' },
        el('button', { type: 'button', class: 'btn light', on: () => { closeSheet(); restart(); } }, '처음부터'),
        el('button', { type: 'button', class: 'btn main', on: closeSheet }, '이어서 하기')));
  } else go(1);
  requestAnimationFrame(frame);
})();
