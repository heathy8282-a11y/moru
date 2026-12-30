'use strict';
/* ===== 6. 펀치니들로 포인트 주기 (선택, 추가 금액) ===== */
const punchStep = (() => {
  const GAP = 0.45, MAX = 600;          // 끌 때 고리 사이(cm), 최대 고리 수
  let side = 'back', flipT = -1;   // 뒷면에서 찍고, 앞면 보기로 잠깐 확인
  let color = 4, group = 0, added = 0, pos = null, lastCm = null, pops = [], baseCv = document.createElement('canvas'), baseDirty = true, warnAt = 0;

  const popSound = () => { tone(1500, 650, 0.045, 0.22, 'triangle'); tone(260, 180, 0.05, 0.12, 'sine', 0.01); };
  function onYarn(x, y) {
    const N = boardN(), i = Math.floor(x), j = Math.floor(y);
    return i >= 0 && j >= 0 && i < N && j < N && gridNow[j * N + i] >= 0;
  }
  let gridNow = null;
  function priceNote() {
    return state.dots.length
      ? el('p', { class: 'small' }, `고리 ${state.dots.length}개 · 펀치니들 포인트 +${won(CONFIG.price.punch)}`)
      : el('p', { class: 'small' }, `찍기 시작하면 +${won(CONFIG.price.punch)}이 붙어요. 안 써도 괜찮아요`);
  }
  function needleChip() {
    return el('div', { class: 'chips' },
      el('button', { type: 'button', class: 'chip tool', style: `--yarn:${YARN[color].hex}`, on: palette },
        el('span', { class: 'dot', 'aria-hidden': 'true' }), `바늘 실 ${YARN[color].name}`, el('small', {}, ' 바꾸기')));
  }
  function turn() {
    flipT = 0; tone(220, 520, 0.4, 0.12, 'triangle'); buzz(12);
    for (const b of document.querySelectorAll('#actions button, #extra button')) b.disabled = true;
  }
  const extras = () => [needleChip(), priceNote(),
    el('button', { type: 'button', class: 'chip', disabled: !state.dots.length, on: turn }, '앞면 보기')];
  function show(msg) {
    if (side === 'front') {
      setMsg(msg || '앞면이에요. 뒷면에서 찍은 자리에 작고 봉긋한 고리가 올라왔어요');
      setExtra(el('p', { class: 'small' }, '찍기는 뒷면에서 해요'));
      setActions([{ label: '뒷면으로 돌아가기', on: turn }]);
      return;
    }
    setMsg(msg || '펀치니들은 털 위에 작고 봉긋한 고리를 더해 입체적인 포인트를 주는 단계예요. 눈, 하트, 작은 글씨처럼 도드라지게 하고 싶은 곳에 써 보세요. 바늘은 뒷면에서 콕콕 찍어요');
    setExtra(...extras());
    setActions([
      { label: '되돌리기', kind: 'light', disabled: !state.dots.length, on: undo },
      state.dots.length
        ? { label: '다 찍었어요', on: () => { chime([523, 659, 784]); go(7); } }
        : { label: '건너뛰기', on: () => go(7) }
    ]);
  }
  function palette() {
    const grid = el('div', { class: 'palette' });
    YARN.forEach((y, i) => grid.append(el('button', {
      type: 'button', class: 'swatch', style: `--yarn:${y.hex}`, 'aria-label': `실 ${y.no} ${y.name}`, 'aria-pressed': String(i === color),
      on: () => { color = i; closeSheet(); tone(400, 900, 0.15, 0.12, 'triangle'); buzz(10); show(`바늘에 ${y.name} 실을 꿰었어요`); }
    }, el('span', { class: 'ball' }), el('small', {}, `${y.no} ${y.name}`))));
    openSheet('바늘 실 고르기', el('p', { class: 'small' }, '펀치니들 실은 12색 중 무엇이든 골라도 값이 같아요'), grid);
  }
  function undo() {
    if (!state.dots.length) return;
    const g = state.dots[state.dots.length - 1][3];
    state.dots = state.dots.filter(d => d[3] !== g);
    state.punch = state.dots.length > 0; yarnDirty = backDirty = true; pops = []; saveDraft();
    tone(500, 300, 0.1, 0.12); show(state.dots.length ? '방금 찍은 고리를 뺐어요' : '고리를 다 뺐어요. 추가 금액도 빠졌어요');
  }
  function punchAt(cm, screen) {
    if (!onYarn(cm.x, cm.y)) {
      const now = performance.now();
      if (now > warnAt) { warnAt = now + 800; buzz([8, 30, 8]); show('펀치니들은 털 위에만 찍을 수 있어요'); }
      return false;
    }
    if (state.dots.length >= MAX) { show(`고리는 ${MAX}개까지 찍을 수 있어요`); return false; }
    const first = !state.dots.length;
    state.dots.push([Math.round(cm.x * 10) / 10, Math.round(cm.y * 10) / 10, color, group]);
    pops.push({ x: screen.x, y: screen.y, t: 0 }); added++;
    yarnDirty = backDirty = true;   // 앞면 보기와 다음 단계 그림을 새로
    popSound(); buzz(8);
    if (first) { state.punch = true; tone(880, 1320, 0.12, 0.15, 'sine', 0.05); show(`펀치니들 포인트 +${won(CONFIG.price.punch)}이 붙었어요`); }
    else if (state.dots.length % 5 === 0) setExtra(...extras());
    return true;
  }
  return {
    enter() {
      gridNow = computeGrid(); baseDirty = true; pops = []; side = 'back'; flipT = -1;
      // 5단계로 돌아가 털을 지웠다면, 털이 없어진 자리의 고리도 뺌
      const before = state.dots.length;
      state.dots = state.dots.filter(d => onYarn(d[0], d[1]));
      if (state.dots.length !== before) yarnDirty = backDirty = true;
      group = state.dots.reduce((m, d) => Math.max(m, d[3] + 1), 0);
      state.punch = state.dots.length > 0;
      show();
    },
    leave() { state.punch = state.dots.length > 0; yarnDirty = backDirty = true; saveDraft(); },
    back() { return side === 'back' && flipT < 0; },   // 뒷면: 손가락 자리를 좌우 뒤집어 받음 (zoom.js)
    down(e, p) {
      if (pos || side !== 'back' || flipT >= 0) return;
      pos = p; lastCm = toCm(p); group++; added = 0;
      punchAt(lastCm, p);
    },
    move(e, p) {
      if (!pos) return;
      pos = p;
      const cm = toCm(p), d = Math.hypot(cm.x - lastCm.x, cm.y - lastCm.y);
      if (d >= GAP) {
        const n = Math.floor(d / GAP);
        for (let t = 1; t <= n; t++) {
          const q = { x: lerp(lastCm.x, cm.x, t / n), y: lerp(lastCm.y, cm.y, t / n) };
          punchAt(q, { x: geo.ox + q.x * geo.k, y: geo.oy + q.y * geo.k });
        }
        lastCm = cm;
      }
    },
    cancel() {   // 두 번째 손가락이 닿음: 방금 찍은 고리는 없던 일로
      if (!pos) return;
      pos = null;
      if (!added) return;
      state.dots = state.dots.filter(d => d[3] !== group);
      state.punch = state.dots.length > 0; yarnDirty = backDirty = true; pops = []; added = 0;
      show();
    },
    up() {
      if (!pos) return;
      pos = null; saveDraft();
      if (added > 1) show();
      else if (added === 1) {   // 한 번 콕 찍은 뒤에는 안내 글(추가 금액, 털 밖 안내)을 그대로 두고 버튼만 바꿈
        setExtra(...extras());
        setActions([
          { label: '되돌리기', kind: 'light', on: undo },
          { label: '다 찍었어요', on: () => { chime([523, 659, 784]); go(7); } }
        ]);
      }
    },
    draw(dt) {
      const { ox, oy, B, k } = geo;
      const px = Math.ceil(B * lsc());
      if (baseCv.width !== px) { baseCv.width = baseCv.height = px; baseDirty = true; }
      if (baseDirty) {            // 뒷면 실땀만 (펀치니들 땀은 아래에서 매번 그림)
        renderBack(baseCv, k * lsc(), false); baseDirty = false;
      }
      // 뒷면(바늘로 찍는 쪽)은 좌우를 뒤집어 그림 (steps.js withBack). 앞면은 원래 방향
      const backFace = () => {
        drawBoard({});
        ctx.drawImage(baseCv, ox, oy, B, B);
        // 뒷면 땀: 방금 찍은 것은 콕 들어가며 생김
        ctx.save(); ctx.translate(ox, oy); clipArea(ctx, k, 0.4);
        const fresh = state.dots.length - pops.length;
        state.dots.forEach((d, i) => {
          const pop = i >= fresh ? pops[i - fresh] : null;
          let grow = 1;
          if (pop) { const t = Math.min(1, pop.t / 0.15); grow = t < 1 ? 1.6 - 0.6 * t : 1; }
          drawBackDot(ctx, d[0] * k, d[1] * k, k, YARN[d[2]].hex, grow);
        });
        ctx.restore();
      };
      const back = () => withBack(backFace);
      const front = () => { drawBoard({}); ctx.drawImage(yarnLayer(), ox, oy, B, B); };   // 앞면: 털 + 봉긋한 고리
      if (flipT >= 0) {
        flipT = Math.min(1, flipT + dt * 1.4);
        ctx.fillStyle = '#efe7d8'; ctx.fillRect(0, 0, W, H);
        flipDraw(flipT, side === 'back' ? back : front, side === 'back' ? front : back, side === 'back');
        if (flipT >= 1) { flipT = -1; side = side === 'back' ? 'front' : 'back'; show(); }
        return;
      }
      if (side === 'front') { front(); return; }
      for (const p of pops) p.t += dt;
      while (pops.length && pops[0].t > 0.6) pops.shift();
      withBack(() => {
        backFace();
        if (pos) upright(pos.x, () => {   // 펀치니들 바늘 (뒤집지 않음)
          ctx.save(); ctx.translate(pos.x, pos.y); ctx.scale(zu(), zu()); ctx.translate(0, -4); ctx.rotate(0.3);
          ctx.fillStyle = '#c99a5b'; ctx.beginPath(); ctx.roundRect(-6, -58, 12, 34, 5); ctx.fill();
          ctx.fillStyle = '#d7dde0'; ctx.fillRect(-1.5, -26, 3, 24);
          ctx.strokeStyle = YARN[color].hex; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.moveTo(0, -58); ctx.quadraticCurveTo(14, -76, 4, -92); ctx.stroke();
          ctx.restore();
        });
      });
    }
  };
})();
