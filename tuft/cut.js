'use strict';
/* ===== 9. 마감(거울): 가운데 오려 내기 → 바깥 30cm 정리 → 거울 위에 붙이기 → 벽걸이 고리 ===== */
/* 가운데 구멍 모양은 판 가운데에서 잰 반지름 360개(1도마다)로 기록함: state.cut[각도] = cm
   이렇게 하면 구멍이 둘로 갈라지거나 떨어진 조각이 생길 수 없음 */
const CUT_N = 360;
const HOLE_SLOPE = 0.07;     // 1도마다 반지름이 바뀔 수 있는 최대 폭(cm). 이보다 급하면 뾰족하거나 가는 곳이라 깎음
const holeLo = () => Math.max(holeLimits().min / 2, holeR() - product().wobble);   // 가위가 갈 수 있는 가장 안쪽
const holeHi = () => Math.min(holeLimits().max / 2, holeR() + product().wobble);   // 가장 바깥쪽 (둘레 터프팅 3cm는 남김)
const binOf = (x, y) => {                                    // cm 좌표 → 각도 칸
  const c = boardN() / 2;
  return ((Math.floor((Math.atan2(y - c, x - c) + Math.PI) / TAU * CUT_N) % CUT_N) + CUT_N) % CUT_N;
};
const binAngle = b => (b + 0.5) / CUT_N * TAU - Math.PI;

// 이웃 각도보다 갑자기 커진 곳을 깎음 (한쪽 방향)
function limitSlope(r, s) {
  for (let pass = 0; pass < 3; pass++) {
    for (let b = 0; b < CUT_N * 2; b++) { const i = b % CUT_N, p = (i + CUT_N - 1) % CUT_N; r[i] = Math.min(r[i], r[p] + s); }
    for (let b = CUT_N * 2; b >= 0; b--) { const i = b % CUT_N, n = (i + 1) % CUT_N; r[i] = Math.min(r[i], r[n] + s); }
  }
  return r;
}
// 손으로 오린 구멍 정리: 범위 안으로 넣고, 가늘게 파인 곳(털이 가늘어짐)과 뾰족하게 튀어나온 털 끝을 둘 다 깎음
function smoothHole(r) {
  for (let b = 0; b < CUT_N; b++) r[b] = clamp(r[b], holeLo(), holeHi());
  limitSlope(r, HOLE_SLOPE);                       // 바깥으로 좁게 파인 홈
  for (let b = 0; b < CUT_N; b++) r[b] = -r[b];
  limitSlope(r, HOLE_SLOPE);                       // 안으로 뾰족하게 튀어나온 털
  for (let b = 0; b < CUT_N; b++) r[b] = -r[b];
  for (let pass = 0; pass < 2; pass++) {          // 손떨림 같은 잔 톱니만 살짝 고름 (큰 굴곡은 그대로)
    const o = r.slice();
    for (let b = 0; b < CUT_N; b++) r[b] = (o[(b + CUT_N - 2) % CUT_N] + o[(b + CUT_N - 1) % CUT_N] + o[b] + o[(b + 1) % CUT_N] + o[(b + 2) % CUT_N]) / 5;
  }
  return r;
}
// 지금 구멍 모양 (아직 안 오렸으면 고른 점선 원)
function holeEdge() {
  return state.cut ? Float32Array.from(state.cut) : new Float32Array(CUT_N).fill(holeR());
}
const insideHole = (x, y, e = holeEdge()) => Math.hypot(x - boardN() / 2, y - boardN() / 2) < e[binOf(x, y)];
function edgePath(c, e, k, ox = 0, oy = 0) {
  const m = boardN() / 2;
  c.beginPath();
  for (let b = 0; b < CUT_N; b++) {
    const a = binAngle(b), x = ox + (m + Math.cos(a) * e[b]) * k, y = oy + (m + Math.sin(a) * e[b]) * k;
    if (b) c.lineTo(x, y); else c.moveTo(x, y);
  }
  c.closePath();
}
// 구멍 지름: 가운데를 지나는 지름 180개의 평균, 가장 넓은 곳, 가장 좁은 곳 (0.5cm 단위)
function holeSize(e = holeEdge()) {
  let sum = 0, max = 0, min = Infinity;
  for (let b = 0; b < CUT_N / 2; b++) { const d = e[b] + e[b + CUT_N / 2]; sum += d; max = Math.max(max, d); min = Math.min(min, d); }
  const half = v => Math.round(v * 2) / 2;
  return { avg: half(sum / (CUT_N / 2)), max: half(max), min: half(min) };
}

