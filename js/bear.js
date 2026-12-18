'use strict';

/* ===== 곰 그리기: 곰 가운데가 (0,0) ===== */
const HEAD = { x: 0, y: -75 }, BODY = { x: 0, y: 85 };
const HEAD_K = { kx: 1, ky: 1 }, BODY_K = { kx: 0.9, ky: 1.12 };
const EAR_D = 108, EAR_A = 0.72;

// 팔다리: 몸통 가운데를 (0,0)으로 본 시작점과 방향
const LIMB_WIRE = 120, LIMB_FOLD = LIMB_WIRE / 2;
const LIMBS = [
  { x: -62, y: -32, a: Math.PI - 0.42 }, { x: 62, y: -32, a: 0.42 },
  { x: -38, y: 66, a: Math.PI - 1.28 }, { x: 38, y: 66, a: 1.28 }
].map(l => ({ ...l, dx: Math.cos(l.a), dy: Math.sin(l.a) }));
// f: 접힌 자리까지의 길이. tip: 되돌아온 끝의 위치
function limbPoints(i, f, tip) {
  const l = LIMBS[i], side = i % 2 ? 1 : -1, pts = [];
  const g = 17 * clamp((LIMB_WIRE - f) / 14, 0, 1), m = g / 2 * smooth((LIMB_WIRE - f) / 40);
  const put = (u, v) => pts.push({ x: l.x + l.dx * u - l.dy * v * side, y: l.y + l.dy * u + l.dx * v * side });
  for (let u = -22; u < f; u += 6) put(u, -m);
  put(f, -m);
  for (let k = 1; k < 8 && g > 1; k++) put(f + Math.sin(k / 8 * Math.PI) * g / 2, -m + g / 2 - Math.cos(k / 8 * Math.PI) * g / 2);
  for (let u = f; u > tip; u -= 6) put(u, g - m);
  if (tip < f) put(tip, g - m);
  return pts;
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
function drawBody(limbs = true) {
  const k = doll.bodyShape, sizes = limbs ? doll.limbs : [];
  drawSprite(`body|${doll.color}|${k.toFixed(3)}|${sizes.map(s => s.toFixed(2))}`, 330, 350, () => {
    sizes.forEach((s, i) => drawFurPath(limbPoints(i, LIMB_FOLD * s, -14), { width: 19, len: 14, shadow: false, start: false }));
    drawCoil({ q: FEEL.bodyLaps * TAU, kx: BODY_K.kx * (1 + k), ky: BODY_K.ky * (1 - k), shadow: false });
    shade(185);
  });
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
// face: 그릴 얼굴 부품, dx·dy·rot: 머리만 따로 움직일 때
function drawBear({ face = FACE_PARTS, accessory = 'none', keyring = false, dx = 0, dy = 0, rot = 0 } = {}) {
  ctx.save(); ctx.translate(BODY.x, BODY.y); drawBody(); ctx.restore();
  if (keyring) drawKeyring();
  if (accessory === 'scarf') drawAccessory(accessory);   // 머리 밑에 둘러야 떠 보이지 않음
  ctx.save(); ctx.translate(HEAD.x + dx, HEAD.y + dy); ctx.rotate(rot);
  drawHead();
  for (const n of FACE_PARTS) if (face.includes(n)) drawFacePart(n, doll.face[n].x, doll.face[n].y);
  ctx.restore();
  if (accessory !== 'scarf') drawAccessory(accessory);
}
