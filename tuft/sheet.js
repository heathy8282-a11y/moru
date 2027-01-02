'use strict';
/* ===== 완성품 그림, 벽에 걸어 보기, 작업 지시서 ===== */

// 최종 칸: 거울은 가운데 구멍 안과 바깥 둘레 밖 털을 뺌. edge = 구멍, outer = 바깥 둘레
function finalShape() {
  const g = computeGrid(), cut = new Uint8Array(g.length);
  if (!isMirror()) return { grid: g, cut, count: 0, edge: null, outer: null };
  const N = boardN(), edge = holeEdge(), outer = outerEdge(g), out = g.slice();
  let count = 0;
  for (let n = 0; n < g.length; n++) {
    if (g[n] < 0) continue;
    const x = n % N + 0.5, y = Math.floor(n / N) + 0.5;
    if (insideHole(x, y, edge) || outsideOuter(x, y, outer.map(r => r + 0.35))) { out[n] = -1; cut[n] = 1; count++; }
  }
  return { grid: out, cut, count, edge, outer };
}
// 잘려 나가지 않고 남는 펀치니들 고리
function keptDots() {
  if (!isMirror()) return state.dots;
  const outer = outerEdge();
  return state.dots.filter(d => !insideHole(d[0], d[1]) && !outsideOuter(d[0], d[1], outer));
}

// 완성품 앞모습. 돌려주는 캔버스 한 변 = px
function renderProduct(px, opts = {}) {
  const N = boardN(), cv = document.createElement('canvas');
  cv.width = cv.height = px;
  const c = cv.getContext('2d');
  if (isMirror()) {
    const k = px / N, grid = computeGrid(), edge = holeEdge(), outer = outerEdge(grid);
    const yarn = document.createElement('canvas'); yarn.width = yarn.height = px;
    const yc = yarn.getContext('2d');
    yc.fillStyle = '#e9e0cc';                   // 털 사이로 보이는 받침
    for (let n = 0; n < grid.length; n++) if (grid[n] >= 0) yc.fillRect((n % N) * k, Math.floor(n / N) * k, k, k);
    renderYarnInto(yc, k);
    const mask = document.createElement('canvas'); mask.width = mask.height = px;   // 오려 낸 모양
    const mc = mask.getContext('2d'); mc.fillStyle = '#000';
    for (let n = 0; n < grid.length; n++) if (grid[n] >= 0) {
      mc.beginPath(); mc.arc((n % N + 0.5) * k, (Math.floor(n / N) + 0.5) * k, 0.78 * k, 0, TAU); mc.fill();
    }
    mc.globalCompositeOperation = 'destination-in'; mc.fillStyle = '#000';   // 바깥 둘레 오린 선 안쪽만
    edgePath(mc, outer, k); mc.fill();
    mc.globalCompositeOperation = 'destination-out';                          // 가운데 오린 구멍
    edgePath(mc, edge, k); mc.fill();
    yc.globalCompositeOperation = 'destination-in'; yc.drawImage(mask, 0, 0);
    if (opts.board !== false) {                                               // 같은 모양으로 자른 받침판
      c.fillStyle = '#d8bf96'; edgePath(c, outer, k); c.fill();
      c.strokeStyle = '#b89668'; c.lineWidth = Math.max(1, k * 0.15); c.stroke();
    }
    if (opts.glass !== false) drawGlass(c, px / 2, px / 2, glassR() * k);    // 받침판 위 30cm 거울
    c.drawImage(yarn, 0, 0);
  } else {
    const wood = 2.2, k = px / (N + wood * 2), o = wood * k, inner = N * k;
    const g = c.createLinearGradient(0, 0, px, px);
    g.addColorStop(0, shade(product().wood, 0.12)); g.addColorStop(1, shade(product().wood, -0.12));
    c.fillStyle = g; c.fillRect(0, 0, px, px);
    c.strokeStyle = 'rgba(120, 80, 40, .18)'; c.lineWidth = Math.max(1, k * 0.08);
    for (let t = 0; t < 7; t++) {                 // 나뭇결
      c.beginPath(); c.moveTo(0, (t + 0.5) * px / 7 + Math.sin(t) * k); c.bezierCurveTo(px / 3, (t + 0.3) * px / 7, px * 2 / 3, (t + 0.8) * px / 7, px, (t + 0.5) * px / 7); c.stroke();
    }
    c.fillStyle = '#f2ece0'; c.fillRect(o, o, inner, inner);
    c.save(); c.translate(o, o);
    c.beginPath(); c.rect(0, 0, inner, inner); c.clip();
    renderYarnInto(c, k);
    c.restore();
    c.strokeStyle = 'rgba(70, 45, 20, .35)'; c.lineWidth = Math.max(1, k * 0.25);
    c.strokeRect(o, o, inner, inner);
  }
  return cv;
}
function renderYarnInto(c, k) {
  const tmp = document.createElement('canvas'); tmp.width = tmp.height = Math.ceil(boardN() * k);
  renderPile(tmp, k);
  c.drawImage(tmp, 0, 0);
}
function drawGlass(c, x, y, r) {
  c.save();
  c.fillStyle = 'rgba(60, 45, 30, .25)';
  c.beginPath(); c.arc(x, y + r * 0.03, r * 1.02, 0, TAU); c.fill();
  const g = c.createLinearGradient(x - r, y - r, x + r, y + r);
  g.addColorStop(0, '#f4f7f8'); g.addColorStop(0.45, '#c9d3d8'); g.addColorStop(1, '#9fadb5');
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  c.strokeStyle = 'rgba(255, 255, 255, .7)'; c.lineWidth = r * 0.08; c.lineCap = 'round';
  c.beginPath(); c.moveTo(x - r * 0.45, y + r * 0.1); c.lineTo(x + r * 0.05, y - r * 0.45); c.stroke();
  c.lineWidth = r * 0.04;
  c.beginPath(); c.moveTo(x - r * 0.2, y + r * 0.35); c.lineTo(x + r * 0.3, y - r * 0.15); c.stroke();
  c.restore();
}