const cutStep = (() => {
  let phase = 'cut', drawn = null, covered = 0, last = null, pos = null, travel = 0, warnAt = 0;
  let boardCv = null, pieceCv = null, plugCv = null, scrapCv = null, drop = 0, mirrorIn = 0;
  let piece = null, grabbed = null, hook = false, glow = 0, shine = -1;
  const center = () => ({ x: geo.ox + geo.B / 2, y: geo.oy + geo.B / 2 });
  const HOME_S = 0.46;
  const home = () => { const r = outerR() * geo.k * HOME_S; return { x: W - r - 8, y: H - r - 8 }; };

  function boardImage() {            // 털이 박힌 원단 전체 (오리기 전)
    const px = Math.ceil(geo.B * dpr), cv = document.createElement('canvas');
    cv.width = cv.height = px;
    const c = cv.getContext('2d');
    drawFabric(c, 0, 0, px, px, geo.k * dpr);
    const pile = document.createElement('canvas'); pile.width = pile.height = px;
    renderPile(pile, geo.k * dpr); c.drawImage(pile, 0, 0);
    return cv;
  }
  const sizeText = () => { const s = holeSize(); return `구멍 지름 약 ${s.avg}cm (넓은 곳 ${s.max} · 좁은 곳 ${s.min}cm)`; };
  const pctText = () => `오린 둘레 ${Math.round(covered / CUT_N * 100)}% · 점선에서 ${product().wobble}cm 안에서는 손 가는 대로 오려져요`;
  function show(msg) {
    if (phase === 'cut') {
      setMsg(msg || '가위를 점선에 대고 가운데를 한 바퀴 빙 돌며 오려 내요. 손으로 오린 느낌이 그대로 남아요');
      setExtra(el('p', { class: 'small', id: 'cutPct' }, pctText()));
      setActions([
        { label: '다시 오리기', kind: 'light', disabled: !covered, on: reset },
        { label: '점선대로 깔끔하게', on: () => { state.cut = null; drawn = new Float32Array(CUT_N).fill(holeR()); covered = CUT_N; finishCut(); } }
      ]);
    } else if (phase === 'drop' || phase === 'place') {
      setMsg(msg || '오린 터프팅을 끌어다 30cm 거울 위에 딱 맞춰 붙여요');
      setExtra(el('p', { class: 'small' }, sizeText()));
      setActions([{ label: '다시 오리기', kind: 'light', on: reset }]);
    } else if (phase === 'hook') {
      setMsg(msg || '위쪽 점선을 눌러 벽걸이 고리를 달아요');
      setExtra(el('p', { class: 'small' }, sizeText()));
      setActions([{ label: '다시 오리기', kind: 'light', on: reset }]);
    } else {
      setMsg(msg || '거울 완성! 벽에 걸어 볼까요?');
      setExtra(el('p', { class: 'small' }, sizeText()));
      setActions([
        { label: '다시 오리기', kind: 'light', on: reset },
        { label: '완성 보기', on: () => go(10) }
      ]);
    }
  }
  function reset() {
    state.cut = null; phase = 'cut'; drawn = new Float32Array(CUT_N).fill(NaN); covered = 0;
    hook = false; piece = null; grabbed = null; shine = -1; pieceCv = plugCv = scrapCv = null; saveDraft();
    tone(500, 300, 0.1, 0.12); show();
  }
  function setBin(b, r) { if (Number.isNaN(drawn[b])) covered++; drawn[b] = r; }
  function warn(text) {
    const now = performance.now();
    if (now < warnAt) return;
    warnAt = now + 700; buzz([10, 40, 10]); tone(260, 220, 0.12, 0.12, 'triangle'); show(text);
  }
  function cutAt(p) {
    const m = boardN() / 2, cm = toCm(p), r0 = Math.hypot(cm.x - m, cm.y - m);
    const lo = holeLo(), hi = holeHi(), r = clamp(r0, lo, hi), b = binOf(cm.x, cm.y);
    if (r0 < lo - 0.4) warn(lo <= holeLimits().min / 2 + 0.01 ? `구멍은 지름 ${holeLimits().min}cm보다 작게 못 오려요` : `점선에서 ${product().wobble}cm보다 안쪽으로는 못 들어가요`);
    else if (r0 > hi + 0.4) warn(hi >= holeLimits().max / 2 - 0.01 ? `거울 둘레 터프팅 ${product().rim}cm는 남겨야 해서 더 바깥으로는 못 오려요` : `점선에서 ${product().wobble}cm보다 바깥으로는 못 나가요`);
    if (last) {
      let d = b - last.b;
      if (d > CUT_N / 2) d -= CUT_N;
      if (d < -CUT_N / 2) d += CUT_N;
      if (Math.abs(d) <= 40) {
        for (let t = 1; t <= Math.abs(d); t++) setBin((last.b + Math.sign(d) * t + CUT_N) % CUT_N, lerp(last.r, r, t / Math.abs(d)));
      }
      travel += Math.hypot(p.x - last.p.x, p.y - last.p.y);
    }
    setBin(b, r);
    last = { b, r, p };
    const pct = $('cutPct');
    if (pct) pct.textContent = pctText();
    if (travel > geo.k * 1.2) { travel = 0; snipSound(); buzz(6); }
    if (covered >= CUT_N) finishCut();
  }
  // 그림 만들기: 붙일 터프팅(구멍 뚫린 30cm 원), 떨어질 가운데 조각, 정리될 바깥 원단
  function buildPieces() {
    const px = Math.ceil(geo.B * dpr), kk = geo.k * dpr, e = holeEdge(), m = boardN() / 2 * kk;
    pieceCv = renderProduct(px, { glass: false });
    const whole = boardImage();
    plugCv = document.createElement('canvas'); plugCv.width = plugCv.height = px;
    const pc = plugCv.getContext('2d');
    edgePath(pc, e, kk); pc.clip(); pc.drawImage(whole, 0, 0);
    scrapCv = whole;
    const sc = scrapCv.getContext('2d');
    sc.globalCompositeOperation = 'destination-out';
    sc.beginPath(); sc.arc(m, m, outerR() * kk, 0, TAU); sc.fill();
    sc.globalCompositeOperation = 'source-over';
  }
  function finishCut(quiet = false) {
    if (drawn && covered >= CUT_N) state.cut = Array.from(smoothHole(Float32Array.from(drawn)), r => Math.round(r * 10) / 10);
    pos = null; last = null;
    buildPieces();
    phase = 'drop'; drop = 0; mirrorIn = 0; hook = false; shine = -1;
    piece = { ...center(), s: 1, home: false };
    if (quiet) return;
    chime([523, 659, 784]); buzz(20); saveDraft();
    show('싹둑! 가운데가 쏙 빠지고, 바깥 둘레는 30cm 원에 맞춰 정리했어요');
  }
  function snap() {
    const c = center();
    piece.x = c.x; piece.y = c.y; piece.s = 1; piece.home = false; glow = 1; shine = 0;
    tone(320, 160, 0.12, 0.25, 'triangle'); tone(1400, 1800, 0.08, 0.12, 'sine', 0.12); buzz(30);
    phase = 'hook'; show('착! 터프팅을 붙였더니 구멍으로 거울이 반짝 드러났어요. 위쪽 점선을 눌러 벽걸이 고리를 달아요');
  }
  const hookPos = () => ({ x: center().x, y: center().y - (outerR() - 1.4) * geo.k });
  return {
    enter() {
      drawn = new Float32Array(CUT_N).fill(NaN); covered = 0; last = null; pos = null; grabbed = null;
      boardCv = null;
      if (state.cut) { finishCut(true); drop = 1; mirrorIn = 1; phase = 'place'; piece = { ...home(), s: HOME_S, home: true }; show(); }
      else { phase = 'cut'; show(); }
    },
    resize() {   // 화면 크기가 바뀌면 그림만 다시 만들고 하던 곳은 그대로
      boardCv = null;
      if (phase === 'cut') return;
      const keep = phase === 'drop' ? 'place' : phase, h = hook;
      buildPieces(); drop = 1; mirrorIn = 1; phase = keep; hook = h; grabbed = null;
      piece = keep === 'place' ? { ...home(), s: HOME_S, home: true } : { ...center(), s: 1, home: false };
    },
    leave() { saveDraft(); },
    down(e, p) {
      if (phase === 'cut') {
        const cm = toCm(p), m = boardN() / 2, r0 = Math.hypot(cm.x - m, cm.y - m);
        if (Math.abs(r0 - holeR()) > product().wobble + 2) { warn('가위를 점선 가까이에 대고 오려요'); return; }
        pos = p; last = null; travel = 0; cutAt(p); return;
      }
      if (phase === 'place' && piece && Math.hypot(p.x - piece.x, p.y - piece.y) < outerR() * geo.k * piece.s + 10) {
        grabbed = { dx: piece.x - p.x, dy: piece.y - p.y }; piece.home = false; tone(700, 760, 0.05, 0.1); buzz(8); return;
      }
      if (phase === 'hook') {
        const hp = hookPos();
        if (Math.hypot(p.x - hp.x, p.y - hp.y) < 36) {
          hook = true; phase = 'done'; clickSound(); chime([659, 784, 1047]); buzz(20); show();
        } else show('위쪽 점선 동그라미를 눌러요');
      }
    },
    move(e, p) {
      if (phase === 'cut' && pos) { pos = p; cutAt(p); return; }
      if (grabbed) { piece.x = p.x + grabbed.dx; piece.y = p.y + grabbed.dy; }
    },
    up() {
      if (phase === 'cut') { pos = null; last = null; if (covered < CUT_N) show(); return; }
      if (!grabbed) return;
      grabbed = null;
      const c = center();
      if (Math.hypot(piece.x - c.x, piece.y - c.y) < 2.5 * geo.k) snap();
      else show('거울 테두리에 맞춰 조금 더 가운데로 끌어 와요');
    },
    draw(dt) {
      const { ox, oy, B, k } = geo, c = center();
      if (phase === 'cut') {
        if (!boardCv) boardCv = boardImage();
        ctx.fillStyle = 'rgba(40, 28, 16, .18)'; ctx.fillRect(ox + 5, oy + 8, B, B);
        ctx.drawImage(boardCv, ox, oy, B, B);
        ctx.strokeStyle = 'rgba(70, 60, 50, .35)'; ctx.lineWidth = 1.5;          // 거울 30cm 둘레
        ctx.beginPath(); ctx.arc(c.x, c.y, outerR() * k, 0, TAU); ctx.stroke();
        ctx.fillStyle = 'rgba(255, 255, 255, .22)';                              // 가위가 갈 수 있는 띠
        ctx.beginPath(); ctx.arc(c.x, c.y, holeHi() * k, 0, TAU); ctx.arc(c.x, c.y, holeLo() * k, 0, TAU, true); ctx.fill();
        drawHoleMark();
        // 지금까지 오린 선
        ctx.strokeStyle = '#c8402f'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath();
        let open = false;
        for (let b = 0; b <= CUT_N; b++) {
          const i = b % CUT_N, r = drawn[i];
          if (Number.isNaN(r)) { open = false; continue; }
          const a = binAngle(i), x = c.x + Math.cos(a) * r * k, y = c.y + Math.sin(a) * r * k;
          if (open) ctx.lineTo(x, y); else ctx.moveTo(x, y);
          open = true;
        }
        ctx.stroke();
        if (pos) drawShears(pos);
        return;
      }
      ctx.fillStyle = '#efe7d8'; ctx.fillRect(0, 0, W, H);
      // 테이블 위 30cm 거울
      if (phase !== 'drop' || drop > 0.6) {
        mirrorIn = Math.min(1, mirrorIn + dt * 2);
        ctx.globalAlpha = mirrorIn; drawGlass(ctx, c.x, c.y, outerR() * k); ctx.globalAlpha = 1;
        if (phase === 'place') {
          ctx.setLineDash([6, 6]); ctx.strokeStyle = 'rgba(60, 50, 40, .5)'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(c.x, c.y, outerR() * k + 3, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
        }
      }
      // 터프팅 조각: 놓인 자리로 살짝 들려 옮겨 감
      if (piece) {
        if (phase === 'place' && piece.home && !grabbed) {
          const h = home(), t = Math.min(1, dt * 5);
          piece.x = lerp(piece.x, h.x, t); piece.y = lerp(piece.y, h.y, t); piece.s = lerp(piece.s, HOME_S, t);
        } else if (grabbed) piece.s = lerp(piece.s, 1, Math.min(1, dt * 8));
        const s = piece.s, size = B * s, lifted = phase === 'place';
        ctx.save();
        ctx.shadowColor = 'rgba(40, 28, 16, .35)'; ctx.shadowBlur = lifted ? 18 : 6; ctx.shadowOffsetY = lifted ? 10 : 3;
        if (pieceCv) ctx.drawImage(pieceCv, piece.x - size / 2, piece.y - size / 2, size, size);
        ctx.restore();
      }
      // 가운데 조각은 떨어지고, 바깥 원단은 정리되어 사라짐
      if (phase === 'drop') {
        drop = Math.min(1, drop + dt * 0.8);
        if (plugCv) {
          ctx.globalAlpha = Math.max(0, 1 - drop * 1.2);
          ctx.drawImage(plugCv, ox + drop * 14, oy + drop * drop * H * 0.7, B, B);
        }
        if (scrapCv) {
          const g = 1 + drop * 0.12;
          ctx.globalAlpha = Math.max(0, 1 - drop * 1.6);
          ctx.drawImage(scrapCv, c.x - B * g / 2, c.y - B * g / 2, B * g, B * g);
        }
        ctx.globalAlpha = 1;
        if (drop >= 1) { phase = 'place'; piece.home = true; show(); }
      }
      // 붙인 뒤: 구멍으로 드러난 거울에 빛이 쓱 지나감
      if (shine >= 0 && piece && !piece.home) {
        shine = Math.min(1, shine + dt * 0.9);
        ctx.save();
        edgePath(ctx, holeEdge(), k, ox, oy); ctx.clip();
        const x = ox + lerp(-0.3, 1.3, shine) * B, g = ctx.createLinearGradient(x - B * 0.15, oy, x + B * 0.15, oy + B * 0.3);
        g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,.65)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g; ctx.fillRect(ox, oy, B, B);
        ctx.restore();
        if (shine >= 1) shine = -1;
      }
      if (glow > 0) {
        glow = Math.max(0, glow - dt * 1.5);
        ctx.strokeStyle = `rgba(255, 255, 255, ${glow})`; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.arc(c.x, c.y, outerR() * k + (1 - glow) * 20, 0, TAU); ctx.stroke();
      }
      // 벽걸이 고리
      const hp = hookPos();
      if (phase === 'hook') {
        ctx.setLineDash([4, 5]); ctx.strokeStyle = '#7A2E2E'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(hp.x, hp.y, 14 + Math.sin(time * 5) * 2, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      }
      if (hook) {
        ctx.strokeStyle = '#8a7a66'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(hp.x, hp.y - 6, 8, Math.PI, 0); ctx.stroke();
        ctx.fillStyle = '#6f6253'; ctx.beginPath(); ctx.roundRect(hp.x - 10, hp.y - 6, 20, 8, 2); ctx.fill();
      }
    }
  };
  function drawShears(p) {
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(-0.8);
    const open = Math.abs(Math.sin(time * 16)) * 0.3 + 0.05;
    for (const s of [-1, 1]) {
      ctx.save(); ctx.rotate(s * open);
      ctx.fillStyle = '#c9d0d4'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(4 * s, -30); ctx.lineTo(1 * s, -34); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#7A2E2E'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(8 * s, 14, 8, 0, TAU); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }
})();
