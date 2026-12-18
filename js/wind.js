'use strict';

/* ===== 바퀴 세기와 판정: 머리와 몸통 감기에 함께 씀 ===== */
function createLaps(laps) {
  const TOTAL = laps * TAU;
  let samples = [], judged = [];
  const show = () => setDots(judged, laps);
  show();
  return {
    angle: START, near: 0, judged,
    // errAt(진행한 각도)는 안내선에서 벗어난 비율
    track(to, errAt) {
      const before = Math.abs(this.angle - START);
      this.angle = clamp(this.angle + wrap(to - this.angle), START - TOTAL - 0.3, START + TOTAL + 0.3);
      const now = Math.abs(this.angle - START), lap = Math.floor(now / TAU), moved = now - before, err = errAt(now);
      this.near = err < FEEL.perfect ? 2 : err < FEEL.good ? 1 : 0;
      if (moved > 0 && lap < laps) {
        const s = samples[lap] || (samples[lap] = { w: 0, e: 0 });
        s.w += moved; s.e += err * moved;
      } else if (moved < 0) {
        samples.length = Math.min(samples.length, lap + 1);
      }
    },
    // 새로 한 바퀴가 끝났으면 판정을, 아니면 null을 돌려줌
    settle(p) {
      while (judged.length && p < judged.length * TAU - 1.2) { judged.pop(); show(); }
      if (judged.length >= laps || p < (judged.length + 1) * TAU - 0.03) return null;
      const s = samples[judged.length], err = s && s.w ? s.e / s.w : 1;
      const result = err <= FEEL.perfect ? 'perfect' : err <= FEEL.good ? 'good' : 'done';
      judged.push(result); show();
      return result;
    },
    get finished() { return judged.length === laps; },
    // 많이 벗어나도 10%까지만 모양이 달라짐
    get squash() {
      const list = samples.filter(s => s && s.w), err = list.reduce((t, s) => t + s.e / s.w, 0) / (list.length || 1);
      return clamp((err - FEEL.perfect) * 0.35, 0, 0.1);
    }
  };
}

/* ===== 2. 머리: 두 가닥 중 하나를 손가락에 감기 ===== */
const headStage = (() => {
  const NODES = 15, TOTAL = FEEL.headLaps * TAU;
  let playing, held, pointer, laps;
  let A, AV;                  // 감긴 각도, 그 속도
  let nodes, pop, popV, sway, swayV, morph;

  const progress = () => Math.abs(A - START);
  const guideR = p => 112 + 36 * clamp(p / TOTAL, 0, 1);
  const R = p => coilR(p, morph);
  const spot = (a, r) => ({ x: Math.cos(a) * r, y: Math.sin(a) * r });
  const radius = p => Math.hypot(p.x, p.y);

  function enter() {
    laps = createLaps(FEEL.headLaps);
    A = START; AV = 0; playing = true; held = false; pointer = { x: 0, y: 0 };
    pop = popV = sway = swayV = morph = 0;
    nodes = Array.from({ length: NODES }, (_, i) => ({
      ...spot(START, lerp(48, guideR(0), i / (NODES - 1))), vx: 0, vy: 0, sx: 0, sy: 0, svx: 0, svy: 0
    }));
    setMsg('한 가닥을 잡고 동그랗게 돌려요');
  }

  function move(p) {
    pointer = p;
    const r = radius(p);
    if (!playing || r < 22) return;   // 한가운데는 각도가 불안정해서 건너뜀
    laps.track(Math.atan2(p.y, p.x), now => Math.abs(r - guideR(now)) / guideR(now));
  }
  function down(p) {
    if (!playing) return false;
    if (dist(p, nodes[NODES - 1]) > 75) { setMsg('반짝이는 모루 끝을 잡아 주세요'); return false; }
    held = true; move(p);
    setMsg('점선을 따라 동그랗게 돌려요');
    return true;
  }
  function up() {
    held = false; laps.near = 0; popV += 1.6;
    if (playing) setMsg('모루 끝을 잡고 이어서 감아요');
  }
  function finishAll() {
    playing = held = false; laps.near = 0;
    laps.angle = A; AV = 0; popV += 2.5;
    doll.headShape = laps.squash;
    setMsg('머리 완성! 두 가닥이 남았어요');
    chime([784, 988, 1175, 1568]);
    later(1.9, nextStage);
  }

  // 모루가 감긴 뭉치에서 떨어져 나오는 지점
  function contact() {
    const p = progress(), dir = A < START ? -1 : 1, r = R(p), d = radius(nodes[NODES - 1]);
    const q = Math.max(0, p - (d > r ? Math.acos(r / d) : 0));
    return { q, dir, ...spot(START + dir * q, R(q)) };
  }

  function step(dt) {
    const w = FEEL.followSpeed;
    AV += ((laps.angle - A) * w * w - 2 * 0.8 * w * AV) * dt;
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
      const result = laps.settle(progress());
      if (result) {
        popV -= 3.4;          // 진동이 없는 폰에서도 느껴지는 "꾹"
        praise(result, laps.judged.length - 1, 0, 0, R(progress()));
      }
      if (laps.finished) finishAll();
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

  // 감지 않은 가닥은 뒤에서 기다리고, 다 감으면 두 가닥이 나란히 늘어짐
  function drawWaiting() {
    const strand = (x0, y0, x1, y1) => {
      const pts = [];
      for (let i = 0; i <= 16; i++) { const u = i / 16; pts.push({ x: lerp(x0, x1, u) + Math.sin(u * 3) * 5, y: lerp(y0, y1, u) }); }
      drawFurPath(pts, { start: false, end: true, wire: true });
    };
    strand(lerp(-28, -12, morph), lerp(30, 80, morph), lerp(-92, -14, morph), 205);
    if (morph > 0.1) strand(12, 80, 14, lerp(90, 205, morph));
  }

  function draw() {
    const c = contact(), tip = nodes[NODES - 1], near = laps.near;
    drawWaiting();
    drawEars(lerp(R(c.q) + 34, EAR_D, morph));
    drawFinger();
    if (playing) {
      ctx.beginPath(); ctx.arc(0, 0, guideR(Math.abs(laps.angle - START)), 0, TAU);
      ctx.setLineDash([3, 13]); ctx.lineDashOffset = -time * 8;
      ctx.lineWidth = near ? 6 : 5;
      ctx.strokeStyle = near === 2 ? '#ffe27a' : '#fff';
      ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.save(); ctx.scale(1 + pop, 1 + pop);
    drawCoil({ q: c.q, dir: c.dir, morph, sway });
    ctx.restore();
    drawFurPath([...nodes].reverse(), { wire: playing });
    if (playing && !held) drawGrab(tip.x, tip.y);
  }
  return { title: '머리 감기', enter, down, move, up, step, draw };
})();