/* ===== 새집 벽에 걸어 보기 ===== */
const ROOMS = ['거실', '현관', '침실'];
function drawRoom(c, w, h, room, art) {
  const floorY = h * 0.8, cm = Math.min(w / 140, floorY / 175);   // 벽 폭 140cm 쯤을 실제 비율로
  const walls = ['#efe6d8', '#e7e0d5', '#ecdfd6'];
  c.fillStyle = walls[room]; c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(255, 255, 255, .25)';
  for (let x = 0; x < w; x += 18 * cm) c.fillRect(x, 0, 1, floorY);
  // 바닥
  if (room === 1) {
    c.fillStyle = '#c9c4bb'; c.fillRect(0, floorY, w, h - floorY);
    c.strokeStyle = 'rgba(90, 80, 70, .25)'; c.lineWidth = 1;
    for (let x = 0; x < w; x += 30 * cm) { c.beginPath(); c.moveTo(x, floorY); c.lineTo(x - 20 * cm, h); c.stroke(); }
  } else {
    c.fillStyle = room ? '#b98e64' : '#c79c6c'; c.fillRect(0, floorY, w, h - floorY);
    c.strokeStyle = 'rgba(90, 60, 30, .2)'; c.lineWidth = 1;
    for (let y = floorY + 8 * cm; y < h; y += 9 * cm) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
  }
  c.fillStyle = 'rgba(0, 0, 0, .08)'; c.fillRect(0, floorY - 3, w, 6);
  const round = (x, y, ww, hh, r, fill) => { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, ww, hh, r); c.fill(); };
  let artY;
  if (room === 0) {          // 소파와 화분
    round(w / 2 - 80 * cm, floorY - 70 * cm, 160 * cm, 48 * cm, 14 * cm, '#a8b59c');
    round(w / 2 - 88 * cm, floorY - 44 * cm, 176 * cm, 40 * cm, 12 * cm, '#97a68b');
    round(w / 2 - 62 * cm, floorY - 58 * cm, 34 * cm, 26 * cm, 8 * cm, '#e9cf9a');
    c.fillStyle = '#6d4a32'; c.fillRect(w / 2 - 78 * cm, floorY - 6 * cm, 4 * cm, 6 * cm); c.fillRect(w / 2 + 74 * cm, floorY - 6 * cm, 4 * cm, 6 * cm);
    round(w - 26 * cm, floorY - 32 * cm, 20 * cm, 32 * cm, 4 * cm, '#c8805a');
    c.fillStyle = '#6f9c6a';
    for (let i = 0; i < 6; i++) { c.beginPath(); c.ellipse(w - 16 * cm + (i - 2.5) * 5 * cm, floorY - 48 * cm - (i % 2) * 12 * cm, 6 * cm, 16 * cm, (i - 2.5) * 0.3, 0, TAU); c.fill(); }
    artY = floorY - 70 * cm - 60 * cm;
  } else if (room === 1) {   // 신발장과 문
    round(-10 * cm, floorY - 210 * cm, 50 * cm, 210 * cm, 2 * cm, '#d9cbb6');
    c.fillStyle = '#b79c78'; c.beginPath(); c.arc(30 * cm, floorY - 100 * cm, 2.4 * cm, 0, TAU); c.fill();
    round(w / 2 - 50 * cm, floorY - 85 * cm, 100 * cm, 85 * cm, 3 * cm, '#c39a6b');
    c.strokeStyle = 'rgba(80, 50, 25, .35)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(w / 2, floorY - 80 * cm); c.lineTo(w / 2, floorY - 5 * cm); c.stroke();
    round(w / 2 - 30 * cm, floorY - 98 * cm, 14 * cm, 13 * cm, 3 * cm, '#7f8f9c');
    artY = floorY - 85 * cm - 65 * cm;
  } else {                   // 침대
    round(w / 2 - 75 * cm, floorY - 105 * cm, 150 * cm, 70 * cm, 18 * cm, '#b48b67');
    round(w / 2 - 82 * cm, floorY - 48 * cm, 164 * cm, 44 * cm, 10 * cm, '#f5efe4');
    round(w / 2 - 82 * cm, floorY - 30 * cm, 164 * cm, 26 * cm, 8 * cm, '#e2c7bb');
    round(w / 2 - 60 * cm, floorY - 66 * cm, 50 * cm, 24 * cm, 10 * cm, '#fbf7ef');
    round(w / 2 + 10 * cm, floorY - 66 * cm, 50 * cm, 24 * cm, 10 * cm, '#fbf7ef');
    round(w - 30 * cm, floorY - 50 * cm, 26 * cm, 50 * cm, 3 * cm, '#c39a6b');
    c.fillStyle = '#f3d79a'; c.beginPath(); c.moveTo(w - 26 * cm, floorY - 62 * cm); c.lineTo(w - 8 * cm, floorY - 62 * cm); c.lineTo(w - 12 * cm, floorY - 78 * cm); c.lineTo(w - 22 * cm, floorY - 78 * cm); c.fill();
    artY = floorY - 105 * cm - 55 * cm;
  }
  // 작품: 실제 크기대로 (거울은 가장 넓은 폭, 액자는 34cm)
  const real = isMirror() ? outerSize().width : 34.4;
  const drawn = (isMirror() ? boardN() : 34.4) * cm;   // 거울 그림은 작업판 45cm 전체
  const cx = w / 2, cy = Math.max(real * cm * 0.6 + 20, artY);
  c.strokeStyle = 'rgba(90, 70, 50, .55)'; c.lineWidth = 1.5;
  c.beginPath(); c.moveTo(cx - real * cm * 0.22, cy - real * cm * 0.38); c.lineTo(cx, cy - real * cm * 0.62); c.lineTo(cx + real * cm * 0.22, cy - real * cm * 0.38); c.stroke();
  c.fillStyle = '#8a7a66'; c.beginPath(); c.arc(cx, cy - real * cm * 0.62, 2.5, 0, TAU); c.fill();
  c.save();
  c.shadowColor = 'rgba(60, 40, 20, .3)'; c.shadowBlur = 14; c.shadowOffsetY = 6;
  c.drawImage(art, cx - drawn / 2, cy - drawn / 2, drawn, drawn);
  c.restore();
}

