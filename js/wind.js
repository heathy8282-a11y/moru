'use strict';

/* ===== 손가락에 감기: 머리와 몸통에 함께 씀 ===== */
const NODES = 15;
function createWind({ title, laps, kx, ky, ears, doneText, save }) {
  const TOTAL = laps * TAU;
  let playing, held, pointer;
  let A, AV, P;               // 감긴 각도, 그 속도, 손가락이 돌린 각도
  let samples, judged;        // 바퀴별 오차, 판정
  let nodes, pop, popV, sway, swayV, morph, near;

  const progress = () => Math.abs(A - START);
  const guideR = p => 112 + 36 * clamp(p / TOTAL, 0, 1);
  const R = p => coilR(p, morph);
  const spot = (a, r) => ({ x: Math.cos(a) * r * kx, y: Math.sin(a) * r * ky });
  const radius = p => Math.hypot(p.x / kx, p.y / ky);   // 타원을 원으로 펴서 잰 거리
  const showDots = () => setDots(judged, laps);

  function enter() {
    A = P = START; AV = 0;
    samples = []; judged = []; playing = true; held = false; pointer = { x: 0, y: 0 };
    pop = popV = sway = swayV = morph = 0; near = 0;
    nodes = Array.from({ length: NODES }, (_, i) => ({
      ...spot(START, lerp(48, guideR(0), i / (NODES - 1))), vx: 0, vy: 0, sx: 0, sy: 0, svx: 0, svy: 0
    }));
    showDots();
    setMsg('모루 끝을 잡고 동그랗게 돌려요');
  }

  function move(p) {
    pointer = p;
    const r = radius(p);
    if (!playing || r < 22) return;   // 한가운데는 각도가 불안정해서 건너뜀
    const before = Math.abs(P - START);
    P += wrap(Math.atan2(p.y / ky, p.x / kx) - P);
    P = clamp(P, START - TOTAL - 0.3, START + TOTAL + 0.3);
    const now = Math.abs(P - START), lap = Math.floor(now / TAU), moved = now - before;
    const g = guideR(now), err = Math.abs(r - g) / g;
    near = err < FEEL.perfect ? 2 : err < FEEL.good ? 1 : 0;
    if (moved > 0 && lap < laps) {
      const s = samples[lap] || (samples[lap] = { w: 0, e: 0 });
      s.w += moved; s.e += err * moved;
    } else if (moved < 0) {
      samples.length = Math.min(samples.length, lap + 1);
    }
  }
  function down(p) {
    if (!playing) return false;
    if (dist(p, nodes[NODES - 1]) > 75) { setMsg('반짝이는 모루 끝을 잡아 주세요'); return false; }
    held = true; move(p);
    setMsg('점선을 따라 동그랗게 돌려요');
    return true;
  }
  function up() {
    held = false; near = 0; popV += 1.6;
    if (playing) setMsg('모루 끝을 잡고 이어서 감아요');
  }

  function finishLap() {
    const n = judged.length, s = samples[n], err = s && s.w ? s.e / s.w : 1;
    const result = err <= FEEL.perfect ? 'perfect' : err <= FEEL.good ? 'good' : 'done';
    judged.push(result); showDots();
    popV -= 3.4;              // 진동이 없는 폰에서도 느껴지는 "꾹"
    praise(result, n, 0, 0, R(progress()));
  }
  function finishAll() {
    playing = held = false; near = 0;
    P = A; AV = 0; popV += 2.5;
    const list = samples.filter(s => s && s.w), err = list.reduce((t, s) => t + s.e / s.w, 0) / (list.length || 1);
    save(clamp((err - FEEL.perfect) * 0.35, 0, 0.1));   // 많이 벗어나도 10%까지만 납작해짐
    setMsg(doneText);
    chime([784, 988, 1175, 1568]);
    later(1.7, nextStage);
  }

  // 모루가 감긴 뭉치에서 떨어져 나오는 지점
  function contact() {
    const p = progress(), dir = A < START ? -1 : 1, r = R(p), d = radius(nodes[NODES - 1]);
    const q = Math.max(0, p - (d > r ? Math.acos(r / d) : 0));
    return { q, dir, ...spot(START + dir * q, R(q)) };
  }

  function step(dt) {
    const w = FEEL.followSpeed;
    AV += ((P - A) * w * w - 2 * 0.8 * w * AV) * dt;
    A += AV * dt;

    // 끝부분: 손가락(또는 쉬는 자리)을 스프링으로 따라감
    const tip = nodes[NODES - 1];
    let t = pointer, k = FEEL.followSpeed, z = FEEL.followDamping;
    if (!held) {
      t = spot(A, playing ? guideR(progress()) * 0.86 : R(progress()));
      k = FEEL.releaseSpeed; z = FEEL.releaseDamping;
    }
    tip.vx += ((t.x - tip.x) * k * k - 2 * z * k * tip.vx) * dt;
    tip.vy += ((t.y - tip.y) * k * k - 2 * z * k * tip.vy) * dt;
    tip.x += tip.vx * dt; tip.y += tip.vy * dt;

    // 나머지 마디: 옆 마디에 끌려오며 더 늦게 따라감
    const c = contact();
    nodes[0].vx = (c.x - nodes[0].x) / dt * 0.2; nodes[0].vy = (c.y - nodes[0].y) / dt * 0.2;
    nodes[0].x = c.x; nodes[0].y = c.y;
    for (let i = 1; i < NODES - 1; i++) {
      const n = nodes[i], a = nodes[i - 1], b = nodes[i + 1], u = i / (NODES - 1);
      const lx = lerp(c.x, tip.x, u), ly = lerp(c.y, tip.y, u);
      n.vx += ((a.x + b.x - 2 * n.x) * 4200 + (lx - n.x) * 170 - n.vx * 13) * dt;
      n.vy += ((a.y + b.y - 2 * n.y) * 4200 + (ly - n.y) * 170 - n.vy * 13) * dt;
    }
    const minR = R(c.q);
    for (let i = 1; i < NODES - 1; i++) {
      const n = nodes[i];
      n.x += n.vx * dt; n.y += n.vy * dt;
      const d = radius(n) || 1;
      if (d < minR) { n.x *= minR / d; n.y *= minR / d; }
    }

    // 잔털: 움직이는 반대쪽으로 누웠다가 흔들리며 돌아옴
    for (const n of nodes) {
      const gx = clamp(-n.vx * FEEL.furSway, -11, 11), gy = clamp(-n.vy * FEEL.furSway, -11, 11);
      n.svx += ((gx - n.sx) * 700 - n.svx * 12) * dt; n.sx += n.svx * dt;
      n.svy += ((gy - n.sy) * 700 - n.svy * 12) * dt; n.sy += n.svy * dt;
    }
    swayV += ((clamp(-AV * 0.9, -9, 9) - sway) * 500 - swayV * 9) * dt; sway += swayV * dt;
    popV += (-pop * 900 - popV * 17) * dt; pop += popV * dt;

    if (playing) {
      const p = progress();
      while (judged.length && p < judged.length * TAU - 1.2) { judged.pop(); showDots(); }
      if (judged.length < laps && p >= (judged.length + 1) * TAU - 0.03) finishLap();
      if (judged.length === laps) finishAll();
    } else {
      morph += (1 - morph) * Math.min(1, dt * 5);
    }
  }

  function drawFinger() {
    const drop = morph * 480;
    if (drop > 470) return;
    ctx.save(); ctx.translate(0, drop);
    const bottom = H / 2 / S + 60;
    ctx.beginPath();
    ctx.moveTo(-41, bottom); ctx.lineTo(-37, 0);
    ctx.bezierCurveTo(-36, -54, 36, -54, 37, 0);
    ctx.lineTo(41, bottom); ctx.closePath();
    const g = ctx.createLinearGradient(-41, 0, 41, 0);
    g.addColorStop(0, '#e2a585'); g.addColorStop(0.35, '#f8cdb2'); g.addColorStop(1, '#e5aa8b');
    ctx.fillStyle = g; ctx.fill();
    ctx.beginPath();          // 손톱
    ctx.moveTo(-21, 14); ctx.bezierCurveTo(-25, -40, 25, -40, 21, 14);
    ctx.bezierCurveTo(16, 25, -16, 25, -21, 14);
    ctx.fillStyle = '#fde3d8'; ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = '#dc9c7e'; ctx.stroke();
    ctx.beginPath();          // 마디 주름
    ctx.moveTo(-20, 190); ctx.quadraticCurveTo(0, 197, 20, 190);
    ctx.moveTo(-15, 200); ctx.quadraticCurveTo(0, 206, 15, 200);
    ctx.stroke();
    ctx.restore();
  }

  function draw() {
    const c = contact(), tip = nodes[NODES - 1];
    if (ears) drawEars(lerp(R(c.q) + 34, EAR_D, morph));
    drawFinger();
    if (playing) {
      const g = guideR(Math.abs(P - START));
      ctx.beginPath(); ctx.ellipse(0, 0, g * kx, g * ky, 0, 0, TAU);
      ctx.setLineDash([3, 13]); ctx.lineDashOffset = -time * 8;
      ctx.lineWidth = near ? 6 : 5;
      ctx.strokeStyle = near === 2 ? '#ffe27a' : '#fff';
      ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.save(); ctx.scale(1 + pop, 1 + pop);
    drawCoil({ q: c.q, dir: c.dir, morph, sway, kx, ky });
    ctx.restore();
    drawFurPath([...nodes].reverse(), { wire: playing });
    if (playing && !held) drawGrab(tip.x, tip.y);
  }
  return { title, enter, down, move, up, step, draw };
}
