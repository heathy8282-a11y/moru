'use strict';
/* ===== 9. 마감: 거울 바깥 오려 내기 → 받침판 → 거울 끼우기 → 벽걸이 고리 ===== */
/* 바깥 모양은 가운데에서 잰 반지름 360개(1도마다)로 기록함: state.cut[각도] = cm
   이렇게 하면 가는 목이나 떨어진 조각이 생길 수 없음 */
const CUT_N = 360;
const rimR = () => product().glass / 2 + product().rim;     // 이보다 안쪽은 못 오림 (거울 둘레 3cm)
const maxR = () => product().maxOuter / 2;                   // 바깥 최대 지름 40cm
const binOf = (x, y) => {                                    // cm 좌표 → 각도 칸
  const c = boardN() / 2;
  return ((Math.floor((Math.atan2(y - c, x - c) + Math.PI) / TAU * CUT_N) % CUT_N) + CUT_N) % CUT_N;
};
const binAngle = b => (b + 0.5) / CUT_N * TAU - Math.PI;

// 각도마다 털이 이어진 끝까지의 거리
function yarnEdge(grid) {
  // 거울 둘레 3cm는 늘 채워져 있으니 그 안쪽 끝에서부터 잼 (거울 자리 바로 옆 칸은 비어 있을 수 있음)
  const N = boardN(), c = N / 2, out = new Float32Array(CUT_N), start = rimR() - 0.5;
  for (let b = 0; b < CUT_N; b++) {
    const a = binAngle(b), dx = Math.cos(a), dy = Math.sin(a);
    let last = rimR();
    for (let r = start; r <= maxR(); r += 0.2) {
      const i = Math.floor(c + dx * r), j = Math.floor(c + dy * r);
      if (i < 0 || j < 0 || i >= N || j >= N || grid[j * N + i] < 0) break;
      last = r;
    }
    out[b] = Math.min(maxR(), last + 0.3);
  }
  return out;
}
// 이웃 각도보다 갑자기 튀어나온 곳(뾰족한 끝, 가는 조각)을 깎음. 1도마다 0.3cm까지만 달라질 수 있음
function limitSlope(r, s = 0.3) {
  for (let pass = 0; pass < 3; pass++) {
    for (let b = 0; b < CUT_N * 2; b++) { const i = b % CUT_N, p = (i + CUT_N - 1) % CUT_N; r[i] = Math.min(r[i], r[p] + s); }
    for (let b = CUT_N * 2; b >= 0; b--) { const i = b % CUT_N, n = (i + 1) % CUT_N; r[i] = Math.min(r[i], r[n] + s); }
  }
  return r;
}
// 최종 바깥선: 털 끝과 오린 선 중 안쪽, 그리고 뾰족한 곳은 깎음
function edgeRadius(grid) {
  const e = yarnEdge(grid);
  if (state.cut) for (let b = 0; b < CUT_N; b++) e[b] = Math.min(e[b], state.cut[b]);
  for (let b = 0; b < CUT_N; b++) e[b] = clamp(e[b], Math.min(rimR(), e[b]), maxR());
  return limitSlope(e);
}
function edgePath(c, e, k, ox = 0, oy = 0) {
  const m = boardN() / 2;
  c.beginPath();
  for (let b = 0; b < CUT_N; b++) {
    const a = binAngle(b), x = ox + (m + Math.cos(a) * e[b]) * k, y = oy + (m + Math.sin(a) * e[b]) * k;
    if (b) c.lineTo(x, y); else c.moveTo(x, y);
  }
  c.closePath();
}
const edgeDiameter = e => { let d = 0; for (let b = 0; b < CUT_N / 2; b++) d = Math.max(d, e[b] + e[b + CUT_N / 2]); return Math.round(d); };

