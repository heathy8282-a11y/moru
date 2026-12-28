'use strict';
/* ===== 손동작이 곧 디자인이 되는 단계들: 서랍, 머리 더 감기, 털 부풀리기, 다듬기, 자세 잡기 =====
   Perfect·콤보는 재미로만 쓰고, 인형 모양은 손동작으로 정한 값만 따름 */

// 다른 색 모루를 잠깐 그릴 때 (서랍 속 모루)
function withColor(key, paint) { const keep = pal; pal = COLORS[key]; try { paint(); } finally { pal = keep; } }

/* ===== 1. 모루 고르기: 서랍을 당겨 열고 모루 한 가닥을 끌어 꺼내기 ===== */
const drawerStage = (() => {
  const TOP = 40, DEPTH = 150, FRONT = 74, HOOK = { x: 0, y: -262 }, KEYS = Object.keys(COLORS);
  const view = spanView(-290, 300, 1);
  let open, openV, target, phase, held, from, grabbed, rope, hang, picked, pointer;
  const frontTop = () => TOP + open * DEPTH;
  const rowY = k => frontTop() - DEPTH + 18 + k * 22;
  const strandPts = k => Array.from({ length: 23 }, (_, i) => ({ x: -128 + i * 11.6, y: Math.sin(i * 0.7 + k) * 3 }));
  function drawStrand(key, k) {
    ctx.save(); ctx.translate(0, rowY(k));
    withColor(key, () => drawSprite(`strand|${key}|${furLen()}`, 340, 70, () => withColor(key, () => drawWire(strandPts(k)))));
    ctx.restore();
  }
  function pick(key) {
    if (picked === key) return;
    picked = key; doll.color = key; pal = COLORS[key];
    hang = createRope(HOOK, 20);
    lapSound(3); buzz(FEEL.vibrate); burst(0, view().y + (HOOK.y + 120) * view().s, 50, 18);
    setMsg(`${COLORS[key].name} 모루를 골랐어요! 다른 모루로 바꿔도 돼요`); setGo('이 모루로 만들기');
  }
  return {
    title: '모루 고르기', view,
    enter() {
      open = openV = target = 0; phase = 'closed'; held = false; grabbed = null; picked = null; hang = null;
      setMsg('서랍 손잡이를 아래로 당겨 열어요');
    },
    down(w) {
      const p = toLocal(w, view());
      pointer = p;
      if (phase === 'closed') {
        if (Math.abs(p.x) > 180 || p.y < frontTop() - 20 || p.y > frontTop() + FRONT + 30) { setMsg('서랍 손잡이를 잡아 주세요'); return false; }
        held = true; from = { y: p.y, open }; return true;
      }
      if (p.y < TOP || p.y > frontTop() || Math.abs(p.x) > 150) return false;
      let best = -1, min = 16;
      KEYS.forEach((key, k) => { const d = Math.abs(p.y - rowY(k)); if (key !== picked && d < min) { min = d; best = k; } });
      if (best < 0) return false;
      grabbed = KEYS[best]; rope = createRope(p, 14); from = { y: p.y };
      tone(500, 640, 0.06, 0.2); buzz(FEEL.vibrate);
      return true;
    },
    move(w) {
      pointer = toLocal(w, view());
      if (phase === 'closed' && held) open = clamp(from.open + (pointer.y - from.y) / DEPTH, 0, 1.08);
    },
    up() {
      if (phase === 'closed' && held) {
        held = false;
        if (open > 0.4) {
          target = 1; phase = 'open'; lapSound(1); buzz(FEEL.vibrate);
          setMsg('마음에 드는 모루를 위로 끌어 꺼내요');
        } else target = 0;
      } else if (grabbed) {
        const key = grabbed; grabbed = null;
        if (pointer.y < TOP - 40 || Math.abs(pointer.y - from.y) < 8) pick(key);   // 꺼내거나 톡 누르면 고름
        else tone(420, 320, 0.07, 0.15);
      }
    },
    go() { if (picked) nextStage(); },
    step(dt) {
      if (!(phase === 'closed' && held)) {      // 서랍은 살짝 튕기며 멈춤
        openV += ((target - open) * 260 - openV * 14) * dt; open += openV * dt;
      }
      if (grabbed) rope.step(dt, pointer, pointer);
      if (hang) hang.step(dt, HOOK, null);
    },
    draw() {
      inView(view(), () => {
        // 고른 모루가 걸려 있는 고리
        ctx.beginPath(); ctx.arc(HOOK.x, HOOK.y - 8, 10, 0, TAU); ctx.lineWidth = 5; ctx.strokeStyle = '#8d7433'; ctx.stroke();
        if (hang) drawWire(hang.nodes, { end: true, wire: true });
        else {
          ctx.font = '700 22px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(61,36,21,.45)';
          ctx.fillText('고른 모루가 여기에 걸려요', 0, HOOK.y + 110);
        }
        // 서랍장 윗판
        roundRect(-182, TOP - 26, 364, 26, 8, '#a8754a', '#7a4f2d');
        // 서랍 속 (열린 만큼 보임)
        const ft = frontTop();
        if (ft > TOP + 1) {
          ctx.save(); ctx.beginPath(); ctx.rect(-170, TOP, 340, ft - TOP); ctx.clip();
          ctx.fillStyle = '#6b4529'; ctx.fillRect(-170, TOP, 340, ft - TOP);
          KEYS.forEach((key, k) => { if (key !== picked && key !== grabbed) drawStrand(key, k); });
          const g = ctx.createLinearGradient(0, TOP, 0, TOP + 30); g.addColorStop(0, 'rgba(0,0,0,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g; ctx.fillRect(-170, TOP, 340, 30);
          ctx.restore();
        }
        // 서랍 앞판과 손잡이
        roundRect(-174, ft, 348, FRONT, 12, '#c8925e', '#8a5a33');
        roundRect(-48, ft + 28, 96, 18, 9, '#7a4b27', '#5a3418');
        ctx.font = '800 15px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#5a3418';
        ctx.fillText('모루 서랍', 0, ft + 20);
        if (phase === 'closed' && !held) { drawGrab(0, ft + 37); drawArrow(0, ft + FRONT + 22 + Math.sin(time * 4) * 6, Math.PI / 2); }
        if (grabbed) withColor(grabbed, () => drawWire(rope.nodes, { end: true, wire: true }));
      });
    }
  };
})();
function roundRect(x, y, w, h, r, fill, line) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = line; ctx.stroke();
}