/* ===== 작업 지시서: 이미지 한 장 ===== */
function workOrder() {
  const W = 1080, N = boardN(), cs = Math.floor(860 / N), gw = cs * N;
  const { grid, cut, count, edge, outer } = finalShape();
  const tplH = isMirror() ? gw + 300 : 0;                   // 받침판 본
  const H = 290 + gw + 210 + state.slots.length * 54 + 330 + 300 + tplH;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  const font = (s, b = 400) => `${b} ${s}px "Noto Sans KR", system-ui, sans-serif`;
  c.fillStyle = '#fffdf8'; c.fillRect(0, 0, W, H);
  c.fillStyle = '#2e2924'; c.font = font(44, 700); c.fillText('작업 지시서', 60, 86);
  c.font = font(24); c.fillStyle = '#6b6055';
  const d = new Date();
  c.fillText(`이불속공방 · ${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`, 60, 126);
  c.fillStyle = '#2e2924'; c.font = font(28, 700);
  const hs = isMirror() ? holeSize(edge) : null, os = isMirror() ? outerSize(outer) : null;
  const size = isMirror() ? `거울 지름 ${product().glass}cm · 가장 넓은 폭 ${os.width}cm · 구멍 지름 약 ${hs.avg}cm` : `${product().size}cm 정사각 · 소나무색 원목 액자`;
  c.fillText(`${product().name}`, 60, 180);
  c.font = font(24); c.fillText(size, 60, 216);
  if (hs) {
    c.font = font(21); c.fillStyle = '#6b6055';
    c.fillText(`바깥: 가로 ${os.w}cm · 세로 ${os.h}cm (${state.outer ? '손님이 오린 모양' : '아직 안 오림: 털 모양 그대로'})`, 60, 248);
    c.fillText(`구멍: 넓은 곳 ${hs.max}cm · 좁은 곳 ${hs.min}cm · 처음 고른 크기 ${state.hole}cm (${state.cut ? '손님이 손으로 오린 모양' : '아직 안 오림: 점선 원 그대로'})`, 60, 278);
  }

  // 색 영역 그림 (1칸 = 1cm, 굵은 선 = 5cm)
  const gx = (W - gw) / 2, gy = 300;
  c.fillStyle = '#f3eee4'; c.fillRect(gx, gy, gw, gw);
  for (let n = 0; n < grid.length; n++) {
    const i = n % N, j = Math.floor(n / N);
    if (grid[n] >= 0) { c.fillStyle = YARN[state.slots[grid[n]]].hex; c.fillRect(gx + i * cs, gy + j * cs, cs, cs); }
    else if (cut[n]) { c.fillStyle = 'rgba(200, 60, 50, .18)'; c.fillRect(gx + i * cs, gy + j * cs, cs, cs); }
    else if (!inArea(i, j)) { c.fillStyle = '#e4ddd0'; c.fillRect(gx + i * cs, gy + j * cs, cs, cs); }
  }
  if (hasShave()) {               // 짧게 밀 곳: 빗금
    c.save(); c.strokeStyle = 'rgba(0, 0, 0, .55)'; c.lineWidth = 1.5;
    for (let n = 0; n < grid.length; n++) if (grid[n] >= 0 && state.shave[n] === '1') {
      const x = gx + (n % N) * cs, y = gy + Math.floor(n / N) * cs;
      c.beginPath(); c.moveTo(x, y + cs); c.lineTo(x + cs, y); c.moveTo(x, y + cs / 2); c.lineTo(x + cs / 2, y); c.moveTo(x + cs / 2, y + cs); c.lineTo(x + cs, y + cs / 2); c.stroke();
    }
    c.restore();
  }
  c.lineWidth = 1;
  for (let t = 0; t <= N; t++) {
    c.strokeStyle = t % 5 ? 'rgba(0, 0, 0, .08)' : 'rgba(0, 0, 0, .3)';
    c.beginPath(); c.moveTo(gx + t * cs, gy); c.lineTo(gx + t * cs, gy + gw); c.moveTo(gx, gy + t * cs); c.lineTo(gx + gw, gy + t * cs); c.stroke();
  }
  // 칸에 실 칸 번호(1~5)
  c.font = font(Math.max(9, cs * 0.5), 700); c.textAlign = 'center'; c.textBaseline = 'middle';
  for (let n = 0; n < grid.length; n++) if (grid[n] >= 0) {
    const hex = YARN[state.slots[grid[n]]].hex, dark = parseInt(hex.slice(1, 3), 16) * 0.3 + parseInt(hex.slice(3, 5), 16) * 0.59 + parseInt(hex.slice(5, 7), 16) * 0.11 < 120;
    c.fillStyle = dark ? 'rgba(255,255,255,.7)' : 'rgba(0,0,0,.45)';
    c.fillText(String(grid[n] + 1), gx + (n % N + 0.5) * cs, gy + (Math.floor(n / N) + 0.5) * cs);
  }
  c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  if (isMirror()) {
    c.strokeStyle = '#2e2924'; c.lineWidth = 2;                       // 거울 30cm
    c.beginPath(); c.arc(gx + gw / 2, gy + gw / 2, glassR() * cs, 0, TAU); c.stroke();
    c.strokeStyle = '#2f5fb3'; c.lineWidth = 4;                       // 오려 낼 바깥 둘레
    edgePath(c, outer, cs, gx, gy); c.stroke();
    c.strokeStyle = 'rgba(46, 41, 36, .55)'; c.lineWidth = 2; c.setLineDash([10, 8]);   // 처음 고른 점선
    c.beginPath(); c.arc(gx + gw / 2, gy + gw / 2, holeR() * cs, 0, TAU); c.stroke();
    c.setLineDash([]);
    c.strokeStyle = '#c8402f'; c.lineWidth = 4;                       // 오려 낼 구멍
    edgePath(c, edge, cs, gx, gy); c.stroke();
    c.font = font(22, 700); c.fillStyle = '#c8402f'; c.textAlign = 'center';
    c.fillText(`구멍 약 ${hs.avg}cm`, gx + gw / 2, gy + gw / 2 + 8); c.textAlign = 'left';
  }
  if (state.dots.length) {        // 펀치니들 고리: 실 색 동그라미 + 흰 테두리
    c.save(); c.beginPath(); c.rect(gx, gy, gw, gw); c.clip();
    for (const d of keptDots()) {
      c.fillStyle = YARN[d[2]].hex; c.strokeStyle = '#fff'; c.lineWidth = 2;
      c.beginPath(); c.arc(gx + d[0] * cs, gy + d[1] * cs, cs * 0.32, 0, TAU); c.fill(); c.stroke();
      c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 1; c.stroke();
    }
    c.restore();
  }
  let y = gy + gw + 44;
  c.font = font(22); c.fillStyle = '#6b6055';
  c.fillText(isMirror() ? '앞면 기준 · 1칸 = 1cm · 굵은 선 5cm · 파란 선: 오려 낼 바깥 둘레 · 빨간 선: 오려 낼 구멍' : '앞면 기준 · 1칸 = 1cm · 굵은 선 5cm · 빈 칸은 원단 그대로', 60, y);
  if (isMirror()) { y += 32; c.fillText('검은 원: 거울 30cm 자리 · 점선: 처음 고른 구멍 크기', 60, y); }
  if (hasShave()) { y += 32; c.fillText('빗금 칸: 바리깡으로 짧게 밀기 · 나머지: 길게 남기고 가위로 끝만 다듬기', 60, y); }
  if (state.dots.length) { y += 32; c.fillText('흰 테두리 동그라미: 펀치니들 고리 (털 위에 봉긋하게)', 60, y); }
  if (count) { y += 32; c.fillText(`옅은 빨강 칸 ${count}개: 구멍 안이나 바깥 둘레 밖이라 잘라 내는 곳`, 60, y); }

  // 실 색 범례
  y += 40; c.font = font(28, 700); c.fillStyle = '#2e2924'; c.fillText('실 색', 60, y);
  const used = new Array(state.slots.length).fill(0);
  for (const v of grid) if (v >= 0) used[v]++;
  state.slots.forEach((yi, s) => {
    y += 54;
    c.fillStyle = YARN[yi].hex; c.fillRect(60, y - 32, 40, 40);
    c.strokeStyle = 'rgba(0,0,0,.25)'; c.strokeRect(60, y - 32, 40, 40);
    c.fillStyle = '#2e2924'; c.font = font(26);
    c.fillText(`${s + 1}번 칸  ·  실 ${YARN[yi].no} ${YARN[yi].name}  ·  약 ${used[s]}cm²`, 120, y);
  });

  // 나머지 작업
  y += 64; c.font = font(28, 700); c.fillText('작업 메모', 60, y);
  c.font = font(24);
  const notes = [
    punchNote(),
    '화면 그림은 앞면 기준. 뒷면에서 쏠 때는 좌우를 뒤집어 쏘기',
    lengthNote(grid),
    isMirror() ? '마감: 구멍(빨간 선) → 바깥 둘레(파란 선) 순서로 오리기' : '마감: 액자에 끼우고 뒤판 닫기, 벽걸이 고리',
    isMirror() ? '받침판을 아래 본대로 자르고 거울을 놓은 뒤 터프팅 붙이기, 벽걸이 고리' : null,
    '손님이 쏜 삐뚤거림을 살려서 만들기'
  ];
  for (const t of notes) if (t) { y += 38; c.fillText('· ' + t, 60, y); }

  // 받침판 본: 1칸 = 1cm 모눈 위에 바깥 둘레 모양 (실제 크기 비율 그대로)
  if (isMirror()) {
    y += 70; c.font = font(28, 700); c.fillStyle = '#2e2924'; c.fillText('받침판 본', 60, y);
    c.font = font(21); c.fillStyle = '#6b6055';
    c.fillText(`1칸 = 1cm · 실제 크기 비율 그대로 · 가장 넓은 폭 ${os.width}cm · 가로 ${os.w}cm · 세로 ${os.h}cm`, 60, y + 34);
    y = drawTemplate(c, gx, y + 60, cs, gw, outer, os, font);
  }

  // 손님 사진과 완성 모습
  y += 30;
  const box = 220, art = renderProduct(box);
  c.drawImage(art, W - 60 - box, y);
  c.font = font(20); c.fillStyle = '#6b6055'; c.fillText('완성 모습', W - 60 - box, y + box + 26);
  if (photoImg && state.hasPhoto) {
    // 원본(앞면 기준)과 좌우 반전(뒷면에서 빔프로젝터로 비춰 쏠 때) 두 장
    const a = photoImg.naturalWidth / photoImg.naturalHeight, pw = a >= 1 ? box : box * a, ph = a >= 1 ? box / a : box;
    const shot = (x0, flip, title) => {
      const px0 = x0 + (box - pw) / 2, py0 = y + (box - ph) / 2;
      c.save();
      if (flip) { c.translate(x0 * 2 + box, 0); c.scale(-1, 1); }   // 칸 가운데를 기준으로 좌우 뒤집기
      c.drawImage(photoImg, px0, py0, pw, ph);
      if (state.crop) {   // 손님이 오린 주인공 둘레 (사진과 같이 뒤집힘)
        c.save(); c.beginPath(); c.rect(px0, py0, pw, ph); c.clip();
        c.beginPath();
        for (let n = 0; n < state.crop.length; n += 2) c[n ? 'lineTo' : 'moveTo'](px0 + state.crop[n] * pw, py0 + state.crop[n + 1] * ph);
        c.closePath(); c.lineWidth = 5; c.strokeStyle = 'rgba(255, 255, 255, .9)'; c.stroke();
        c.lineWidth = 2.5; c.strokeStyle = '#c0475a'; c.setLineDash([8, 5]); c.stroke();
        c.restore();
      }
      c.restore();
      c.lineWidth = flip ? 4 : 2; c.strokeStyle = flip ? '#7a2e2e' : 'rgba(46, 41, 36, .35)';   // 뒷면용은 진한 테두리로 구분
      c.strokeRect(px0, py0, pw, ph);
      c.font = font(20, 700); c.fillStyle = flip ? '#7a2e2e' : '#2e2924'; c.fillText(title, x0, y + box + 26);
      c.font = font(18); c.fillStyle = '#6b6055';
      c.fillText(flip ? '좌우 반전 · 뒷면에 비춰 쏠 때' : '완성품에서 보이는 방향', x0, y + box + 52);
      if (state.crop) c.fillText('점선 안만 사용', x0, y + box + 76);
    };
    shot(60, false, '원본 사진 (앞면 기준)');
    shot(360, true, '반전 사진 (뒷면 작업용)');
  }
  return cv;
}

