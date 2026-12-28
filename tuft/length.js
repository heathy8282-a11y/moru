'use strict';
/* ===== 8. 앞면 길이 조절: 가위로 길게 남기기 / 바리깡으로 짧게 밀기 ===== */

// 바리깡 "위잉": 톱니파를 낮게 거른 소리
const motorSound = (() => {
  let osc = null, wob = null, out = null;
  return {
    start() {
      if (!audio || !soundOn || osc) return;
      const t = audio.currentTime;
      osc = audio.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = 210;
      wob = audio.createOscillator(); wob.frequency.value = 9;
      const depth = audio.createGain(); depth.gain.value = 6;
      const lp = audio.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400;
      out = audio.createGain(); out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(0.09, t + 0.06);
      wob.connect(depth).connect(osc.frequency);
      osc.connect(lp).connect(out).connect(audio.destination);
      osc.start(t); wob.start(t);
    },
    load(v) {              // 털을 밀 때 소리가 살짝 낮아짐
      if (!osc) return;
      osc.frequency.setTargetAtTime(210 - v * 40, audio.currentTime, 0.04);
    },
    stop() {
      if (!osc) return;
      const t = audio.currentTime;
      out.gain.setTargetAtTime(0.0001, t, 0.04);
      osc.stop(t + 0.2); wob.stop(t + 0.2);
      osc = wob = out = null;
    }
  };
})();
const snipSound = () => { tone(3200, 1300, 0.03, 0.22, 'square'); tone(1600, 700, 0.05, 0.12, 'triangle', 0.035); };