/* ===== 3-2. 머리 더 감기: 한 바퀴 더 감을 때마다 머리가 커짐 (최대 3바퀴) ===== */
const headMoreStage = (() => {
  const view = () => spanView(Math.min(-175, (EAR.y - doll.earLength - 45) * 1.16), 185)();
  const RING = [[58, 50], [84, 0], [62, -52], [0, -76], [-62, -52], [-84, 0], [-60, 50, 1], [0, 76, 1], [52, 58, 1]];
  let follow, rope, held, pointer, shown, done;
  const lap = () => { const k = headScale(); return smoothPath(RING.map(([x, y, b]) => [x * k, y * k + 4, b])); };
  function start() { follow = createFollow(lap()); rope = createRope(follow.here); held = false; }
  return {
    title: '머리 더 감기', view,
    enter() {
      start(); shown = headScale(); done = false;
      setDots([], 2); setGo('이 크기로 할래요');
      setMsg('한 바퀴 더 감으면 머리가 커져요. 지금 크기가 좋으면 버튼을 눌러요');
    },
    down(w) {
      if (done) return false;
      const p = toLocal(w, view());
      if (Math.min(dist(p, follow.here), dist(p, rope.grip)) > 80) { setMsg('반짝이는 모루를 잡고 점선을 따라 감아요'); return false; }
      held = true; this.move(w); return true;
    },
    move(w) {
      if (!held || done) return;
      pointer = toLocal(w, view()); follow.move(pointer);
      if (!follow.done) return;
      held = false;
      doll.head.wraps++;
      const n = doll.head.wraps - 1;
      setDots(Array(n).fill('good'), 2); praiseAt(view(), follow.here, follow.result, n + 1);
      if (doll.head.wraps >= 3) { done = true; setGo(''); setMsg('가장 큰 머리가 됐어요!'); later(1.5, nextStage); }
      else { start(); setMsg('머리가 커졌어요! 한 바퀴 더 감거나 버튼을 눌러요'); }
    },
    up() { held = false; },
    go() { nextStage(); },
    step(dt) {
      shown += (headScale() - shown) * Math.min(1, dt * 8);
      if (!done) rope.step(dt, follow.here, held && pointer);
    },
    draw() {
      inView(view(), () => {
        const runs = done ? [] : pathRuns(follow.path, follow.count);
        for (const r of runs) if (r.back) drawWire(r.pts);
        ctx.save(); const k = shown / headScale(); ctx.scale(k, k); drawHead(); ctx.restore();
        for (const r of runs) if (!r.back) drawWire(r.pts);
        if (done) return;
        drawWire(rope.nodes, { shadow: true, end: true, wire: true });
        follow.drawGuide();
        if (!held) drawGrab(rope.grip.x, rope.grip.y);
      });
    }
  };
})();

