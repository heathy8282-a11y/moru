'use strict';

/* ===== 곰 그리기: 곰 가운데가 (0,0) ===== */
const HEAD = { x: 0, y: -75 }, NECK = { x: 0, y: 20 }, HIP = { x: 0, y: 136 };
const EAR_D = 108, EAR_A = 0.72;

// 팔은 목에서, 다리는 골반에서 나옴. wire는 접기 전 길이
const LIMBS = [
  { ...NECK, a: Math.PI - 0.42, wire: 200 }, { ...NECK, a: 0.42, wire: 200 },
  { ...HIP, a: Math.PI - 1.08, wire: 184 }, { ...HIP, a: 1.08, wire: 184 }
].map(l => ({ ...l, dx: Math.cos(l.a), dy: Math.sin(l.a) }));
// tip: 잡고 접는 자리가 등뼈에서 떨어진 거리. 접을수록 0에 가까워짐
function limbPoints(i, tip) {
  const l = LIMBS[i], side = i % 2 ? 1 : -1, pts = [], f = (l.wire + tip) / 2;
  const g = 17 * clamp((l.wire - f) / 14, 0, 1), m = g / 2 * smooth((l.wire - f) / 40);
  const put = (u, v) => pts.push({ x: l.x + l.dx * u - l.dy * v * side, y: l.y + l.dy * u + l.dx * v * side });
  for (let u = 0; u < f; u += 6) put(u, -m);
  put(f, -m);
  for (let k = 1; k < 8 && g > 1; k++) put(f + Math.sin(k / 8 * Math.PI) * g / 2, -m + g / 2 - Math.cos(k / 8 * Math.PI) * g / 2);
  for (let u = f; u > tip; u -= 6) put(u, g - m);
  if (tip < f) put(tip, g - m);
  return pts;
}
// 접고 남은 모루: 잡은 자리에서 이어져 아래로 늘어짐
function tailPoints(i, tip, from, length) {
  const l = LIMBS[i], a0 = lerp(l.a, Math.PI / 2, smooth((l.wire - tip) / l.wire * 2)), pts = [];
  let { x, y } = from;
  for (let s = 5; s <= length; s += 5) {
    const a = lerp(a0, Math.PI / 2, smooth(s / 60));
    x += Math.cos(a) * 5; y += Math.sin(a) * 5; pts.push({ x, y });
  }
  return pts;
}
function drawLimb(i, tip, tail = 0, wire = false) {
  const pts = limbPoints(i, tip);
  if (tail) pts.push(...tailPoints(i, tip, pts[pts.length - 1], tail));
  drawFurPath(pts, { width: 18, len: 13, start: false, end: true, wire });
}
const foldedTip = i => LIMBS[i].wire * (doll.limbs[i] - 1);
// 목에서 내려온 한 가닥. t만큼 꼬이고 나머지는 다리 쪽으로 벌어짐
function spinePoints(side, t, length) {
  const full = HIP.y - NECK.y, h = full * t, lean = (Math.PI / 2 - LIMBS[3].a) * t, k = smooth(t * 5), pts = [];
  for (let s = 0; s <= length; s += 4) {
    const u = Math.min(s, h), over = Math.max(0, s - h);
    pts.push({
      x: side * lerp(12, 9 * Math.sin(u / full * Math.PI * 4) + Math.sin(lean) * over, k),
      y: NECK.y + lerp(s, u + Math.cos(lean) * over, k)
    });
  }
  return pts;
}
// 몸통을 감기 전의 뼈대. 만들고 있는 부분은 rest가 그림
function drawSkeleton({ arms = true, spine = 1, rest }) {
  if (arms) for (const i of [0, 1]) drawLimb(i, foldedTip(i));
  if (spine) for (const side of [-1, 1]) drawFurPath(spinePoints(side, 1, (HIP.y - NECK.y) * spine), { start: false });
  if (rest) rest();
}

