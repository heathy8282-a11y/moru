'use strict';

/* ===== 모루 색 ===== */
const COLORS = {
  brown: { name: '갈색', core: '#7d4a28', fur: ['#6b3d20', '#935b33', '#b47748', '#d09a69'] },
  cream: { name: '크림', core: '#d8bc92', fur: ['#c9a877', '#e3c99f', '#f3e2c3', '#fff6e4'] },
  pink:  { name: '분홍', core: '#d97f97', fur: ['#c96a85', '#e68fa6', '#f4afc0', '#ffd2dc'] },
  gray:  { name: '회색', core: '#7f8188', fur: ['#6d6f77', '#8e9098', '#b0b2b9', '#d3d5da'] },
  sky:   { name: '하늘', core: '#4f8fc4', fur: ['#3f7db3', '#63a3d8', '#8cc0ea', '#bfe0f8'] },
  black: { name: '검정', core: '#29262b', fur: ['#1d1b1e', '#2f2c32', '#464149', '#625c66'] }
};
const MUZZLE = { core: '#f0dfc2', fur: ['#dcc49d', '#efdcbb', '#fbeed6', '#fffaf0'] };
// 크림색 곰은 같은 색 주둥이가 안 보여서 진한 색을 씀
const MUZZLE_TAN = { core: '#b98554', fur: ['#a87446', '#bf8a59', '#d2a06f', '#e3b98c'] };
let pal = COLORS.brown;

// 털마다 길이와 각도가 다르도록 미리 뽑아 둔 값
const RN = 4096;
const hairs = Array.from({ length: RN }, () => ({
  len: 0.65 + Math.random() * 0.6, lean: (Math.random() - 0.5) * 9,
  flex: 0.5 + Math.random(), phase: Math.random() * TAU,
  shade: Math.floor(Math.random() * 4)
}));
let quality = 1;            // 느린 폰에서는 2, 3으로 올려 털을 줄임
const newGroups = () => [[], [], [], []];

function strokePath(pts, width, color, dx = 0, dy = 0) {
  if (pts.length < 2) return;
  ctx.beginPath();
  pts.forEach((p, i) => i ? ctx.lineTo(p.x + dx, p.y + dy) : ctx.moveTo(p.x + dx, p.y + dy));
  ctx.lineWidth = width; ctx.strokeStyle = color; ctx.stroke();
}
// list: 털 하나당 [뿌리x, 뿌리y, 중간x, 중간y, 끝x, 끝y]
function strokeHairs(groups) {
  ctx.lineWidth = quality > 1 ? 1.9 : 1.3;
  groups.forEach((list, i) => {
    ctx.beginPath();
    for (const h of list) { ctx.moveTo(h[0], h[1]); ctx.quadraticCurveTo(h[2], h[3], h[4], h[5]); }
    ctx.strokeStyle = pal.fur[i]; ctx.stroke();
  });
}
function hair(groups, h, side, x, y, nx, ny, sx, sy, len) {
  const L = len * h.len, idle = Math.sin(time * 2 + h.phase) * 0.9;
  const vx = nx * side, vy = ny * side, lean = h.lean + idle;
  groups[h.shade].push([x, y,
    x + vx * L * 0.55 - ny * lean * 0.3, y + vy * L * 0.55 + nx * lean * 0.3,
    x + vx * L - ny * lean + sx * h.flex, y + vy * L + nx * lean + sy * h.flex]);
}
// 잘린 끝이 맨살로 보이지 않게 둥글게 털을 두름
function tuft(groups, x, y, angle, sx, sy, len, r = 0) {
  for (let j = 0; j < 26; j++) {
    const a = angle + (j / 25 - 0.5) * 3.2;
    hair(groups, hairs[j * 7], 1, x + Math.cos(a) * r, y + Math.sin(a) * r, Math.cos(a), Math.sin(a), sx, sy, len);
  }
}

// 선(점 목록)을 털 모루로 그림. 점에 sx, sy가 있으면 그만큼 털이 누움
// thick: 굵은 줄일 때 끝을 둥글게 하고 가장자리에도 털을 심음
function drawFurPath(pts, { width = 14, len = FEEL.furLength, shadow = true, start = true, end = false, wire = false, thick = false } = {}) {
  let total = 0;
  const seg = [];
  for (let i = 1; i < pts.length; i++) {
    const l = dist(pts[i], pts[i - 1]);
    if (l < 0.01) continue;
    seg.push({ a: pts[i - 1], b: pts[i], l, from: total }); total += l;
  }
  if (total < 5) return;
  if (shadow) strokePath(pts, width + 3, 'rgba(30,60,50,.15)', 4, 9);
  ctx.lineCap = thick ? 'round' : 'butt';
  strokePath(pts, width, pal.core);
  ctx.lineCap = 'round';
  const groups = newGroups(), gap = 1.7 * quality;
  let i = 0;
  for (const s of seg) {
    const nx = -(s.b.y - s.a.y) / s.l, ny = (s.b.x - s.a.x) / s.l;
    for (; i * gap < s.from + s.l; i++) {
      const u = (i * gap - s.from) / s.l, x = lerp(s.a.x, s.b.x, u), y = lerp(s.a.y, s.b.y, u);
      const sx = lerp(s.a.sx || 0, s.b.sx || 0, u), sy = lerp(s.a.sy || 0, s.b.sy || 0, u);
      for (let side = -1; side <= 1; side += 2) {
        const n = i * quality * 2 + (side > 0 ? 1 : 0);
        hair(groups, hairs[n % RN], side, x, y, nx, ny, sx, sy, len);
        if (thick) hair(groups, hairs[(n + 999) % RN], side, x + nx * side * width * 0.3, y + ny * side * width * 0.3, nx, ny, sx, sy, len);
      }
    }
  }
  const cap = (p, q) => {
    const a = Math.atan2(p.y - q.y, p.x - q.x);
    tuft(groups, p.x, p.y, a, p.sx || 0, p.sy || 0, len);
    if (thick) tuft(groups, p.x, p.y, a, 0, 0, len, width * 0.35);
    return a;
  };
  const at = k => pts[clamp(k, 0, pts.length - 1)];
  const a0 = start && cap(pts[0], at(2));
  const a1 = end && cap(at(pts.length - 1), at(pts.length - 3));
  strokeHairs(groups);
  if (wire) {               // 끝에 살짝 나온 철사
    const tip = (p, a) => strokePath([3, 13].map(d => ({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d })), 2.5, '#eef2f2');
    if (start) tip(pts[0], a0);
    if (end) tip(at(pts.length - 1), a1);
  }
}

