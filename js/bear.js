'use strict';

/* ===== 모루 하나로 만든 인형: 인형 가운데가 (0,0) =====
   process.md의 순서대로 앞 고리, 귀, 얼굴, 팔, 다리, 몸통이 한 줄로 이어짐 */
const HEAD = { x: 0, y: -75 }, NECK = { x: 0, y: 24 }, HIP = { x: 0, y: 112 };
const WIRE = 26;              // 모루 굵기
const drawWire = (pts, options) => drawFurPath(pts, { width: WIRE, len: 13, thick: true, shadow: false, ...options });

/* ===== 머리: 손가락을 넣는 앞 고리 가운데가 (0,0) ===== */
const LOOP_R = 46;
const ringPoints = r => Array.from({ length: 41 }, (_, i) => ({ x: Math.sin(i / 40 * TAU) * r, y: -Math.cos(i / 40 * TAU) * r }));
const drawLoop = () => drawSprite(`loop|${doll.color}`, 170, 170, () => drawWire(ringPoints(LOOP_R)));

// 귀: 길면 토끼, 짧으면 곰. spin은 꼬는 동안 돌아간 각도
const EAR = { bear: 62, min: 52, max: 135, rabbit: 82, x: 40, y: -38, a: 0.56 };
const isRabbit = () => doll.earLength > EAR.rabbit;
function earPoints(side, length, spin = 0) {
  const g = 28 * Math.cos(spin), dx = Math.sin(EAR.a), dy = -Math.cos(EAR.a), pts = [];
  const put = (u, v) => pts.push({ x: side * (EAR.x + dx * u - dy * v), y: EAR.y + dy * u + dx * v });
  for (let u = 0; u < length; u += 6) put(u, g / 2);
  for (let k = 0; k <= 10; k++) put(length + Math.sin(k / 10 * Math.PI) * Math.abs(g) / 2, Math.cos(k / 10 * Math.PI) * g / 2);
  for (let u = length; u > 0; u -= 6) put(u, -g / 2);
  return pts;
}
// 얼굴 두르기 길(오른쪽 모루): 위로 올려 앞으로 한 번 두르고, 뒤로 넘겨 귀 사이로 나와 앞 고리로
const FACE_KNOTS = [[14, 64], [62, 42], [76, -4], [50, -46], [0, -56], [-50, -46], [-76, -4], [-56, 46], [-4, 68, 1], [40, 24, 1], [36, -40, 1], [12, -74], [10, -50], [9, -24]];
const FACE_PATHS = [smoothPath(FACE_KNOTS, 1), smoothPath(FACE_KNOTS, -1)];

// counts: 양쪽 모루를 길의 어디까지 둘렀는지, middle: 뒤쪽 다음에 그릴 것(귀, 손가락)
function drawFaceWraps(counts, middle) {
  const runs = FACE_PATHS.map((p, i) => pathRuns(p, counts[i]));
  for (const r of runs) if (r[1]) drawWire(r[1].pts);
  middle();
  for (const r of runs) if (r[0]) drawWire(r[0].pts);
  drawLoop();
  for (const r of runs) if (r[2]) drawWire(r[2].pts);
}
function drawEar(i, spin = 0) {
  drawWire(earPoints(i ? -1 : 1, doll.earLength, spin));
}
function drawHead() {
  const mid = -70;
  ctx.save(); ctx.translate(0, mid);
  drawSprite(`head|${doll.color}|${doll.earLength.toFixed(0)}`, 330, 350, () => {
    ctx.save(); ctx.translate(0, -mid);
    drawFaceWraps([999, 999], () => { drawEar(0); drawEar(1); drawFurBall(0, 4, 74, 62, 14); });
    for (const x of [9, -9]) drawWire([{ x, y: -40 }, { x, y: -10 }, { x, y: 14 }], { end: true });   // 앞 고리에 넣은 끝
    ctx.translate(0, 4); shade(125 + Math.max(0, doll.earLength - EAR.bear) * 1.4);   // 긴 귀 끝이 어두워지지 않게
    ctx.restore();
  });
  ctx.restore();
}
// 머리 아래로 늘어진 모루
function hangPoints(x0, y0, x1, length) {
  const pts = [];
  for (let i = 0; i <= 14; i++) { const u = i / 14; pts.push({ x: lerp(x0, x1, smooth(u)), y: y0 + length * u }); }
  return pts;
}

