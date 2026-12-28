'use strict';
/* ===== 연출 단계: 2 원단 걸기, 4 스케치, 7 본드 바르기 =====
   실물 모양에는 영향이 없고 손맛만 줌. 스케치 선만 5단계에서 연하게 보여 줌. */

/* ----- 2. 원단 걸기: 타카로 둘레 8곳을 콕콕 박아 팽팽하게 ----- */
const fabricStep = (() => {
  let spots = [], done = 0, shake = 0, pops = [];
  const stapleSound = () => { tone(180, 90, 0.06, 0.3, 'square'); tone(2400, 1800, 0.03, 0.12, 'triangle', 0.01); };
  const drumSound = () => { tone(140, 110, 0.25, 0.35, 'sine'); tone(280, 220, 0.12, 0.1, 'triangle'); };
  function place() {   // 모서리 4곳 + 변 가운데 4곳 (화면 좌표는 매번 geo로 계산)
    const N = boardN(), a = 0.6, b = N - 0.6, m = N / 2;   // 원단 가장자리 (화면 밖으로 안 나가게 안쪽에)
    const at = [[m, a], [m, b], [a, m], [b, m], [a, a], [b, a], [a, b], [b, b]];
    if (spots.length !== 8) spots = at.map(([x, y]) => ({ x, y, on: false }));
    else spots.forEach((s, i) => { s.x = at[i][0]; s.y = at[i][1]; });
  }
  const tight = () => done / 8;
  function show() {
    if (done < 8) {
      setMsg('원단을 프레임에 걸어요. 점선 동그라미를 눌러 타카로 콕콕 고정해요. 팽팽할수록 쏘기 좋아요');
      setExtra(el('p', { class: 'small' }, `고정 ${done} / 8`));
      setActions([{ label: '빨리 넘기기', kind: 'light', on: () => go(3) }]);
    } else {
      setMsg('팽팽해졌어요! 원단을 톡톡 두드려 봐요');
      setExtra(el('p', { class: 'small' }, '북처럼 통통 소리가 나면 잘 걸린 거예요'));
      setActions([{ label: '다음', on: () => go(3) }]);
    }
  }
  return {
    enter() { spots = []; done = 0; place(); show(); },
    resize() { place(); },
    down(e, p) {
      place();
      const { k, ox, oy } = geo;
      for (const s of spots) {
        if (s.on) continue;
        if (Math.hypot(p.x - (ox + s.x * k), p.y - (oy + s.y * k)) < Math.max(26, k * 1.6)) {
          s.on = true; done++; stapleSound(); buzz(15);
          pops.push({ x: ox + s.x * k, y: oy + s.y * k, t: 0 });
          if (done === 8) { chime([523, 659, 784]); show(); } else setExtra(el('p', { class: 'small' }, `고정 ${done} / 8`));
          return;
        }
      }
      const cm = toCm(p), N = boardN();
      if (cm.x > 0 && cm.y > 0 && cm.x < N && cm.y < N) {
        if (done === 8) { drumSound(); buzz(10); shake = 0.25; }
        else { tone(200, 160, 0.08, 0.1); shake = 0.15; }
      }
    },
    draw(dt) {
      const { k, ox, oy, B } = geo, N = boardN(), sag = 1 - tight();
      ctx.fillStyle = '#b8875a';
      ctx.beginPath(); ctx.roundRect(ox - 12, oy - 12, B + 24, B + 24, 6); ctx.fill();
      ctx.fillStyle = '#9d7048'; ctx.fillRect(ox, oy, B, B);              // 프레임 안쪽 빈 곳
      // 원단: 덜 고정됐을수록 가장자리가 안으로 처지고 주름이 짐
      ctx.save();
      const wob = shake > 0 ? Math.sin(shake * 60) * shake * 6 : 0;
      shake = Math.max(0, shake - dt);
      const inset = (i) => (spots[i] && spots[i].on ? 0 : 1) * k * 1.4;
      const t = inset(0), bt = inset(1), l = inset(2), r = inset(3);
      ctx.beginPath();
      ctx.moveTo(ox + (spots[4]?.on ? 0 : k), oy + (spots[4]?.on ? 0 : k));
      ctx.quadraticCurveTo(ox + B / 2, oy + t * 2 + wob, ox + B - (spots[5]?.on ? 0 : k), oy + (spots[5]?.on ? 0 : k));
      ctx.quadraticCurveTo(ox + B - r * 2 + wob, oy + B / 2, ox + B - (spots[7]?.on ? 0 : k), oy + B - (spots[7]?.on ? 0 : k));
      ctx.quadraticCurveTo(ox + B / 2, oy + B - bt * 2 + wob, ox + (spots[6]?.on ? 0 : k), oy + B - (spots[6]?.on ? 0 : k));
      ctx.quadraticCurveTo(ox + l * 2 + wob, oy + B / 2, ox + (spots[4]?.on ? 0 : k), oy + (spots[4]?.on ? 0 : k));
      ctx.closePath(); ctx.clip();
      drawFabric(ctx, ox, oy, B, B, k);
      if (sag > 0) {   // 주름: 사선 그림자
        ctx.strokeStyle = `rgba(90, 70, 50, ${0.18 * sag})`; ctx.lineWidth = k * 0.5;
        for (let i = -2; i < 6; i++) {
          ctx.beginPath(); ctx.moveTo(ox + i * B / 4, oy); ctx.quadraticCurveTo(ox + i * B / 4 + B / 6, oy + B / 2, ox + i * B / 4 - B / 10, oy + B); ctx.stroke();
        }
      }
      ctx.restore();
      // 타카 자리
      for (const s of spots) {
        const x = ox + s.x * k, y = oy + s.y * k;
        if (s.on) {
          ctx.fillStyle = '#8a8f94'; ctx.fillRect(x - 7, y - 2, 14, 4);
          ctx.fillStyle = '#c9ced2'; ctx.fillRect(x - 7, y - 2, 14, 1.5);
        } else {
          ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(200, 60, 50, .85)'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(x, y, 13, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
        }
      }
      for (const p of pops) {
        p.t += dt;
        ctx.strokeStyle = `rgba(255, 255, 255, ${Math.max(0, 1 - p.t * 3)})`; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(p.x, p.y, 10 + p.t * 60, 0, TAU); ctx.stroke();
      }
      pops = pops.filter(p => p.t < 0.35);
      if (N && isMirror() && done === 8) drawHoleMark(0.6);
    }
  };
})();