/* ===== 몸통: 골반에서 목까지 쌓인 털 줄 ===== */
const ROW_GAP = 104 / Math.max(1, FEEL.bodyLaps - 1);
const rowY = n => 146 - ROW_GAP * n;
const rowW = y => 54 * Math.sqrt(Math.max(0.1, 1 - ((y - 98) / 92) ** 2)) * (1 + doll.bodyShape);
const ROW_BOW = 10;           // 앞쪽이 둥글게 처진 정도
// 몸통 둘레의 한 점. 각도 0은 오른쪽, 아래쪽 반이 앞면
const rowSpot = (p, a) => { const y = rowY(Math.min(p, FEEL.bodyLaps - 1)); return { x: Math.cos(a) * rowW(y), y: y + Math.sin(a) * ROW_BOW }; };
// p: 감은 바퀴 수, dir: 도는 방향
function drawBodyRows(p, dir = 1) {
  for (let n = 0; n < FEEL.bodyLaps && n < p; n++) {
    const t = clamp(p - n, 0, 1), front = dir > 0 ? t * 2 : t * 2 - 1;   // 앞면이 보이는 비율
    if (front <= 0) continue;
    const pts = [], to = Math.min(1, front) * Math.PI;
    for (let a = 0; a < to; a += 0.08) pts.push(rowSpot(n, dir > 0 ? a : Math.PI - a));
    pts.push(rowSpot(n, dir > 0 ? to : Math.PI - to));
    drawFurPath(pts, { width: ROW_GAP, len: 15, shadow: false, end: true, thick: true });
  }
}

function earRing(size) {
  const r = 20 * size, pts = [];
  for (let i = 0; i <= 40; i++) pts.push({ x: Math.cos(i / 40 * TAU) * r, y: Math.sin(i / 40 * TAU) * r });
  return pts;
}
// 머리 가운데 기준으로 귀를 그림. d는 머리에서 떨어진 거리
function drawEars(d) {
  for (const i of [0, 1]) {
    const s = doll.earSize[i], a = (i ? 1 : -1) * EAR_A;
    ctx.save(); ctx.translate(Math.sin(a) * d, -Math.cos(a) * d);
    drawSprite(`ear|${doll.color}|${s.toFixed(2)}`, 110, 110, () => { drawFurPath(earRing(s), { width: 18, len: 14, shadow: false, start: false }); shade(48); });
    ctx.restore();
  }
}

function drawHead() {
  drawEars(EAR_D);
  const k = doll.headShape;
  drawSprite(`head|${doll.color}|${k.toFixed(3)}`, 270, 270, () => {
    drawCoil({ q: FEEL.headLaps * TAU, kx: 1 + k, ky: 1 - k, shadow: false });
    shade(112);
  });
}
function drawBody() {
  const mid = 110;
  ctx.save(); ctx.translate(0, mid);
  drawSprite(`body|${doll.color}|${doll.bodyShape.toFixed(3)}|${doll.limbs.map(v => v.toFixed(2))}`, 330, 330, () => {
    ctx.save(); ctx.translate(0, -mid);
    LIMBS.forEach((_, i) => drawFurPath(limbPoints(i, foldedTip(i)), { width: 18, len: 13, shadow: false, start: false }));
    drawBodyRows(FEEL.bodyLaps);
    ctx.restore(); shade(185);
  });
  ctx.restore();
}

