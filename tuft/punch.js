'use strict';
/* ===== 6. 펀치니들로 포인트 주기 (선택, 추가 금액) ===== */
const punchStep = (() => {
  const GAP = 0.45, MAX = 600;          // 끌 때 고리 사이(cm), 최대 고리 수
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
  function show(msg) {
    setMsg(msg || '펀치니들은 털 위에 작고 봉긋한 고리를 더해 입체적인 포인트를 주는 단계예요. 눈, 하트, 작은 글씨처럼 도드라지게 하고 싶은 곳에 써 보세요.');
    setExtra(needleChip(), priceNote());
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
    state.punch = state.dots.length > 0; yarnDirty = true; pops = []; saveDraft();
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
    popSound(); buzz(8);
    if (first) { state.punch = true; tone(880, 1320, 0.12, 0.15, 'sine', 0.05); show(`펀치니들 포인트 +${won(CONFIG.price.punch)}이 붙었어요`); }
    else if (state.dots.length % 5 === 0) setExtra(needleChip(), priceNote());
    return true;
  }
  return {
    enter() {
      gridNow = computeGrid(); baseDirty = true; pops = [];
      // 5단계로 돌아가 털을 지웠다면, 털이 없어진 자리의 고리도 뺌
      const before = state.dots.length;
      state.dots = state.dots.filter(d => onYarn(d[0], d[1]));
      if (state.dots.length !== before) yarnDirty = true;
      group = state.dots.reduce((m, d) => Math.max(m, d[3] + 1), 0);
      state.punch = state.dots.length > 0;
      show();
    },
    leave() { state.punch = state.dots.length > 0; yarnDirty = true; saveDraft(); },
    down(e, p) {
      if (pos) return;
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
    up() {
      if (!pos) return;
      pos = null; saveDraft();
      if (added > 1) show();
      else if (added === 1) {   // 한 번 콕 찍은 뒤에는 안내 글(추가 금액, 털 밖 안내)을 그대로 두고 버튼만 바꿈
        setExtra(needleChip(), priceNote());
        setActions([
          { label: '되돌리기', kind: 'light', on: undo },
          { label: '다 찍었어요', on: () => { chime([523, 659, 784]); go(7); } }
        ]);
      }
    },
    draw(dt) {
      const { ox, oy, B, k } = geo;
      const px = Math.ceil(B * dpr);
      if (baseCv.width !== px) { baseCv.width = baseCv.height = px; baseDirty = true; }
      if (baseDirty) {            // 털만 (고리는 아래에서 매번 그림)
        const keep = state.dots; state.dots = [];
        renderPile(baseCv, k * dpr); state.dots = keep; baseDirty = false;
      }
      drawBoard({});
      ctx.drawImage(baseCv, ox, oy, B, B);
      // 고리: 방금 찍은 것은 볼록 튀어 오름
      ctx.save(); ctx.translate(ox, oy); clipArea(ctx, k, 0.4);
      const fresh = state.dots.length - pops.length;
      state.dots.forEach((d, i) => {
        const pop = i >= fresh ? pops[i - fresh] : null;
        let grow = 1;
        if (pop) { const t = Math.min(1, pop.t / 0.18); grow = t < 1 ? 0.3 + 0.95 * t : 1 + Math.max(0, 0.25 - (pop.t - 0.18) * 2.5) * Math.sin((pop.t - 0.18) * 30) * 0.3; }
        drawPunchLoop(ctx, d[0] * k, d[1] * k, k, YARN[d[2]].hex, grow);
      });
      ctx.restore();
      for (const p of pops) p.t += dt;
      while (pops.length && pops[0].t > 0.6) pops.shift();
      if (pos) {                   // 펀치니들 바늘
        ctx.save(); ctx.translate(pos.x, pos.y - 4); ctx.rotate(0.3);
        ctx.fillStyle = '#c99a5b'; ctx.beginPath(); ctx.roundRect(-6, -58, 12, 34, 5); ctx.fill();
        ctx.fillStyle = '#d7dde0'; ctx.fillRect(-1.5, -26, 3, 24);
        ctx.strokeStyle = YARN[color].hex; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(0, -58); ctx.quadraticCurveTo(14, -76, 4, -92); ctx.stroke();
        ctx.restore();
      }
    }
  };
})();