/* ===== 6. 털 부풀리기: 문지를수록 복슬복슬 (매끈 → 보통 → 복슬 → 아주 복슬) ===== */
const fluffStage = (() => {
  const STEPS = [600, 1500, 2700];
  let meter, last, sparkAt;
  // 털을 부풀리면 삐죽 털이 생김: 많이 부풀릴수록 많이 (3~6군데)
  const STRAY_ORDER = [0, 2, 4, 1, 5, 3];
  return {
    title: '털 부풀리기', view: dollView,
    enter() {
      doll.fur.fluff = 0; meter = 0; sparkAt = 0;
      setDots([], 3); setGo('이 털로 할래요'); setMsg('인형을 손가락으로 문질러 털을 세워요');
    },
    down(w) {
      const p = toLocal(w, dollView());
      if (Math.abs(p.x) > 190 || p.y < -280 || p.y > 250) return false;
      last = p; return true;
    },
    move(w) {
      const p = toLocal(w, dollView()), d = dist(p, last);
      last = p; meter += d;
      if (meter - sparkAt > 90) {
        sparkAt = meter; tone(900 + Math.random() * 300, 700, 0.03, 0.06, 'triangle');
        const v = dollView(); burst(p.x * v.s, v.y + p.y * v.s, 4, 3);
      }
      const level = STEPS.filter(s => meter >= s).length;
      if (level > doll.fur.fluff) {
        doll.fur.fluff = level;
        setDots(Array(level).fill('good'), 3); lapSound(level + 1); buzz(FEEL.vibrate * 2);
        labels.push({ text: FUR_NAMES[level], perfect: level === 3, age: 0 });
        setMsg(level === 3 ? '아주 복슬복슬! 이제 버튼을 눌러요' : `털 느낌: ${FUR_NAMES[level]}. 더 문지르면 더 복슬해져요`);
      }
    },
    up() {},
    go() {
      const n = 3 + doll.fur.fluff;
      doll.fur.strays = Array(STRAY_COUNT).fill(false);
      STRAY_ORDER.slice(0, n).forEach(i => { doll.fur.strays[i] = true; });
      doll.fur.trim = 0;
      nextStage();
    },
    draw() { inView(dollView(), () => { drawShadow(); drawBear({ face: false }); }); }
  };
})();