const cutStep = (() => {
  let phase = 'cut', drawn = null, covered = 0, last = null, pos = null, travel = 0, warnAt = 0;
  let boardCv = null, pieceCv = null, restCv = null, drop = 0, glass = null, grabbed = false, hook = false, glow = 0;
  const center = () => ({ x: geo.ox + geo.B / 2, y: geo.oy + geo.B / 2 });

  function boardImage() {            // 털이 박힌 원단 전체 (오리기 전)
    const px = Math.ceil(geo.B * dpr), cv = document.createElement('canvas');
    cv.width = cv.height = px;
    const c = cv.getContext('2d');
    drawFabric(c, 0, 0, px, px, geo.k * dpr);
    const pile = document.createElement('canvas'); pile.width = pile.height = px;
    renderPile(pile, geo.k * dpr); c.drawImage(pile, 0, 0);
    return cv;
  }
  function show(msg) {
    const size = phase === 'cut' ? '' : ` · 바깥 지름 약 ${edgeDiameter(edgeRadius(computeGrid()))}cm`;
    if (phase === 'cut') {
      setMsg(msg || '가위를 대고 거울 둘레를 한 바퀴 빙 돌며 오려요. 거울에서 3cm 안쪽으로는 못 들어가요');
      setExtra(el('p', { class: 'small', id: 'cutPct' }, `오린 둘레 ${Math.round(covered / CUT_N * 100)}% · 바깥은 지름 ${product().maxOuter}cm까지`));
      setActions([
        { label: '다시 오리기', kind: 'light', disabled: !covered, on: reset },
        { label: '쏜 모양 그대로', on: () => { state.cut = null; finishCut(); } }
      ]);
    } else if (phase === 'glass' || phase === 'drop') {
      setMsg(msg || '받침판에 붙였어요. 거울을 끌어다 가운데에 끼워요' + size);
      setExtra();
      setActions([{ label: '다시 오리기', kind: 'light', on: reset }]);
    } else if (phase === 'hook') {
      setMsg(msg || '위쪽 점선을 눌러 벽걸이 고리를 달아요');
      setExtra();
      setActions([{ label: '다시 오리기', kind: 'light', on: reset }]);
    } else {
      setMsg(msg || '거울 완성! 벽에 걸어 볼까요?' + size);
      setExtra();
      setActions([
        { label: '다시 오리기', kind: 'light', on: reset },
        { label: '완성 보기', on: () => go(10) }
      ]);
    }
  }
  function reset() {
    state.cut = null; phase = 'cut'; drawn = new Float32Array(CUT_N).fill(NaN); covered = 0;
    hook = false; glass = null; pieceCv = restCv = null; saveDraft();
    tone(500, 300, 0.1, 0.12); show();
  }
  function setBin(b, r) { if (Number.isNaN(drawn[b])) covered++; drawn[b] = r; }
  function cutAt(p) {
    const m = boardN() / 2, cm = toCm(p), dx = cm.x - m, dy = cm.y - m, r0 = Math.hypot(dx, dy);
    const r = clamp(r0, rimR(), maxR()), b = binOf(cm.x, cm.y), now = performance.now();
    if ((r0 < rimR() - 0.4 || r0 > maxR() + 0.6) && now > warnAt) {
      warnAt = now + 700; buzz([10, 40, 10]); tone(260, 220, 0.12, 0.12, 'triangle');
      show(r0 < rimR() ? '거울 둘레 3cm는 남겨야 해서 더 안쪽으로는 못 오려요' : `바깥은 지름 ${product().maxOuter}cm까지만 돼요`);
    }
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
    if (pct) pct.textContent = `오린 둘레 ${Math.round(covered / CUT_N * 100)}% · 바깥은 지름 ${product().maxOuter}cm까지`;
    if (travel > geo.k * 1.2) { travel = 0; snipSound(); buzz(6); }
    if (covered >= CUT_N) finishCut();
  }
  function finishCut(quiet = false) {
    if (drawn && covered >= CUT_N) state.cut = Array.from(limitSlope(Float32Array.from(drawn)), r => Math.round(r * 10) / 10);
    pos = null; last = null;
    const px = Math.ceil(geo.B * dpr), e = edgeRadius(computeGrid());
    pieceCv = renderProduct(px, { glass: false });
    restCv = boardImage();
    const rc = restCv.getContext('2d');
    rc.globalCompositeOperation = 'destination-out';
    edgePath(rc, e, geo.k * dpr); rc.fill();
    rc.globalCompositeOperation = 'source-over';
    // 가운데 거울 자리 원단도 오려서 같이 떨어짐
    phase = 'drop'; drop = 0; hook = false;
    glass = { x: W - 54, y: H - 54, home: true };
    if (quiet) return;
    chime([523, 659, 784]); buzz(20); saveDraft(); show('싹둑! 바깥 원단을 떼어 내고 받침판에 붙여요');
  }
  function enterGlass() {
    phase = 'glass'; show();
  }
  return {
    enter() {
      drawn = new Float32Array(CUT_N).fill(NaN); covered = 0; last = null; pos = null;
      if (state.cut) { finishCut(true); drop = 1; phase = 'glass'; show(); }
      else { phase = 'cut'; show(); }
      boardCv = null;
    },
    resize() {   // 화면 크기가 바뀌면 그림만 다시 만들고 하던 곳은 그대로
      boardCv = null;
      if (phase === 'cut') return;
      const keep = phase === 'drop' ? 'glass' : phase, h = hook, g = glass;
      finishCut(true); drop = 1; phase = keep; hook = h;
      if (g && !g.home) glass = keep === 'glass' ? { x: clamp(g.x, 0, W), y: clamp(g.y, 0, H), home: false } : { ...center(), home: false };
    },
    leave() { saveDraft(); },
    down(e, p) {
      if (phase === 'cut') { pos = p; last = null; travel = 0; cutAt(p); return; }
      if (phase === 'glass' && glass && Math.hypot(p.x - glass.x, p.y - glass.y) < product().glass / 2 * geo.k + 10) { grabbed = true; glass.home = false; tone(700, 760, 0.05, 0.1); return; }
      if (phase === 'hook') {
        const e = edgeRadius(computeGrid()), hp = { x: center().x, y: center().y - (e[CUT_N / 4 * 3] - 1.2) * geo.k };
        if (Math.hypot(p.x - hp.x, p.y - hp.y) < 36) {
          hook = true; phase = 'done'; clickSound(); chime([659, 784, 1047]); buzz(20); show();
        } else show('위쪽 점선 동그라미를 눌러요');
      }
    },
    move(e, p) {
      if (phase === 'cut' && pos) { pos = p; cutAt(p); return; }
      if (grabbed) { glass.x = p.x; glass.y = p.y; }
    },
    up() {
      if (phase === 'cut') { pos = null; last = null; if (covered < CUT_N) show(); return; }
      if (!grabbed) return;
      grabbed = false;
      const c = center();
      if (Math.hypot(glass.x - c.x, glass.y - c.y) < 2.5 * geo.k) {
        glass.x = c.x; glass.y = c.y; glow = 1;
        clickSound(); tone(1200, 1500, 0.05, 0.2, 'square', 0.06); buzz(30);
        phase = 'hook'; show('딸깍! 거울이 쏙 들어갔어요. 위쪽 점선을 눌러 벽걸이 고리를 달아요');
      } else show('조금 더 가운데로 끌어 와요');
    },
    draw(dt) {
      const { ox, oy, B, k } = geo, c = center();
      if (phase === 'cut') {
        if (!boardCv) boardCv = boardImage();
        ctx.fillStyle = 'rgba(40, 28, 16, .18)'; ctx.fillRect(ox + 5, oy + 8, B, B);
        ctx.drawImage(boardCv, ox, oy, B, B);
        // 오릴 수 있는 범위
        ctx.setLineDash([5, 6]); ctx.lineWidth = 1.5;
        ctx.strokeStyle = 'rgba(122, 46, 46, .55)';
        ctx.beginPath(); ctx.arc(c.x, c.y, rimR() * k, 0, TAU); ctx.stroke();
        ctx.strokeStyle = 'rgba(60, 50, 40, .35)';
        ctx.beginPath(); ctx.arc(c.x, c.y, maxR() * k, 0, TAU); ctx.stroke();
        ctx.setLineDash([]);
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
      const e = edgeRadius(computeGrid());
      // 받침판
      ctx.save(); ctx.translate(3, 5);
      ctx.fillStyle = 'rgba(40, 28, 16, .2)'; edgePath(ctx, e, k, ox, oy); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#d8bf96'; edgePath(ctx, e.map(r => r - 0.6), k, ox, oy); ctx.fill();
      if (pieceCv) ctx.drawImage(pieceCv, ox, oy, B, B);
      // 떼어 낸 원단이 떨어짐
      if (drop < 1 && restCv) {
        drop = Math.min(1, drop + dt * 0.9);
        ctx.globalAlpha = 1 - drop;
        ctx.drawImage(restCv, ox + drop * 20, oy + drop * drop * H * 0.6, B, B);
        ctx.globalAlpha = 1;
        if (drop >= 1 && phase === 'drop') enterGlass();
      }
      // 거울 자리 그림자 + 거울
      const gr = product().glass / 2 * k;
      if (phase !== 'drop') {
        if (phase === 'glass') {
          ctx.setLineDash([6, 6]); ctx.strokeStyle = 'rgba(60, 50, 40, .5)'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(c.x, c.y, gr, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
        }
        const gs = glass && glass.home && !grabbed ? 0.45 : 1;
        if (glass) drawGlass(ctx, glass.x, glass.y, gr * gs);
        if (glow > 0) {
          glow = Math.max(0, glow - dt * 1.5);
          ctx.strokeStyle = `rgba(255, 255, 255, ${glow})`; ctx.lineWidth = 6;
          ctx.beginPath(); ctx.arc(c.x, c.y, gr + (1 - glow) * 20, 0, TAU); ctx.stroke();
        }
      }
      // 벽걸이 고리
      const hy = c.y - (e[CUT_N / 4 * 3] - 1.2) * k;
      if (phase === 'hook') {
        ctx.setLineDash([4, 5]); ctx.strokeStyle = '#7A2E2E'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(c.x, hy, 14 + Math.sin(time * 5) * 2, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      }
      if (hook) {
        ctx.strokeStyle = '#8a7a66'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(c.x, hy - 6, 8, Math.PI, 0); ctx.stroke();
        ctx.fillStyle = '#6f6253'; ctx.beginPath(); ctx.roundRect(c.x - 10, hy - 6, 20, 8, 2); ctx.fill();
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
