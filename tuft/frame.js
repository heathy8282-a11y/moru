'use strict';
/* ===== 9. 액자 끼우기: 작품 넣기 → 뒤집기 → 뒤판 덮기 → 고정 핀 4개 → 벽걸이 고리 ===== */
const frameStep = (() => {
  const WOOD = 2.2;            // 액자 나무 폭(cm)
  let phase = 'art', art = null, piece = null, part = null, grabbed = false, tabs = [0, 0, 0, 0], hook = false;
  let flip = 0, flipTo = 0, flipDone = null, glow = 0, shake = 0;

  // 액자 전체를 작업판 자리 안에 맞춤
  function box() {
    const N = boardN(), fk = geo.B / (N + WOOD * 2) * 0.86, size = (N + WOOD * 2) * fk;
    const x = geo.ox + (geo.B - size) / 2, y = geo.oy + (geo.B - size) / 2 - geo.B * 0.04;
    return { x, y, size, fk, o: WOOD * fk, inner: N * fk, cx: x + size / 2, cy: y + size / 2 };
  }
  const home = () => { const b = box(); return { x: W - 58, y: Math.min(H - 58, b.y + b.size + 10) }; };
  const homeScale = 0.32;
  const tabPos = (b) => [[b.cx, b.y + b.o + 4], [b.cx, b.y + b.size - b.o - 4], [b.x + b.o + 4, b.cy], [b.x + b.size - b.o - 4, b.cy]];
  const hookPos = (b) => ({ x: b.cx, y: b.y + b.o * 0.5 });

  function show(msg) {
    const tips = {
      art: '빈 액자예요. 오른쪽 아래 작품을 끌어다 액자 안에 쏙 넣어요',
      back: '액자를 뒤집었어요. 뒤판을 끌어다 덮어요',
      tabs: '빨간 점선 고정 핀 4개를 눌러 돌려서 뒤판을 고정해요',
      hook: '위쪽 점선을 눌러 벽걸이 고리를 달아요',
      done: '액자 완성! 벽에 걸어 볼까요?'
    };
    setMsg(msg || tips[phase] || '');
    const n = tabs.filter(Boolean).length;
    setExtra(el('p', { class: 'small' }, phase === 'tabs' ? `고정 핀 ${n} / 4` : `${product().size}cm 소나무색 원목 액자`));
    const acts = [{ label: '처음부터', kind: 'light', on: reset }];
    if (phase === 'done') acts.push({ label: '완성 보기', on: () => go(10) });
    else acts.push({ label: '빨리 넘기기', kind: 'light', on: () => { clickSound(); chime([659, 784, 1047]); go(10); } });
    setActions(acts);
  }
  function reset() {
    phase = 'art'; tabs = [0, 0, 0, 0]; hook = false; flip = 0; flipTo = 0; flipDone = null; grabbed = false;
    part = { ...home(), home: true }; tone(500, 300, 0.08, 0.1); show();
  }
  function startFlip(done) { flipTo = 1; flipDone = done; tone(300, 500, 0.25, 0.1, 'triangle'); }
  function build() {
    const b = box(), px = Math.ceil(b.inner * dpr);
    piece = document.createElement('canvas'); piece.width = piece.height = px;
    const c = piece.getContext('2d');
    c.fillStyle = '#f2ece0'; c.fillRect(0, 0, px, px);
    renderYarnInto(c, px / boardN());
    art = renderProduct(Math.ceil(b.size * dpr));
  }
  function drawWood(b, back) {
    const g = ctx.createLinearGradient(b.x, b.y, b.x + b.size, b.y + b.size);
    const w = product().wood;   // 뒷면은 칠하지 않은 나무라 조금 어둡게
    g.addColorStop(0, shade(w, back ? -0.05 : 0.12)); g.addColorStop(1, shade(w, back ? -0.28 : -0.12));
    ctx.fillStyle = 'rgba(60, 40, 20, .25)'; ctx.fillRect(b.x + 3, b.y + 5, b.size, b.size);
    ctx.fillStyle = g; ctx.fillRect(b.x, b.y, b.size, b.size);
    ctx.strokeStyle = 'rgba(120, 80, 40, .2)'; ctx.lineWidth = 1;
    for (let t = 0; t < 7; t++) {
      const yy = b.y + (t + 0.5) * b.size / 7;
      ctx.beginPath(); ctx.moveTo(b.x, yy); ctx.bezierCurveTo(b.x + b.size / 3, yy - 4, b.x + b.size * 2 / 3, yy + 5, b.x + b.size, yy); ctx.stroke();
    }
  }
  function drawPart(x, y, s) {   // 끌고 다니는 물건 (작품 또는 뒤판)
    const b = box(), w = b.inner * s;
    ctx.save();
    ctx.fillStyle = 'rgba(40, 28, 16, .3)'; ctx.fillRect(x - w / 2 + 3, y - w / 2 + 5, w, w);
    if (phase === 'art') ctx.drawImage(piece, x - w / 2, y - w / 2, w, w);
    else {
      ctx.fillStyle = '#8b6a4b'; ctx.fillRect(x - w / 2, y - w / 2, w, w);
      ctx.strokeStyle = 'rgba(255, 255, 255, .12)'; ctx.lineWidth = 1;
      for (let i = 1; i < 12; i++) { ctx.beginPath(); ctx.moveTo(x - w / 2, y - w / 2 + i * w / 12); ctx.lineTo(x + w / 2, y - w / 2 + i * w / 12); ctx.stroke(); }
    }
    ctx.restore();
  }
  return {
    enter() { build(); reset(); },
    leave() { grabbed = false; },
    resize() { build(); if (part && part.home) part = { ...home(), home: true }; else if (part) { const b = box(); part.x = b.cx; part.y = b.cy; } },
    down(e, p) {
      if (flipTo !== flip) return;
      const b = box();
      if ((phase === 'art' || phase === 'back') && part) {
        const s = part.home ? homeScale : 1;
        if (Math.abs(p.x - part.x) < b.inner * s / 2 + 12 && Math.abs(p.y - part.y) < b.inner * s / 2 + 12) {
          grabbed = true; part.home = false; tone(700, 760, 0.05, 0.1); buzz(5); return;
        }
      }
      if (phase === 'tabs') {
        const tp = tabPos(b);
        for (let i = 0; i < 4; i++) if (!tabs[i] && Math.hypot(p.x - tp[i][0], p.y - tp[i][1]) < 26) {
          tabs[i] = 1; clickSound(); tone(900, 700, 0.04, 0.15, 'square'); buzz(15);
          if (tabs.every(Boolean)) { phase = 'hook'; chime([523, 659]); }
          show(); return;
        }
      }
      if (phase === 'hook') {
        const h = hookPos(b);
        if (Math.hypot(p.x - h.x, p.y - h.y) < 28) {
          hook = true; clickSound(); buzz(20);
          startFlip(() => { phase = 'done'; chime([659, 784, 1047]); show(); });
          return;
        }
        show('위쪽 점선 동그라미를 눌러요');
      }
    },
    move(e, p) { if (grabbed) { part.x = p.x; part.y = p.y; } },
    up() {
      if (!grabbed) return;
      grabbed = false;
      const b = box();
      if (Math.hypot(part.x - b.cx, part.y - b.cy) < 3 * b.fk + 18) {
        part.x = b.cx; part.y = b.cy; glow = 1;
        clickSound(); tone(1200, 1500, 0.05, 0.2, 'square', 0.06); buzz(30);
        if (phase === 'art') {
          show('딸깍! 쏙 들어갔어요');
          startFlip(() => { phase = 'back'; part = { ...home(), home: true }; show(); });
        } else { phase = 'tabs'; part = null; show(); }
      } else {
        show('조금 더 가운데로 끌어 와요'); shake = 0.3; tone(300, 250, 0.08, 0.1);
      }
    },
    draw(dt) {
      ctx.fillStyle = '#efe7d8'; ctx.fillRect(0, 0, W, H);
      if (!piece) return;
      const b = box();
      // 뒤집기: 가로로 납작해졌다가 다시 펴짐
      if (flip !== flipTo) {
        flip = Math.min(flipTo, flip + dt * 2.2);
        if (flip >= flipTo) { flip = flipTo = 0; const d = flipDone; flipDone = null; if (d) d(); }
      }
      const squash = flipTo ? Math.abs(Math.cos(flip * Math.PI)) : 1;
      const backSide = (phase === 'back' || phase === 'tabs' || phase === 'hook') !== (flipTo > 0 && flip > 0.5);
      const sx = shake > 0 ? Math.sin(shake * 50) * shake * 8 : 0; shake = Math.max(0, shake - dt);
      ctx.save();
      ctx.translate(b.cx + sx, b.cy); ctx.scale(Math.max(0.02, squash), 1); ctx.translate(-b.cx, -b.cy);
      if (phase === 'done') ctx.drawImage(art, b.x, b.y, b.size, b.size);
      else {
        drawWood(b, backSide);
        const ix = b.x + b.o, iy = b.y + b.o;
        if (!backSide) {   // 앞: 빈 액자 → 작품이 들어가면 작품
          if (phase === 'art' && (grabbed || (part && part.home))) {
            ctx.fillStyle = '#5c4632'; ctx.fillRect(ix, iy, b.inner, b.inner);
            ctx.setLineDash([6, 6]); ctx.strokeStyle = 'rgba(255, 255, 255, .5)'; ctx.lineWidth = 2;
            ctx.strokeRect(ix + 4, iy + 4, b.inner - 8, b.inner - 8); ctx.setLineDash([]);
          } else ctx.drawImage(piece, ix, iy, b.inner, b.inner);
        } else {           // 뒤: 작품 뒷면(어두운 천) → 뒤판
          ctx.fillStyle = '#cfc4ae'; ctx.fillRect(ix, iy, b.inner, b.inner);
          ctx.strokeStyle = 'rgba(80, 60, 40, .15)';
          for (let i = 1; i < 20; i++) { ctx.beginPath(); ctx.moveTo(ix, iy + i * b.inner / 20); ctx.lineTo(ix + b.inner, iy + i * b.inner / 20); ctx.stroke(); }
          if (phase === 'tabs' || phase === 'hook') {
            ctx.fillStyle = '#8b6a4b'; ctx.fillRect(ix - 2, iy - 2, b.inner + 4, b.inner + 4);
            ctx.strokeStyle = 'rgba(255, 255, 255, .12)'; ctx.lineWidth = 1;
            for (let i = 1; i < 12; i++) { ctx.beginPath(); ctx.moveTo(ix, iy + i * b.inner / 12); ctx.lineTo(ix + b.inner, iy + i * b.inner / 12); ctx.stroke(); }
            tabPos(b).forEach(([x, y], i) => {   // 고정 핀: 누르면 안쪽으로 돌아감
              const vertical = i < 2, on = tabs[i];
              ctx.save(); ctx.translate(x, y); ctx.rotate(on ? 0 : Math.PI / 2 * (vertical ? 1 : -1) * 0.5);
              ctx.fillStyle = '#9aa0a6'; ctx.fillRect(-11, -4, 22, 8);
              ctx.fillStyle = '#d2d6d9'; ctx.fillRect(-11, -4, 22, 2.5);
              ctx.restore();
              if (!on) { ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(200, 60, 50, .85)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 17, 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
            });
            const h = hookPos(b);
            if (phase === 'hook') { ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(200, 60, 50, .85)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(h.x, h.y, 14, 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
          }
          if (hook) {
            const h = hookPos(b);
            ctx.strokeStyle = '#6f6a63'; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.arc(h.x, h.y - 2, 7, Math.PI, 0); ctx.stroke();
            ctx.fillStyle = '#8a8f94'; ctx.fillRect(h.x - 10, h.y - 2, 20, 6);
          }
        }
      }
      ctx.restore();
      if (glow > 0 && flip === 0) {   // 뒤집는 동안에는 반짝임을 그리지 않음
        glow = Math.max(0, glow - dt * 2);
        ctx.strokeStyle = `rgba(255, 255, 255, ${glow})`; ctx.lineWidth = 6;
        ctx.strokeRect(b.x + b.o, b.y + b.o, b.inner, b.inner);
      }
      if (part && (phase === 'art' || phase === 'back') && flip === 0) drawPart(part.x, part.y, part.home && !grabbed ? homeScale : 1);
    }
  };
})();