/* ===== 7-1. 다듬기: 가위로 삐죽한 털 자르기 (안 잘라도 괜찮음) ===== */
const trimStage = (() => {
  let held, pointer, prev, total, cut;
  function snip(i) {
    doll.fur.strays[i] = false; cut++;
    tone(2200, 900, 0.05, 0.22, 'square'); tone(1600, 700, 0.04, 0.12, 'square', 0.06); buzz(FEEL.vibrate);
    const a = strayAnchors()[i], v = dollView();
    for (let k = 0; k < 10; k++) {          // 잘린 털이 떨어짐
      const ang = Math.random() * TAU, sp = 60 + Math.random() * 120;
      sparks.push({ x: a.x * v.s, y: v.y + a.y * v.s, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp + 80,
        life: 1, size: 3 + Math.random() * 4, spin: Math.random() * 3, color: pal.fur[k % 4] });
    }
    labels.push({ text: '싹둑!', perfect: false, age: 0 });
    setDots(Array(cut).fill('good'), total);
    if (cut >= total) { setMsg('깔끔하게 다듬었어요!'); later(1.2, nextStage); }
    else setMsg(`${total - cut}군데 남았어요. 그대로 둬도 귀여워요`);
  }
  // 선분 ab와 점 c 사이 거리
  function segDist(a, b, c) {
    const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy || 1;
    const t = clamp(((c.x - a.x) * dx + (c.y - a.y) * dy) / l, 0, 1);
    return Math.hypot(a.x + dx * t - c.x, a.y + dy * t - c.y);
  }
  return {
    title: '털 다듬기', view: dollView,
    enter() {
      held = false; cut = 0; total = doll.fur.strays.filter(Boolean).length;
      setDots([], total); setGo('다 다듬었어요');
      setMsg(total ? '삐죽한 털을 가위로 스치듯 싹둑 잘라요' : '다듬을 털이 없어요');
    },
    down(w) { pointer = prev = toLocal(w, dollView()); held = true; return true; },
    move(w) {
      pointer = toLocal(w, dollView());
      const pts = strayAnchors();
      doll.fur.strays.forEach((on, i) => { if (on && segDist(prev, pointer, { x: pts[i].x + Math.cos(pts[i].a) * 18, y: pts[i].y + Math.sin(pts[i].a) * 18 }) < 30) snip(i); });
      prev = pointer;
    },
    up() { held = false; },
    go() { doll.fur.trim = total ? cut / total : 1; nextStage(); },
    draw() {
      inView(dollView(), () => {
        drawShadow(); drawBear({ face: false });
        const pts = strayAnchors();
        if (!held) doll.fur.strays.forEach((on, i) => { if (on) drawGrab(pts[i].x + Math.cos(pts[i].a) * 22, pts[i].y + Math.sin(pts[i].a) * 22); });
        if (held) drawScissors(pointer.x, pointer.y);
      });
    }
  };
})();
function drawScissors(x, y) {
  const open = 0.25 + Math.abs(Math.sin(time * 14)) * 0.25;
  ctx.save(); ctx.translate(x, y - 34); ctx.rotate(-0.6);
  for (const s of [-1, 1]) {
    ctx.save(); ctx.rotate(s * open);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(38, s * 3); ctx.lineTo(0, s * 6); ctx.closePath();
    ctx.fillStyle = '#dfe6ea'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#5d6870'; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(-16, s * 8, 11, 8, 0, 0, TAU); ctx.lineWidth = 5; ctx.strokeStyle = '#e24a58'; ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/* ===== 7-2. 자세 잡기: 귀 끝과 팔다리 끝을 끌어 기울이기 ===== */
const poseStage = (() => {
  const RANGE = { ear: 0.25, limb: 0.3 }, STEP = 0.05;
  let grabbed, start;
  function handles() {
    const hs = headScale(), list = [];
    for (const i of [0, 1]) {
      const side = i ? -1 : 1, pts = earPoints(side, doll.earLength, 0, doll.earType === 'pointed', doll.pose.ears[i]);
      const tip = pts[Math.ceil(doll.earLength / 6) + 5];
      list.push({ kind: 'ear', i, side, x: tip.x * hs, y: HEAD.y + tip.y * hs, bx: side * EAR.x * hs, by: HEAD.y + EAR.y * hs });
    }
    for (let i = 0; i < 4; i++) {
      const l = limbAxis(i), f = (l.wire + foldedTip(i)) / 2;
      list.push({ kind: 'limb', i, side: i % 2 ? -1 : 1, x: l.x + l.dx * f, y: l.y + l.dy * f, bx: l.x, by: l.y });
    }
    return list;
  }
  const get = h => h.kind === 'ear' ? doll.pose.ears[h.i] : doll.pose.limbs[h.i];
  function set(h, v) {
    v = +(Math.round(clamp(v, -RANGE[h.kind], RANGE[h.kind]) / STEP) * STEP).toFixed(2);
    if (Math.abs(v - get(h)) < 1e-6) return;
    if (h.kind === 'ear') doll.pose.ears[h.i] = v; else doll.pose.limbs[h.i] = v;
    tone(700 + v * 900, 640, 0.03, 0.12, 'triangle'); buzz(8);
  }
  return {
    title: '자세 잡기', view: dollView,
    enter() { grabbed = null; setGo('이 자세로 할래요'); setMsg('귀 끝과 팔다리 끝을 끌어 자세를 잡아요'); },
    down(w) {
      const p = toLocal(w, dollView()); let min = 60;
      for (const h of handles()) { const d = dist(p, h); if (d < min) { min = d; grabbed = h; } }
      if (!grabbed) return false;
      start = { a: Math.atan2(p.y - grabbed.by, p.x - grabbed.bx), v: get(grabbed) };
      tone(500, 620, 0.06, 0.2);
      return true;
    },
    move(w) {
      if (!grabbed) return;
      const p = toLocal(w, dollView()), d = wrap(Math.atan2(p.y - grabbed.by, p.x - grabbed.bx) - start.a);
      // 오른쪽(+x) 귀는 바깥으로, 팔다리는 위로 기울면 양수
      const sign = grabbed.kind === 'ear' ? grabbed.side : (grabbed.i % 2 ? -1 : 1);
      set(grabbed, start.v + d * sign);
    },
    up() { grabbed = null; },
    go() { nextStage(); },
    draw() {
      inView(dollView(), () => {
        drawShadow(); drawBear({ face: false });
        if (!grabbed) for (const h of handles()) drawGrab(h.x, h.y);
      });
    }
  };
})();