/* ----- 4. 스케치: 사진에서 자동 밑그림 선 → 펜 연출 → 5단계. 원하면 직접 고치기 -----
   스케치 선은 쏠 때 보는 안내선일 뿐. 실물과 작업 지시서는 5단계에서 쏜 털(state.strokes)이 기준 */
const sketchStep = (() => {
  const MAX_PTS = 4000, ANIM = 2.5, REST = 0.6, ERASE_R = 0.6, MIN_LEN = 1;
  let mode = 'edit', tool = 'pen', t = 0, total = 0, rest = -1;
  let pen = null, lastCm = null, scratchAt = 0, erasing = null, history = [];
  let blink = 0, blinkCells = null, blinkS = 4, blinkM = 0;
  const count = () => state.sketch.reduce((n, s) => n + s.length / 2, 0);
  const scratch = () => tone(2600 + Math.random() * 900, 2200, 0.025, 0.05, 'triangle');
  const hasAuto = () => state.hasPhoto && photoImg && guideOut;
  const copy = () => state.sketch.map(s => s.slice());
  function remember() { history.push(copy()); if (history.length > 30) history.shift(); }
  function edited() { state.sketchAuto = false; }
  function autoLines() {
    state.sketch = guideLines(); state.sketchAuto = true; state.sketchKey = guideKey;
  }
  function startAnim() {
    mode = 'anim'; t = 0; rest = -1; total = state.sketch.reduce((n, s) => n + lineLen(s), 0);
    show();
  }
  function toEdit(msg) { mode = 'edit'; pen = null; erasing = null; show(msg); }
  function show(msg) {
    if (mode === 'anim') {
      setMsg('사진에서 밑그림 선을 뽑아 원단에 그리고 있어요. 다 그리면 바로 쏘기로 넘어가요');
      setExtra(holeNote(), el('p', { class: 'small' }, '스케치 선은 쏠 때 보는 안내선이에요. 실제로 쏜 색과 자리대로 만들어요'));
      setActions([
        { label: '직접 스케치하기', kind: 'light', on: () => { tone(600, 700, 0.06, 0.1); toEdit(); } },
        { label: '바로 쏘기', on: () => go(5) }
      ]);
      return;
    }
    setMsg(msg || (tool === 'pen'
      ? '펜으로 선을 그어요. 선으로 나뉜 칸이 쏠 때 색이 나뉘는 안내가 돼요'
      : '지우개로 지울 선을 문질러요'));
    const tools = el('div', { class: 'chips', role: 'group', 'aria-label': '도구' },
      ...[['pen', '펜'], ['eraser', '지우개']].map(([k, name]) => el('button', {
        type: 'button', class: 'chip tool', 'aria-pressed': String(tool === k),
        on: () => { tool = k; tone(600, 700, 0.05, 0.1); show(); }
      }, name)),
      guideToggle(() => show()));
    const more = el('div', { class: 'row' },
      el('button', { type: 'button', class: 'btn light', disabled: !state.sketch.length, on: () => { remember(); state.sketch = []; edited(); tone(400, 200, 0.12, 0.1); saveDraft(); show('선을 모두 지웠어요'); } }, '모두 지우기'),
      hasAuto() ? el('button', { type: 'button', class: 'btn light', on: () => { remember(); autoLines(); tone(660, 880, 0.1, 0.12); saveDraft(); show('자동 선으로 되돌렸어요'); } }, '자동 선으로 되돌리기') : null);
    setExtra(tools, more, holeNote(), el('p', { class: 'small' }, '1cm보다 짧은 선이나 1cm보다 좁은 칸은 그을 수 없어요. 스케치는 안내선이라 안 그려도 괜찮아요'));
    setActions([
      { label: '되돌리기', kind: 'light', disabled: !history.length, on: () => { state.sketch = history.pop(); edited(); tone(500, 300, 0.08, 0.1); saveDraft(); show(); } },
      { label: state.sketch.length ? '다 그렸어요' : '건너뛰기', on: () => go(5) }
    ]);
  }

  /* 1cm보다 좁은 칸 막기: 선을 벽으로 판을 나눠, 새 선에 닿은 칸 중 폭이 1cm가 안 되는 칸을 찾음 */
  function narrowCells(line) {
    const N = boardN(), S = 8, M = N * S, n = M * M, wall = new Uint8Array(n), fresh = new Uint8Array(n);
    const c = M / 2, rA = areaR() * S;
    if (isMirror()) for (let p = 0; p < n; p++) { const x = p % M, y = (p - x) / M; if (Math.hypot(x + 0.5 - c, y + 0.5 - c) > rA) wall[p] = 1; }
    const paint = (pts, mark) => {
      for (let i = 0; i + 3 < pts.length || (i === 0 && pts.length === 2); i += 2) {
        const ax = pts[i] * S, ay = pts[i + 1] * S, bx = (pts[i + 2] ?? pts[i]) * S, by = (pts[i + 3] ?? pts[i + 1]) * S;
        const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - 1)), x1 = Math.min(M - 1, Math.ceil(Math.max(ax, bx) + 1));
        const y0 = Math.max(0, Math.floor(Math.min(ay, by) - 1)), y1 = Math.min(M - 1, Math.ceil(Math.max(ay, by) + 1));
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
          if (segDist(x + 0.5, y + 0.5, ax, ay, bx, by) <= 0.75) { wall[y * M + x] = 1; mark[y * M + x] = 1; }
        }
      }
    };
    const old = new Uint8Array(n);
    for (const s of state.sketch) if (s !== line) paint(s, old);
    paint(line, fresh);
    const dist = distMap(wall, M), reg = new Int32Array(n).fill(-1), bad = [];
    const TH = 2.5;   // 1cm = 8px. 벽(선 가장자리)에서 2.5px 넘게 떨어진 곳이 있어야 선 사이 폭 1cm
    // ① 선으로 둘러싸인 칸이 통째로 좁음
    for (let p0 = 0; p0 < n; p0++) {
      if (wall[p0] || reg[p0] >= 0) continue;
      const id = p0, cells = [p0], stack = [p0];
      let most = 0, touch = false; reg[p0] = id;
      while (stack.length) {
        const p = stack.pop(), x = p % M;
        most = Math.max(most, dist[p]);
        for (const q of [x > 0 ? p - 1 : -1, x < M - 1 ? p + 1 : -1, p - M, p + M]) {
          if (q < 0 || q >= n) continue;
          if (fresh[q]) touch = true;
          if (!wall[q] && reg[q] < 0) { reg[q] = id; stack.push(q); cells.push(q); }
        }
      }
      if (touch && most < TH) bad.push(...cells);
    }
    // ② 열린 칸이라도 새 선 옆에 폭 1cm가 안 되는 좁은 길이 길게 생김 (나란한 선, 지그재그)
    //    지름 1cm 원이 들어가지 못하는 곳 중 새 선에 붙은 덩어리가 1.5cm²보다 넓으면 막음 (선이 만나는 뾰족한 모서리는 괜찮음)
    const core = new Uint8Array(n);
    for (let p = 0; p < n; p++) core[p] = !wall[p] && dist[p] > TH ? 1 : 0;
    const reach = distMap(core, M), near = distMap(fresh, M), seen = new Uint8Array(n);
    for (let p0 = 0; p0 < n; p0++) {
      if (seen[p0] || wall[p0] || reach[p0] <= TH + 0.5 || near[p0] > 4) continue;
      const cells = [], stack = [p0]; seen[p0] = 1;
      while (stack.length) {
        const p = stack.pop(), x = p % M; cells.push(p);
        for (const q of [x > 0 ? p - 1 : -1, x < M - 1 ? p + 1 : -1, p - M, p + M]) {
          if (q < 0 || q >= n || seen[q] || wall[q] || reach[q] <= TH + 0.5) continue;
          seen[q] = 1; stack.push(q);
        }
      }
      if (cells.length >= 1.5 * S * S) bad.push(...cells);
    }
    // ③ 새 선이 다른 선에 바짝 붙어 나란히 감 (사이에 빈 곳조차 없음). 선이 만나는 곳 한 군데는 괜찮음
    const oldNear = distMap(old, M), hug = new Uint8Array(n);
    for (let p = 0; p < n; p++) if (fresh[p] && oldNear[p] <= 1) hug[p] = 1;
    for (let p0 = 0; p0 < n; p0++) {
      if (hug[p0] !== 1) continue;
      const cells = [], stack = [p0]; hug[p0] = 2;
      while (stack.length) {
        const p = stack.pop(), x = p % M; cells.push(p);
        for (const dy of [-M, 0, M]) for (const dx of [-1, 0, 1]) {
          if ((dx < 0 && x === 0) || (dx > 0 && x === M - 1)) continue;
          const q = p + dy + dx;
          if (q >= 0 && q < n && hug[q] === 1) { hug[q] = 2; stack.push(q); }
        }
      }
      if (cells.length >= 24) bad.push(...cells);
    }
    // ④ 한 선이 되돌아와 제 몸에 바짝 붙어 감 (머리핀 모양). 처음과 끝이 만나 닫히는 건 괜찮음
    const dense = [], along = [];
    for (let i = 0, run = 0; i < line.length; i += 2) {
      if (i) {
        const ax = line[i - 2], ay = line[i - 1], L = Math.hypot(line[i] - ax, line[i + 1] - ay), st = Math.max(1, Math.ceil(L / 0.25));
        for (let k = 1; k <= st; k++) { dense.push(ax + (line[i] - ax) * k / st, ay + (line[i + 1] - ay) * k / st); along.push(run + L * k / st); }
        run += L;
      } else { dense.push(line[0], line[1]); along.push(0); }
    }
    const m = along.length, flag = new Uint8Array(m);
    for (let i = 0; i < m; i++) for (let j = 0; j < m && !flag[i]; j++) {
      if (Math.abs(along[i] - along[j]) > 3 && Math.hypot(dense[i * 2] - dense[j * 2], dense[i * 2 + 1] - dense[j * 2 + 1]) < 0.7) flag[i] = 1;
    }
    for (let i = 0; i < m;) {
      if (!flag[i]) { i++; continue; }
      let j = i; while (j + 1 < m && flag[j + 1]) j++;
      if (along[j] - along[i] >= 1.5) {
        for (let k = i; k <= j; k++) { const x = Math.floor(dense[k * 2] * S), y = Math.floor(dense[k * 2 + 1] * S); if (x >= 0 && y >= 0 && x < M && y < M) bad.push(y * M + x); }
      }
      i = j + 1;
    }
    return bad.length ? { cells: bad, S, M } : null;
  }
  // 지우개: 손가락 둘레의 선만 지우고 나머지는 나눠서 남김 (1cm보다 짧아진 조각도 지움)
  function eraseAt(cm) {
    let hit = false;
    const out = [];
    for (const s of state.sketch) {
      let near = false;
      for (let i = 0; i + 3 < s.length && !near; i += 2) if (segDist(cm.x, cm.y, s[i], s[i + 1], s[i + 2], s[i + 3]) <= ERASE_R) near = true;
      if (!near && !(s.length === 2 && Math.hypot(s[0] - cm.x, s[1] - cm.y) <= ERASE_R)) { out.push(s); continue; }
      hit = true;
      const dense = [s[0], s[1]];   // 0.2cm 간격으로 촘촘히 한 뒤 지우개 안 점을 뺌
      for (let i = 2; i < s.length; i += 2) {
        const ax = s[i - 2], ay = s[i - 1], bx = s[i], by = s[i + 1], steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 0.2));
        for (let k = 1; k <= steps; k++) dense.push(ax + (bx - ax) * k / steps, ay + (by - ay) * k / steps);
      }
      let piece = [];
      const flush = () => { if (piece.length >= 4 && lineLen(piece) >= MIN_LEN) out.push(simplifyLine(piece, 0.05).map(v => +v.toFixed(1))); piece = []; };
      for (let i = 0; i < dense.length; i += 2) {
        if (Math.hypot(dense[i] - cm.x, dense[i + 1] - cm.y) <= ERASE_R) flush(); else piece.push(dense[i], dense[i + 1]);
      }
      flush();
    }
    if (hit) state.sketch = out;
    return hit;
  }
  return {
    enter() {
      ensureGuide(); history = []; tool = 'pen'; blink = 0; pen = null; erasing = null;
      if (hasAuto() && state.sketchAuto) {
        if (!state.sketch.length || state.sketchKey !== guideKey) autoLines();
        saveDraft();
        if (state.sketch.length) { startAnim(); return; }
        toEdit('사진에서 뽑을 선이 없어요. 펜으로 직접 그리거나 건너뛰어요');
        return;
      }
      toEdit(state.sketch.length ? '직접 그린 스케치예요. 더 고치거나 다 그렸어요를 눌러요' : null);
    },
    leave() { pen = null; erasing = null; mode = 'edit'; saveDraft(); },
    canZoom() { return mode === 'edit'; },
    down(e, p) {
      if (mode !== 'edit' || pen || erasing) return;
      const cm = toCm(p), N = boardN();
      if (cm.x < 0 || cm.y < 0 || cm.x > N || cm.y > N) return;
      if (tool === 'eraser') {
        erasing = { before: copy(), hit: false, p };
        if (eraseAt(cm)) erasing.hit = true;
        buzz(5); return;
      }
      if (count() >= MAX_PTS) { setMsg('선이 너무 많아요. 지우개나 되돌리기로 조금 지워 주세요'); return; }
      remember();
      pen = p; lastCm = cm;
      state.sketch.push([+cm.x.toFixed(1), +cm.y.toFixed(1)]); buzz(5);
    },
    move(e, p) {
      if (erasing) {
        erasing.p = p;
        if (eraseAt(toCm(p))) { erasing.hit = true; const now = performance.now(); if (now > scratchAt) { scratchAt = now + 90; tone(900, 600, 0.04, 0.04, 'triangle'); } }
        return;
      }
      if (!pen) return;
      pen = p;
      const N = boardN(), cm = toCm(p);
      cm.x = clamp(cm.x, 0, N); cm.y = clamp(cm.y, 0, N);
      if (Math.hypot(cm.x - lastCm.x, cm.y - lastCm.y) < 0.35 || count() >= MAX_PTS) return;
      state.sketch[state.sketch.length - 1].push(+cm.x.toFixed(1), +cm.y.toFixed(1));
      lastCm = cm;
      const now = performance.now();
      if (now > scratchAt) { scratchAt = now + 70; scratch(); }
    },
    up() {
      if (erasing) {
        if (erasing.hit) { history.push(erasing.before); if (history.length > 30) history.shift(); edited(); saveDraft(); }
        erasing = null; show(); return;
      }
      if (!pen) return;
      pen = null;
      const line = state.sketch[state.sketch.length - 1];
      if (line.length < 4 || lineLen(line) < MIN_LEN) {
        state.sketch.pop(); history.pop();
        tone(300, 240, 0.15, 0.12, 'triangle'); buzz([15, 40, 15]);
        show('선이 너무 짧아요. 1cm보다 길게 그어 주세요'); return;
      }
      const bad = narrowCells(line);
      if (bad) {
        state.sketch.pop(); history.pop();
        blinkCells = bad.cells; blinkS = bad.S; blinkM = bad.M; blink = 1.6;
        tone(300, 240, 0.2, 0.15, 'triangle'); buzz([20, 60, 20]);
        show('1cm보다 좁은 칸이 생겨서 그을 수 없어요. 빨간 곳을 조금 더 넓게 그어 주세요'); return;
      }
      edited(); saveDraft(); show();
    },
    cancel() {   // 두 번째 손가락이 닿음: 방금 그은 선·지운 것은 없던 일로
      if (pen) { pen = null; state.sketch.pop(); history.pop(); }
      if (erasing) { state.sketch = erasing.before; erasing = null; }
    },
    draw(dt) {
      drawBoard({ photo: 0.45, simple: 0.5 });
      if (mode === 'anim') {
        if (!$('sheet').hidden) dt = 0;   // "이어서 할까요?" 창이 떠 있으면 멈춤
        t = Math.min(ANIM, t + dt);
        const tip = drawSketch(1, total * t / ANIM);
        drawHoleMark();
        if (t < ANIM && tip) {
          drawPen(tip);
          const now = performance.now();
          if (now > scratchAt) { scratchAt = now + 70; scratch(); if (Math.random() < 0.3) buzz(4); }
        }
        if (t >= ANIM) {
          if (rest < 0) { rest = 0; chime([523, 659, 784]); }
          rest += dt;
          if (rest >= REST) { mode = 'edit'; go(5); }
        }
        return;
      }
      drawSketch(1);
      drawHoleMark();
      if (blink > 0 && blinkCells) {
        blink -= dt;
        if (Math.sin(blink * 14) > 0) {
          const { ox, oy } = geo, q = geo.k / blinkS;
          ctx.fillStyle = 'rgba(200, 60, 50, .5)';
          for (const p of blinkCells) { const x = p % blinkM; ctx.fillRect(ox + x * q, oy + (p - x) / blinkM * q, q + 0.3, q + 0.3); }
        }
      }
      if (pen) drawPen(pen);
      if (erasing) {   // 지우개 둘레
        ctx.save(); ctx.lineWidth = 2 * zu(); ctx.strokeStyle = 'rgba(60, 50, 40, .7)'; ctx.fillStyle = 'rgba(255, 255, 255, .35)';
        ctx.beginPath(); ctx.arc(erasing.p.x, erasing.p.y, ERASE_R * geo.k, 0, TAU); ctx.fill(); ctx.stroke(); ctx.restore();
      }
    }
  };
})();
function drawPen(p) {
  ctx.save(); ctx.translate(p.x, p.y); ctx.scale(zu(), zu()); ctx.rotate(0.5);
  ctx.fillStyle = '#3c4a66'; ctx.beginPath(); ctx.roundRect(-5, -62, 10, 50, 3); ctx.fill();
  ctx.fillStyle = '#e8e2d4'; ctx.beginPath(); ctx.moveTo(-5, -12); ctx.lineTo(5, -12); ctx.lineTo(0, 0); ctx.fill();
  ctx.restore();
}
// 스케치 선 그리기. upto(cm)를 주면 그 길이까지만 그리고, 펜 끝 자리(화면 px)를 돌려줌
function drawSketch(alpha, upto = Infinity) {
  if (!state.sketch || !state.sketch.length) return null;
  const { k, ox, oy } = geo;
  let left = upto, tip = null;
  ctx.save();
  ctx.globalAlpha = alpha; ctx.strokeStyle = '#2f3d5c'; ctx.lineWidth = Math.max(1.5 * zu(), k * 0.12);
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const s of state.sketch) {
    if (left <= 0) break;
    ctx.beginPath(); ctx.moveTo(ox + s[0] * k, oy + s[1] * k);
    tip = { x: ox + s[0] * k, y: oy + s[1] * k };
    for (let i = 2; i < s.length && left > 0; i += 2) {
      const ax = s[i - 2], ay = s[i - 1], L = Math.hypot(s[i] - ax, s[i + 1] - ay), f = L > left ? left / L : 1;
      const x = ax + (s[i] - ax) * f, y = ay + (s[i + 1] - ay) * f;
      ctx.lineTo(ox + x * k, oy + y * k); left -= L;
      tip = { x: ox + x * k, y: oy + y * k };
    }
    if (s.length === 2) ctx.lineTo(ox + s[0] * k + 0.01, oy + s[1] * k);
    ctx.stroke();
  }
  ctx.restore();
  return tip;
}