// 받침판 본 그리기. 돌려주는 값 = 그림 아래 y
function drawTemplate(c, gx, gy, cs, gw, outer, os, font) {
  const N = boardN(), m = N / 2, cx = gx + gw / 2, cy = gy + gw / 2;
  c.fillStyle = '#fbf8f1'; c.fillRect(gx, gy, gw, gw);
  c.lineWidth = 1;
  for (let t = 0; t <= N; t++) {
    c.strokeStyle = t % 5 ? 'rgba(0, 0, 0, .07)' : 'rgba(0, 0, 0, .25)';
    c.beginPath(); c.moveTo(gx + t * cs, gy); c.lineTo(gx + t * cs, gy + gw); c.moveTo(gx, gy + t * cs); c.lineTo(gx + gw, gy + t * cs); c.stroke();
  }
  c.fillStyle = 'rgba(216, 191, 150, .45)'; edgePath(c, outer, cs, gx, gy); c.fill();
  c.strokeStyle = '#2e2924'; c.lineWidth = 4; c.stroke();
  c.setLineDash([10, 8]); c.strokeStyle = 'rgba(46, 41, 36, .6)'; c.lineWidth = 2;   // 거울 놓을 자리
  c.beginPath(); c.arc(cx, cy, glassR() * cs, 0, TAU); c.stroke(); c.setLineDash([]);
  c.strokeStyle = 'rgba(46, 41, 36, .6)'; c.lineWidth = 2;                         // 가운데 십자
  c.beginPath(); c.moveTo(cx - 14, cy); c.lineTo(cx + 14, cy); c.moveTo(cx, cy - 14); c.lineTo(cx, cy + 14); c.stroke();
  c.font = font(20); c.fillStyle = '#6b6055'; c.textAlign = 'center';
  c.fillText(`거울 ${product().glass}cm 놓을 자리`, cx, cy - glassR() * cs + 30);
  // 가장 넓은 폭 치수선
  const ux = Math.cos(os.angle), uy = Math.sin(os.angle), nx = -uy, ny = ux;
  const a = { x: cx + ux * os.lo * cs, y: cy + uy * os.lo * cs }, b = { x: cx + ux * os.hi * cs, y: cy + uy * os.hi * cs };
  c.strokeStyle = '#c8402f'; c.lineWidth = 2; c.setLineDash([6, 5]);
  for (const p of [a, b]) { c.beginPath(); c.moveTo(p.x - nx * 60, p.y - ny * 60); c.lineTo(p.x + nx * 60, p.y + ny * 60); c.stroke(); }
  c.setLineDash([]); c.lineWidth = 3;
  c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
  for (const [p, s] of [[a, 1], [b, -1]]) {
    c.beginPath(); c.moveTo(p.x, p.y);
    c.lineTo(p.x + (ux * 16 + nx * 8) * s, p.y + (uy * 16 + ny * 8) * s);
    c.lineTo(p.x + (ux * 16 - nx * 8) * s, p.y + (uy * 16 - ny * 8) * s); c.closePath(); c.fillStyle = '#c8402f'; c.fill();
  }
  const label = `가장 넓은 폭 ${os.width}cm`, lx = cx + ux * (os.lo + os.hi) / 2 * cs + nx * 40, ly = cy + uy * (os.lo + os.hi) / 2 * cs + ny * 40;
  c.font = font(24, 700); const tw = c.measureText(label).width;
  c.fillStyle = 'rgba(255, 253, 248, .92)'; c.fillRect(lx - tw / 2 - 8, ly - 22, tw + 16, 32);
  c.fillStyle = '#c8402f'; c.fillText(label, lx, ly + 2);
  c.textAlign = 'left';
  // 5cm 눈금자
  const rx = gx + 16, ry = gy + gw - 22;
  c.strokeStyle = '#2e2924'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(rx, ry); c.lineTo(rx + 5 * cs, ry); c.stroke();
  c.lineWidth = 2;
  for (let t = 0; t <= 5; t++) { c.beginPath(); c.moveTo(rx + t * cs, ry); c.lineTo(rx + t * cs, ry - (t % 5 ? 8 : 14)); c.stroke(); }
  c.font = font(18, 700); c.fillStyle = '#2e2924'; c.fillText('5cm', rx + 5 * cs + 8, ry + 6);
  let y = gy + gw + 34;
  c.font = font(21); c.fillStyle = '#6b6055';
  c.fillText('굵은 선대로 받침판을 자르고, 점선 원 안에 거울을 놓아요.', 60, y);
  y += 30; c.fillText('크게 인쇄할 때는 5cm 눈금자가 실제 5cm가 되게 맞춰 주세요.', 60, y);
  return y;
}

function lengthNote(grid) {
  let long = 0, short = 0;
  for (let n = 0; n < grid.length; n++) if (grid[n] >= 0) { if (state.shave && state.shave[n] === '1') short++; else long++; }
  if (!short) return '길이 조절: 모두 길게 남기기 (가위로 끝만 다듬기)';
  return `길이 조절: 길게 남기기 약 ${long}cm² · 짧게 밀기 약 ${short}cm² (빗금 칸)`;
}

function punchNote() {
  if (!punchOn()) return null;   // 펀치니들을 꺼 두면 메모 줄도 없음
  const dots = keptDots();
  if (!dots.length) return state.dots.length ? '펀치니들: 찍은 고리가 모두 잘라 내는 곳(구멍 안이나 바깥 둘레 밖)이라 없음' : '펀치니들: 없음';
  const used = [...new Set(dots.map(d => d[2]))].map(i => `실 ${YARN[i].no} ${YARN[i].name}`);
  return `펀치니들: 고리 ${dots.length}개 · ${used.join(', ')}`;
}