// 둥근 털뭉치
function drawFurBall(x, y, rx, ry, len) {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fillStyle = pal.core; ctx.fill();
  let n = 0;
  for (let k = 1; k > 0.05; k -= 0.16) {
    const groups = newGroups(), count = Math.ceil(TAU * Math.max(rx, ry) * k / 1.3);
    for (let i = 0; i < count; i++) {
      const a = i / count * TAU;
      hair(groups, hairs[n++ % RN], 1, x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k, Math.cos(a), Math.sin(a), 0, 0, len);
    }
    strokeHairs(groups);
  }
}

/* ===== 감은 뭉치 (머리) ===== */
const START = -0.6;         // 모루 끝의 시작 각도
const coilR = (p, morph) => lerp(48, 5, morph) + lerp(9, 16, morph) * p / TAU;
// q: 감긴 각도, dir: 방향, morph: 0이면 손가락에 감긴 모양, 1이면 속이 찬 모양
function drawCoil({ q: end, dir = 1, morph = 1, sway = 0, kx = 1, ky = 1, shadow = true }) {
  if (end <= 0.02) return;
  const at = q => { const a = START + dir * q, r = coilR(q, morph); return { x: Math.cos(a) * r * kx, y: Math.sin(a) * r * ky }; };
  const thick = lerp(15, 22, morph), len = FEEL.furLength * lerp(1, 1.45, morph);
  ctx.lineCap = 'butt';
  if (shadow) {
    const rim = coilR(end, morph) + 7, hole = Math.max(0, coilR(0, morph) - 7);
    ctx.save(); ctx.translate(4, 9); ctx.scale(kx, ky);
    ctx.beginPath();
    ctx.arc(0, 0, (rim + hole) / 2, START, START + dir * Math.min(end, TAU), dir < 0);
    ctx.lineWidth = rim - hole; ctx.strokeStyle = 'rgba(30,60,50,.16)'; ctx.stroke();
    ctx.restore();
  }
  for (let from = 0; from < end; from += TAU / 2) {
    const to = Math.min(end, from + TAU / 2), pts = [];
    for (let q = from; q < to; q += 0.1) pts.push(at(q));
    pts.push(at(to));
    strokePath(pts, thick, pal.core);
    const groups = newGroups();
    const step = 1.5 * quality / (48 + 9 * from / TAU);   // 바깥 바퀴도 털이 성기지 않게
    for (let i = Math.ceil(from / step); i * step < to; i++) {
      const q = i * step, a = START + dir * q, p = at(q), nx = Math.cos(a), ny = Math.sin(a);
      for (let side = -1; side <= 1; side += 2) {
        const h = hairs[(i * quality * 2 + (side > 0 ? 1 : 0)) % RN];
        hair(groups, h, side, p.x, p.y, nx, ny, -ny * sway, nx * sway, len);
      }
    }
    if (to === end) {
      const e = at(to);
      tuft(groups, e.x, e.y, START + dir * to + dir * Math.PI / 2, 0, 0, len);
    }
    strokeHairs(groups);
  }
  ctx.lineCap = 'round';
}

/* ===== 다 만든 부위는 한 번만 그려 두고 다시 씀 ===== */
const sprites = new Map();
function drawSprite(key, w, h, paint) {
  let c = sprites.get(key);
  if (!c) {
    const RES = 2.5, keep = ctx, q = quality;
    c = document.createElement('canvas');
    c.width = w * RES; c.height = h * RES;
    ctx = c.getContext('2d'); quality = 1;
    ctx.setTransform(RES, 0, 0, RES, c.width / 2, c.height / 2);
    ctx.lineCap = ctx.lineJoin = 'round';
    paint();
    ctx = keep; quality = q;
    if (sprites.size >= 14) sprites.delete(sprites.keys().next().value);
    sprites.set(key, c);
  }
  ctx.drawImage(c, -w / 2, -h / 2, w, h);
}
// 왼쪽 위는 밝게, 오른쪽 아래는 어둡게 해서 통통해 보이게 함
function shade(r) {
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.45, r * 0.2, 0, 0, r * 1.15);
  g.addColorStop(0, 'rgba(255,245,225,.16)'); g.addColorStop(0.55, 'rgba(255,245,225,0)'); g.addColorStop(1, 'rgba(50,20,30,.26)');
  ctx.save(); ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = g; ctx.fillRect(-400, -400, 800, 800); ctx.restore();
}