/* ----- 7. 본드 바르기: 뒷면을 붓으로 문질러 덮기 ----- */
const glueStep = (() => {
  let need = null, wet = null, covered = 0, total = 0, brush = null, last = null, dry = -1, sloshAt = 0, blink = 0, blinkCells = [];
  const DRY = 2.4;   // 말리는 연출 시간(초)
  const backCv = document.createElement('canvas'), glueCv = document.createElement('canvas'), maskCv = document.createElement('canvas');
  const BR = 1.6;   // 붓 반지름(cm)
  const slosh = () => { tone(110 + Math.random() * 40, 70, 0.12, 0.12, 'sine'); tone(320, 180, 0.06, 0.04, 'triangle'); };   // 쓱싹
  const gaps = () => { const out = []; for (let n = 0; n < need.length; n++) if (need[n] && !wet[n]) out.push(n); return out; };
  function startDry() { dry = 0; tone(300, 600, 0.6, 0.08, 'sine'); show(); }
  function tryDry() {
    const pct = total ? covered / total : 1, g = gaps();
    if (pct < 0.9) {
      blinkCells = g; blink = 2.2; buzz([20, 60, 20]); tone(300, 240, 0.2, 0.15, 'triangle');
      show('여기 실이 빠질 수 있어요! 깜빡이는 곳에도 본드를 발라 주세요');
      return;
    }
    if (g.length) { blinkCells = g; blink = 1.2; }
    startDry();
  }
  function show(msg) {
    const pct = total ? Math.round(covered / total * 100) : 100;
    if (dry >= 0) {
      setMsg('본드가 마르는 중이에요… 시계가 빨리 돌아가요. 마르면 실이 빠지지 않아요');
      setExtra(el('p', { class: 'small' }, `바른 곳 ${pct}%`));
      setActions([{ label: '말리는 중…', disabled: true, on: () => {} }]);
      return;
    }
    setMsg(msg || '건을 쏜 뒷면이에요. 실이 박힌 곳을 붓으로 쓱싹쓱싹 문질러 본드를 골고루 발라요');
    setExtra(el('p', { class: 'small', id: 'gluePct' }, `바른 곳 ${pct}%${pct < 90 ? ' · 90%를 넘기면 말릴 수 있어요' : ''}`));
    setActions([
      { label: '빨리 넘기기', kind: 'light', on: () => go(8) },
      { label: '말리기', disabled: !covered, on: tryDry }
    ]);
  }
  function paint(cm) {   // 붓이 닿은 털 칸을 본드 칸으로
    const N = boardN(); let added = 0;
    for (let j = Math.floor(cm.y - BR); j <= Math.ceil(cm.y + BR); j++)
      for (let i = Math.floor(cm.x - BR); i <= Math.ceil(cm.x + BR); i++) {
        if (i < 0 || j < 0 || i >= N || j >= N) continue;
        const n = j * N + i;
        if (!need[n] || wet[n] || Math.hypot(i + 0.5 - cm.x, j + 0.5 - cm.y) > BR) continue;
        wet[n] = 1; covered++; added++;
      }
    // 본드 층에 붓 자국 (거울처럼 뒤집힌 뒷면 좌표 그대로)
    const g = glueCv.getContext('2d'), kk = glueCv.width / N;
    g.fillStyle = '#fbfaf4';
    g.beginPath(); g.arc(cm.x * kk, cm.y * kk, BR * kk, 0, TAU); g.fill();
    return added;
  }
  return {
    enter() {
      const grid = computeGrid(), N = boardN();
      need = new Uint8Array(N * N); wet = new Uint8Array(N * N); covered = 0; total = 0; dry = -1;
      for (let n = 0; n < N * N; n++) if (grid[n] >= 0) { need[n] = 1; total++; }   // 실이 박힌 칸
      backCv.width = 0; glueCv.width = glueCv.height = N * 12;
      show();
    },
    resize() { backCv.width = 0; },
    down(e, p) { if (dry >= 0) return; brush = p; last = toCm(p); paint(last); slosh(); buzz(6); },
    move(e, p) {
      if (!brush || dry >= 0) return;
      brush = p;
      const cm = toCm(p), d = Math.hypot(cm.x - last.x, cm.y - last.y);
      const n = Math.max(1, Math.ceil(d / 0.5));
      let added = 0;
      for (let t = 1; t <= n; t++) added += paint({ x: lerp(last.x, cm.x, t / n), y: lerp(last.y, cm.y, t / n) });
      last = cm;
      const now = performance.now();
      if (d > 0.2 && now > sloshAt) { sloshAt = now + 140; slosh(); if (added) buzz(4); }
      const pct = $('gluePct'); if (pct) pct.textContent = `바른 곳 ${Math.round(covered / total * 100)}%`;
    },
    up() {
      if (!brush) return;
      brush = null;
      if (covered / total >= 0.9 && dry < 0) chime([523, 659]);
      show();
    },
    draw(dt) {
      const { k, ox, oy, B } = geo;
      const px = Math.ceil(B * dpr);
      if (backCv.width !== px) {   // 뒷면: 5단계에서 쏜 실땀 그대로
        backCv.width = backCv.height = px;
        const b = backCv.getContext('2d');
        drawFabric(b, 0, 0, px, px, k * dpr);
        b.drawImage(backLayer(), 0, 0, px, px);
      }
      ctx.fillStyle = '#b8875a';
      ctx.beginPath(); ctx.roundRect(ox - 12, oy - 12, B + 24, B + 24, 6); ctx.fill();
      ctx.drawImage(backCv, ox, oy, B, B);
      // 본드는 털이 박힌 곳에만 묻게 (뒷면 털 모양으로 가림)
      const shine = dry >= 0 ? Math.max(0, 1 - dry / 1.6) : 1;
      if (maskCv.width !== px) maskCv.width = maskCv.height = px;
      const m = maskCv.getContext('2d');
      m.globalCompositeOperation = 'source-over'; m.clearRect(0, 0, px, px);
      m.drawImage(glueCv, 0, 0, px, px);
      m.globalCompositeOperation = 'destination-in';
      m.drawImage(backLayer(), 0, 0, px, px);
      ctx.save();
      ctx.globalAlpha = 0.3 + 0.25 * shine;            // 젖었을 때 더 하얗고, 마르면 투명해짐
      ctx.drawImage(maskCv, ox, oy, B, B);
      ctx.globalAlpha = 0.2 * shine;                    // 젖은 반짝임
      ctx.drawImage(maskCv, ox - 1.5, oy - 1.5, B, B);
      ctx.restore();
      if (brush) {   // 붓
        ctx.save(); ctx.translate(brush.x, brush.y); ctx.rotate(-0.4);
        ctx.fillStyle = '#c99a5b'; ctx.beginPath(); ctx.roundRect(-5, -80, 10, 50, 4); ctx.fill();
        ctx.fillStyle = '#9aa0a6'; ctx.fillRect(-8, -32, 16, 10);
        ctx.fillStyle = '#f1ede2'; ctx.beginPath(); ctx.moveTo(-8, -22); ctx.lineTo(8, -22); ctx.quadraticCurveTo(4, 4, 0, 6); ctx.quadraticCurveTo(-4, 4, -8, -22); ctx.fill();
        ctx.restore();
      }
      if (blink > 0 && blinkCells.length) {   // 안 바른 곳 깜빡임
        blink -= dt;
        if (Math.sin(blink * 14) > 0) {
          const N = boardN();
          ctx.fillStyle = 'rgba(200, 60, 50, .45)';
          for (const n of blinkCells) ctx.fillRect(ox + (n % N) * k, oy + Math.floor(n / N) * k, k, k);
        }
      }
      if (dry >= 0) {   // 말리기: 시계 바늘이 빠르게 돎
        const before = Math.floor(dry / DRY * 12);
        dry += dt;
        const t = Math.min(1, dry / DRY), cx = ox + B / 2, cy = oy + B / 2, r = Math.min(70, B * 0.22);
        if (Math.floor(t * 12) !== before) tone(1400, 1400, 0.02, 0.06, 'square');   // 째깍
        ctx.fillStyle = 'rgba(255, 252, 244, .92)'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#5a4a3a'; ctx.lineWidth = 4; ctx.stroke();
        ctx.lineWidth = 2;
        for (let i = 0; i < 12; i++) {
          const a = i / 12 * TAU;
          ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r * 0.82, cy + Math.sin(a) * r * 0.82); ctx.lineTo(cx + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.92); ctx.stroke();
        }
        const hand = (a, len, w) => { ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.sin(a) * len, cy - Math.cos(a) * len); ctx.stroke(); };
        hand(t * TAU * 6, r * 0.75, 3);          // 분침: 6바퀴
        hand(t * TAU * 0.5, r * 0.5, 5);         // 시침
        const mins = Math.round(t * 360);
        ctx.fillStyle = '#5a4a3a'; ctx.font = '700 15px "Noto Sans KR", sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(mins < 60 ? `${mins}분` : `${Math.floor(mins / 60)}시간 ${mins % 60 ? (mins % 60) + '분' : ''}`.trim(), cx, cy + r + 24);
        ctx.textAlign = 'left';
        if (dry > DRY) { dry = -1; chime([523, 659, 784]); buzz(15); go(8); }
      }
    }
  };
})();