/* ===== 얼굴 부품 ===== */
const FACE_PARTS = ['muzzle', 'eyeL', 'eyeR', 'nose'];
function drawFacePart(name, x, y) {
  ctx.save(); ctx.translate(x, y);
  if (name === 'muzzle') {
    const tan = doll.color === 'cream';
    drawSprite(`muzzle|${tan}`, 110, 100, () => {
      const keep = pal; pal = tan ? MUZZLE_TAN : MUZZLE;
      drawFurBall(0, 0, 33, 25, 10);
      pal = keep; shade(46);
    });
  } else if (name === 'nose') {
    ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(0, 15);
    ctx.moveTo(-9, 18); ctx.quadraticCurveTo(-3, 22, 0, 15); ctx.quadraticCurveTo(3, 22, 9, 18);
    ctx.lineWidth = 2.6; ctx.strokeStyle = '#4a2c20'; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, 0, 12, 8.5, 0, 0, TAU); ctx.fillStyle = '#33201a'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(-4, -3, 3.6, 2, -0.4, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.fill();
  } else {
    ctx.beginPath(); ctx.arc(0, 0, 10, 0, TAU); ctx.fillStyle = '#17120f'; ctx.fill();
    if (doll.color === 'black') { ctx.lineWidth = 2; ctx.strokeStyle = '#a59daa'; ctx.stroke(); }
    ctx.beginPath(); ctx.arc(-3.2, -3.6, 3.2, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill();
  }
  ctx.restore();
}

/* ===== 소품 ===== */
const ACCESSORIES = { ribbon: '리본', scarf: '목도리', flower: '꽃', none: '없음' };
function drawAccessory(name) {
  ctx.save();
  if (name === 'ribbon') {
    ctx.translate(0, 38);
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#9d2733';
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(s * 24, 40); ctx.lineTo(s * 13, 37); ctx.lineTo(s * 6, 43); ctx.closePath();
      ctx.fillStyle = '#c93645'; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.bezierCurveTo(s * 18, -28, s * 46, -26, s * 43, 0); ctx.bezierCurveTo(s * 46, 24, s * 18, 24, 0, 0);
      ctx.fillStyle = '#e24a58'; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(s * 11, 0); ctx.quadraticCurveTo(s * 20, -5, s * 29, -4); ctx.stroke();
    }
    ctx.beginPath(); ctx.ellipse(0, 0, 10, 11, 0, 0, TAU); ctx.fillStyle = '#e24a58'; ctx.fill(); ctx.stroke();
  } else if (name === 'scarf') {
    const band = [];
    for (let i = 0; i <= 20; i++) { const u = i / 10 - 1; band.push({ x: u * 62, y: 37 - u * u * 22 }); }
    ctx.lineCap = 'butt';
    const tail = [{ x: 34, y: 34 }, { x: 43, y: 96 }];
    strokePath(tail, 29, '#25577c'); strokePath(tail, 25, '#3d7fae');
    ctx.setLineDash([6, 12]); strokePath(tail, 25, '#f4ead2'); ctx.setLineDash([]);
    ctx.lineCap = 'round';
    strokePath(band, 29, '#25577c'); strokePath(band, 25, '#3d7fae');
    ctx.lineCap = 'butt'; ctx.setLineDash([6, 14]); strokePath(band, 25, '#f4ead2'); ctx.setLineDash([]);
  } else if (name === 'flower') {
    ctx.translate(66, -145);
    ctx.lineWidth = 2; ctx.strokeStyle = '#d9b9a8';
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * TAU - TAU / 4;
      ctx.beginPath(); ctx.ellipse(Math.cos(a) * 15, Math.sin(a) * 15, 13, 10, a, 0, TAU);
      ctx.fillStyle = '#fffaf2'; ctx.fill(); ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(0, 0, 9, 0, TAU); ctx.fillStyle = '#ffc83d'; ctx.fill();
  }
  ctx.restore();
}
function drawKeyring() {
  ctx.save(); ctx.translate(0, HEAD.y - 104);
  for (const [w, c] of [[7, '#8d7433'], [4, '#f0d485']]) {
    ctx.lineWidth = w; ctx.strokeStyle = c;
    ctx.beginPath(); ctx.ellipse(0, 2, 5, 10, 0, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -27, 20, 0, TAU); ctx.stroke();
  }
  ctx.restore();
}

function drawShadow() {
  ctx.beginPath(); ctx.ellipse(6, 228, 92, 13, 0, 0, TAU);
  ctx.fillStyle = 'rgba(30,60,50,.17)'; ctx.fill();
}
function drawBear({ accessory = 'none', keyring = false } = {}) {
  drawBody();
  if (keyring) drawKeyring();
  if (accessory === 'scarf') drawAccessory(accessory);   // 머리 밑에 둘러야 떠 보이지 않음
  ctx.save(); ctx.translate(HEAD.x, HEAD.y);
  drawHead();
  for (const n of FACE_PARTS) drawFacePart(n, doll.face[n].x, doll.face[n].y);
  ctx.restore();
  if (accessory !== 'scarf') drawAccessory(accessory);
}