/* ===== 팔다리: 팔은 목에서, 다리는 골반에서 나옴. wire는 접기 전 길이 ===== */
// 설명서: 팔다리는 짧아야 귀여워요
const LIMBS = [
  { ...NECK, a: Math.PI - 0.42, wire: 172 }, { ...NECK, a: 0.42, wire: 172 },
  { ...HIP, a: Math.PI - 1.08, wire: 158 }, { ...HIP, a: 1.08, wire: 158 }
].map(l => ({ ...l, dx: Math.cos(l.a), dy: Math.sin(l.a) }));
// tip: 잡고 접는 자리가 몸에서 떨어진 거리. 접을수록 0에 가까워짐
function limbPoints(i, tip, spin = 0) {
  const l = LIMBS[i], side = i % 2 ? 1 : -1, pts = [], f = (l.wire + tip) / 2;
  const g = 22 * clamp((l.wire - f) / 14, 0, 1) * Math.cos(spin), m = g / 2 * smooth((l.wire - f) / 40);
  const put = (u, v) => pts.push({ x: l.x + l.dx * u - l.dy * v * side, y: l.y + l.dy * u + l.dx * v * side });
  for (let u = 0; u < f; u += 6) put(u, -m);
  put(f, -m);
  for (let k = 1; k < 8 && Math.abs(g) > 1; k++) put(f + Math.sin(k / 8 * Math.PI) * Math.abs(g) / 2, -m + g / 2 - Math.cos(k / 8 * Math.PI) * g / 2);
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
function drawLimb(i, tip, { tail = 0, spin = 0 } = {}) {
  const pts = limbPoints(i, tip, spin);
  if (tail) pts.push(...tailPoints(i, tip, pts[pts.length - 1], tail));
  drawWire(pts, { shadow: true, end: !!tail, wire: !!tail });
}
const foldedTip = i => LIMBS[i].wire * (doll.limbs[i] - 1);
// 목에서 골반까지 내려온 두 가닥
function drawTrunk() {
  for (const x of [-12, 12]) drawWire([{ x, y: NECK.y - 8 }, { x: x * 1.2, y: 68 }, { x: x * 0.8, y: HIP.y + 4 }]);
}

/* ===== 몸통: 남은 모루를 배 앞에서 X자로 엇갈려 반대쪽 겨드랑이 뒤로 보냄 =====
   오른쪽 모루는 엉덩이 오른쪽에서 왼쪽 위로, 왼쪽 모루는 반대로 가서 X자가 됨 */
const BODY_KNOTS = [[20, 118], [12, 100], [-16, 72], [-42, 44], [-56, 30, 1], [-40, 66, 1], [-8, 104, 1], [14, 124, 1]];
const BODY_PATHS = [smoothPath(BODY_KNOTS, 1), smoothPath(BODY_KNOTS, -1)];
const TAIL = { x: 68, y: 114, r: 22 };   // 오른쪽 엉덩이 옆으로 살짝 보임
// 남은 모루를 뭉쳐 꼬리로. t가 0이면 두 가닥이 삐져나와 있고, 1이면 동그랗게 뭉친 꼬리
function drawTail(t = 1) {
  const r = TAIL.r * smooth(t);
  for (const k of [0, 1]) {
    const len = 1 - t;
    if (len < 0.04) continue;
    const bend = k ? -1 : 1;
    drawWire(smoothPath([[14, 124], [lerp(TAIL.x, 40, len), lerp(TAIL.y, 134, len) + bend * 6 * len],
      [lerp(TAIL.x, 74, len), lerp(TAIL.y, 140 - bend * 16, len)]]), { end: true });
  }
  if (r > 2) drawFurBall(TAIL.x, TAIL.y, r, r * 0.92, 10);
}
// 다 감은 쪽은 어깨에 바짝 당겨 붙임
const pullTight = p => { const over = Math.max(0, Math.abs(p.x) - 46); return { x: Math.sign(p.x) * (Math.abs(p.x) - over * 0.85), y: p.y + over * 0.25 }; };
// counts: 양쪽 모루를 어디까지 감았는지, rest: 손에 들린 모루 그리기(뒤쪽인지)
function drawBodyWraps(counts, { tail = null, rest = () => {}, shadow = false } = {}) {
  const runs = BODY_PATHS.map((p, i) => pathRuns(p, counts[i]));
  if (tail !== null) drawTail(tail);
  for (const r of runs) if (r[1]) drawWire(r[1].pts);
  rest(true);
  LIMBS.forEach((_, i) => drawWire(limbPoints(i, foldedTip(i)), { shadow }));
  drawTrunk();
  const full = clamp((counts[0] + counts[1]) / (BODY_PATHS[0].length * 2), 0, 1);
  if (full > 0.1) drawFurBall(0, 74, 56 * full, 54 * full, 14);   // 감을수록 도톰해짐
  runs.forEach((r, i) => { if (r[0]) drawWire(counts[i] < 999 ? r[0].pts : r[0].pts.map(pullTight)); });
  rest(false);
}
// withTail이 false면 꼬리 없이 그림 (꼬리 만드는 동안 꼬리는 따로 그림)
function drawBody(withTail = true) {
  const mid = 110;
  ctx.save(); ctx.translate(0, mid);
  drawSprite(`body|${doll.color}|${doll.limbs.map(v => v.toFixed(2))}|${withTail}`, 330, 330, () => {
    ctx.save(); ctx.translate(0, -mid); drawBodyWraps([999, 999], { tail: withTail ? 1 : null }); ctx.restore(); shade(185);
  });
  ctx.restore();
}

/* ===== 얼굴 부품 ===== */
// 눈: 인형눈 하나와 단추 여러 색
const EYES = {
  doll:   { name: '인형눈' },
  black:  { name: '검정 단추', base: '#3a3439', rim: '#17130f', hole: '#b9afb6' },
  red:    { name: '빨강 단추', base: '#dc4450', rim: '#97202c', hole: '#5c0f18' },
  yellow: { name: '노랑 단추', base: '#f7c53b', rim: '#b5810f', hole: '#6e4c05' },
  blue:   { name: '파랑 단추', base: '#4389cf', rim: '#20568f', hole: '#0f3054' },
  white:  { name: '하양 단추', base: '#fdfaf3', rim: '#a99f90', hole: '#62584c' }
};
// 고르기 버튼에 쓰는 같은 모양의 CSS 배경
function eyeSwatch({ base, hole }) {
  if (!base) return 'radial-gradient(circle at 36% 34%, #fff 0 15%, transparent 17%), #17120f';
  const at = [[39, 39], [61, 39], [39, 61], [61, 61]];
  return at.map(([x, y]) => `radial-gradient(circle at ${x}% ${y}%, ${hole} 0 6%, transparent 8%)`).join(', ') + `, ${base}`;
}
function drawButtonEye({ base, rim, hole }) {
  const disc = (r, color, y = 0) => { ctx.beginPath(); ctx.arc(0, y, r, 0, TAU); ctx.fillStyle = color; ctx.fill(); };
  disc(13.5, 'rgba(40,20,10,.28)', 2);
  if (doll.color === 'black') disc(15, '#a59daa');   // 검정 털에서도 보이게
  disc(13.5, rim); disc(12, base);
  ctx.beginPath(); ctx.arc(0, 0, 8.6, 0, TAU); ctx.lineWidth = 1.4; ctx.strokeStyle = rim; ctx.stroke();
  for (const [x, y] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) { ctx.beginPath(); ctx.arc(x, y, 1.7, 0, TAU); ctx.fillStyle = hole; ctx.fill(); }
  ctx.beginPath(); ctx.arc(0, 0, 10.4, TAU * 0.54, TAU * 0.7); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.stroke();
}
const NOSES = {
  pink:  { name: '분홍 코', base: '#f58fa8', rim: '#b9506c' },
  black: { name: '검정 코', base: '#2b2123', rim: '#130d0e' }
};
const FACE_PARTS = ['eyeL', 'eyeR', 'nose'];
function drawFacePart(name, x, y) {
  ctx.save(); ctx.translate(x, y);
  if (name === 'nose') {
    const { base, rim } = NOSES[doll.look.nose];
    ctx.beginPath(); ctx.ellipse(0, 0, 13, 9.5, 0, 0, TAU); ctx.fillStyle = base; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = doll.color === 'black' && doll.look.nose === 'black' ? '#a59daa' : rim; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(-4.5, -3.4, 3.8, 2.1, -0.4, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.fill();
  } else if (doll.look[name] !== 'doll') {
    drawButtonEye(EYES[doll.look[name]]);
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
  ctx.save(); ctx.translate(0, HEAD.y - 106);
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