const lengthStep = (() => {
  const TOOL_R = { clip: 1.1, cut: 0.9 };   // 도구가 닿는 반지름(cm)
  let tool = 'clip', flip = 0, grid = null;
  let live = null, history = [], changed = new Set(), pos = null, lastCm = null, travel = 0;
  let dust = [], pileCv = document.createElement('canvas'), pileDirty = true, snipped = 0;

  // 털이 있는 칸 중 짧게 민 칸과 길게 남긴 칸 수 (1칸 = 1cm²)
  function counts() {
    let short = 0, long = 0;
    for (let n = 0; n < grid.length; n++) if (grid[n] >= 0) { if (live[n] === '1') short++; else long++; }
    return { short, long };
  }
  function toolChips() {
    const mk = (id, label, sub) => el('button', {
      type: 'button', class: 'chip tool', 'aria-pressed': String(tool === id),
      on: () => { tool = id; tone(id === 'clip' ? 300 : 900, id === 'clip' ? 260 : 1100, 0.07, 0.12); buzz(8); show(); }
    }, label, el('small', {}, ' ' + sub));
    return el('div', { class: 'chips', role: 'group', 'aria-label': '도구' },
      mk('cut', '가위', '길게 남기기'), mk('clip', '바리깡', '짧게 밀기'));
  }
  function show(msg) {
    const c = counts();
    setMsg(msg || (tool === 'clip'
      ? '바리깡이 지나간 곳만 짧아져요. 짧게 하고 싶은 곳을 꼼꼼히 쓱쓱 밀어요'
      : '길게 남길 곳은 가위로 스치듯 끝만 싹둑 다듬어요'));
    setExtra(toolChips(), el('p', { class: 'small' }, `짧게 민 곳 약 ${c.short}cm² · 길게 남긴 곳 약 ${c.long}cm²`));
    setActions([
      { label: '되돌리기', kind: 'light', disabled: !history.length, on: undo },
      { label: '다 다듬었어요', on: () => { chime([523, 659, 784]); go(9); } }
    ]);
  }
  function undo() {
    if (!history.length) return;
    live = history.pop().split(''); state.shave = live.join(''); pileDirty = true; saveDraft();
    tone(500, 300, 0.1, 0.12); show('방금 민 곳을 되돌렸어요');
  }
  function cellsNear(p, r) {
    const N = boardN(), out = [];
    for (let j = Math.max(0, Math.floor(p.y - r)); j <= Math.min(N - 1, Math.floor(p.y + r)); j++) {
      for (let i = Math.max(0, Math.floor(p.x - r)); i <= Math.min(N - 1, Math.floor(p.x + r)); i++) {
        if (Math.hypot(i + 0.5 - p.x, j + 0.5 - p.y) <= r && grid[j * N + i] >= 0) out.push(j * N + i);
      }
    }
    return out;
  }
  function puff(p, n, hex, speed) {
    for (let t = 0; t < n; t++) {
      const a = Math.random() * TAU, v = speed * (0.3 + Math.random());
      dust.push({ x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.6, life: 0.6 + Math.random() * 0.5, hex, r: 1 + Math.random() * 1.8 });
    }
    if (dust.length > 260) dust.splice(0, dust.length - 260);
  }
  function work(p) {
    const cm = toCm(p), cells = cellsNear(cm, TOOL_R[tool]);
    const step = lastCm ? Math.hypot(cm.x - lastCm.x, cm.y - lastCm.y) : 0;
    lastCm = cm; travel += step;
    if (!cells.length) { motorSound.load(0); return; }
    const hex = YARN[state.slots[grid[cells[0]]]].hex;
    if (tool === 'clip') {
      let now = 0;
      for (const n of cells) if (live[n] !== '1') { live[n] = '1'; changed.add(n); now++; }
      motorSound.load(now ? 1 : 0.3);
      if (now) { pileDirty = true; puff(p, 3 + now, hex, 90); }
      else if (Math.random() < 0.3) puff(p, 1, hex, 50);
    } else if (travel > 0.6) {
      travel = 0; snipped++;
      const shortHere = cells.every(n => live[n] === '1');
      snipSound(); buzz(6);
      puff(p, shortHere ? 1 : 4, hex, 60);
      if (shortHere && snipped % 4 === 1) show('여기는 이미 짧게 민 곳이에요. 되돌리기로 길게 돌릴 수 있어요');
    }
  }
  // 손을 떼면 이번에 민 곳 근처(2cm)에서, 민 칸에 둘러싸인 작은 틈만 메움
  // 이웃 8칸 중 5칸 이상이 민 칸이면 메움 → 나란히 민 줄 사이 틈은 메워지고, 민 길 가장자리는 그대로
  function fillGaps() {
    const N = boardN(), near = new Set();
    for (const n of changed) {
      const i = n % N, j = (n - i) / N;
      for (let b = Math.max(0, j - 2); b <= Math.min(N - 1, j + 2); b++)
        for (let a = Math.max(0, i - 2); a <= Math.min(N - 1, i + 2); a++) near.add(b * N + a);
    }
    changed.clear();
    let filled = 0;
    for (let pass = 0; pass < 2; pass++) {
      const add = [];
      for (const n of near) {
        if (grid[n] < 0 || live[n] === '1') continue;
        const i = n % N, j = (n - i) / N;
        let around = 0;
        for (let b = j - 1; b <= j + 1; b++) for (let a = i - 1; a <= i + 1; a++) {
          if ((a !== i || b !== j) && a >= 0 && b >= 0 && a < N && b < N && live[b * N + a] === '1') around++;
        }
        if (around >= 5) add.push(n);
      }
      for (const n of add) live[n] = '1';
      filled += add.length;
      if (!add.length) break;
    }
    if (filled) { pileDirty = true; tone(260, 200, 0.18, 0.08, 'sawtooth'); }
    return filled;
  }
  function pileLayer() {
    const px = Math.ceil(geo.B * lsc());
    if (pileCv.width !== px) { pileCv.width = pileCv.height = px; pileDirty = true; }
    if (pileDirty) { renderPile(pileCv, geo.k * lsc(), live); pileDirty = false; }
    return pileCv;
  }
  return {
    enter() {
      grid = computeGrid();
      const N = boardN();
      if (!state.shave || state.shave.length !== N * N) state.shave = '0'.repeat(N * N);
      live = state.shave.split(''); history = []; changed.clear(); dust = []; pileDirty = true;
      flip = 0; tone(220, 520, 0.4, 0.12, 'triangle'); buzz(15);
      show('본드가 말랐어요. 프레임에서 떼어 앞면으로 뒤집었어요. 영역마다 길게 남길지, 짧게 밀지 골라요');
    },
    leave() { motorSound.stop(); if (live) state.shave = live.join(''); saveDraft(); },
    down(e, p) {
      if (flip < 1 || pos) return;
      history.push(live.join('')); if (history.length > 30) history.shift();
      pos = p; lastCm = toCm(p); travel = 0; snipped = 0;
      if (tool === 'clip') { motorSound.start(); buzz(25); }
      work(p);
    },
    move(e, p) {
      if (!pos) return;
      pos = p; work(p);
      if (tool === 'clip' && Math.random() < 0.25) buzz(10);
    },
    cancel() {   // 두 번째 손가락이 닿음: 방금 민 곳은 없던 일로
      if (!pos) return;
      pos = null; lastCm = null; motorSound.stop(); changed.clear();
      if (history.length) { live = history.pop().split(''); pileDirty = true; }
    },
    up() {
      if (!pos) return;
      pos = null; lastCm = null; motorSound.stop();
      const filled = tool === 'clip' ? fillGaps() : 0;
      if (history.length && history[history.length - 1] === live.join('')) history.pop();
      state.shave = live.join(''); saveDraft();
      show(filled ? '민 곳 사이 작은 틈은 같이 밀어 줬어요' : null);
    },
    draw(dt) {
      const { ox, oy, B } = geo;
      if (flip < 1) {          // 프레임에서 떼어 뒤집기
        flip = Math.min(1, flip + dt * 1.1);
        const t = flip, sx = -Math.cos(Math.PI * t), lift = Math.sin(Math.PI * t) * 18;
        ctx.globalAlpha = 1 - Math.min(1, t * 2);
        ctx.fillStyle = '#b8875a'; ctx.beginPath(); ctx.roundRect(ox - 12, oy - 12, B + 24, B + 24, 6); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.save(); ctx.translate(ox + B / 2, oy + B / 2 - lift); ctx.scale(sx, 1); ctx.translate(-B / 2, -B / 2);
        ctx.fillStyle = 'rgba(40, 28, 16, .2)'; ctx.fillRect(6, 10 + lift, B, B);
        drawFabric(ctx, 0, 0, B, B, geo.k);
        if (sx < 0) {            // 뒷면: 쏜 실땀 + 마른 본드 막 (뒤집혀 보이지 않게 한 번 더 뒤집어 그림)
          ctx.save(); ctx.translate(B, 0); ctx.scale(-1, 1);
          drawFabric(ctx, 0, 0, B, B, geo.k);
          ctx.drawImage(backLayer(), 0, 0, B, B);
          ctx.globalAlpha = 0.35; ctx.globalCompositeOperation = 'source-atop';
          ctx.fillStyle = '#f6f2e8'; ctx.fillRect(0, 0, B, B);
          ctx.restore();
        } else ctx.drawImage(pileLayer(), 0, 0, B, B);
        ctx.restore();
        return;
      }
      ctx.fillStyle = 'rgba(40, 28, 16, .18)'; ctx.fillRect(ox + 5, oy + 8, B, B);
      drawFabric(ctx, ox, oy, B, B, geo.k);
      ctx.drawImage(pileLayer(), ox, oy, B, B);
      // 실 먼지
      for (const d of dust) {
        d.life -= dt; d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 160 * dt; d.vx *= 0.96;
        ctx.globalAlpha = Math.max(0, Math.min(1, d.life * 2));
        ctx.fillStyle = d.hex; ctx.fillRect(d.x, d.y, d.r * 2, d.r);
      }
      ctx.globalAlpha = 1;
      dust = dust.filter(d => d.life > 0);
      if (pos) drawTool(pos);
    }
  };

  function drawTool(p) {
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(zu(), zu()); ctx.translate(6, -30);   // 확대해도 손가락 크기 그대로
    if (tool === 'clip') {        // 바리깡
      ctx.rotate(0.35 + Math.sin(time * 90) * 0.02);
      ctx.fillStyle = '#5b6770'; ctx.beginPath(); ctx.roundRect(-11, -52, 22, 50, 9); ctx.fill();
      ctx.fillStyle = '#c9d0d4'; ctx.fillRect(-12, -4, 24, 8);
      ctx.fillStyle = '#8e989e';
      for (let i = -10; i <= 8; i += 4) ctx.fillRect(i, 4, 2, 6);
      ctx.fillStyle = '#9fd18b'; ctx.beginPath(); ctx.arc(0, -40, 3, 0, TAU); ctx.fill();
    } else {                      // 가위
      ctx.rotate(-0.6);
      const open = Math.abs(Math.sin(time * 18)) * 0.25 + 0.08;
      ctx.strokeStyle = '#7A2E2E'; ctx.lineWidth = 4;
      for (const s of [-1, 1]) {
        ctx.save(); ctx.rotate(s * open);
        ctx.fillStyle = '#c9d0d4'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(3 * s, 2); ctx.lineTo(1 * s, 30); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.arc(7 * s, -14, 7, 0, TAU); ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  }
})();
