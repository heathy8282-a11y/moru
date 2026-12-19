'use strict';

// 인형 전체를 빈 공간에 맞춰 보여 줄 때의 자리와 크기. 귀가 길면 조금 작아짐
function fitDoll(height) {
  const top = Math.min(-236, HEAD.y + EAR.y - Math.cos(EAR.a) * (doll.earLength + 40)), bottom = 240;
  const s = Math.min(1, height / (bottom - top + 12));
  return { y: -(top + bottom) / 2 * s, s };
}
const dollView = () => { const v = fitDoll(area.h); return { y: area.cy + v.y, s: v.s }; };
// 가운데가 정해진 화면: 위아래로 필요한 만큼(top~bottom) 보이게 맞춤
const spanView = (top, bottom, max = 0.9) => () => {
  const s = Math.min(max, area.h / (bottom - top)); return { y: area.cy - (top + bottom) / 2 * s, s };
};
const toLocal = (p, v) => ({ x: p.x / v.s, y: (p.y - v.y) / v.s });
function inView(v, paint) {
  ctx.save(); ctx.translate(0, v.y); ctx.scale(v.s, v.s); paint(); ctx.restore();
}
function praiseAt(v, p, result, n) { praise(result, n, p.x * v.s, v.y + p.y * v.s, 30); }
function drawHeadOnTop() { ctx.save(); ctx.translate(HEAD.x, HEAD.y); drawHead(); ctx.restore(); }

// 앞 고리에 아래에서 넣은 손가락. out이 1이면 다 빠짐
function drawFinger(out = 0) {
  if (out > 0.98) return;
  ctx.save(); ctx.translate(0, out * 560); ctx.scale(0.8, 0.8);
  ctx.beginPath();
  ctx.moveTo(-41, 640); ctx.lineTo(-37, 0); ctx.bezierCurveTo(-36, -50, 36, -50, 37, 0); ctx.lineTo(41, 640); ctx.closePath();
  const g = ctx.createLinearGradient(-41, 0, 41, 0);
  g.addColorStop(0, '#e2a585'); g.addColorStop(0.35, '#f8cdb2'); g.addColorStop(1, '#e5aa8b');
  ctx.fillStyle = g; ctx.fill();
  ctx.beginPath(); ctx.moveTo(-21, 14); ctx.bezierCurveTo(-25, -38, 25, -38, 21, 14); ctx.bezierCurveTo(16, 25, -16, 25, -21, 14);
  ctx.fillStyle = '#fde3d8'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#dc9c7e'; ctx.stroke();
  ctx.restore();
}

/* ===== 0. 색 고르기 ===== */
const colorStage = {
  title: '모루 색 고르기',
  enter() {
    setMsg('어떤 색 모루로 만들까요?');
    setOptions(Object.entries(COLORS).map(([key, c]) => ({
      label: c.name, color: c.fur[2], on: () => doll.color === key,
      pick: () => { doll.color = key; pal = c; }
    })));
    setGo('만들기 시작');
  },
  go: () => nextStage(),
  draw() { inView(dollView(), () => { drawShadow(); drawBear(); }); }
};

/* ===== 1. 고리: 반으로 접고 두 번 돌리기 ===== */
const loopStage = (() => {
  const GRAB = 150, TOP = -110, DOWN = 1.52, ARC = Math.PI * LOOP_R, KNOT = 54, LENGTH = 300;
  const JOIN = { x: 0, y: TOP + LOOP_R * 2 + KNOT / 2 };
  const view = spanView(-160, 215);
  let phase, fold, foldTo, twist, side, shown;
  // 접은 모양에서 고리 아래가 꼬인 모양으로 t만큼 바뀜
  function points(sign, t) {
    const pts = []; let x = 0, y = TOP;
    for (let s = 0; s <= LENGTH; s += 6) {
      let tx, ty;
      if (s < ARC) { tx = Math.sin(s / LOOP_R) * LOOP_R; ty = TOP + LOOP_R - Math.cos(s / LOOP_R) * LOOP_R; }
      else if (s < ARC + KNOT) { tx = 11 * Math.sin((s - ARC) / KNOT * TAU * FEEL.twistTurns); ty = TOP + LOOP_R * 2 + s - ARC; }
      else { tx = 14 * smooth((s - ARC - KNOT) / 30); ty = TOP + LOOP_R * 2 + s - ARC; }
      pts.push({ x: sign * lerp(x, tx, t), y: lerp(y, ty, t) });
      const a = fold * smooth(s / 78);
      x += Math.cos(a) * 6; y += Math.sin(a) * 6;
    }
    return pts;
  }
  const grip = sign => points(sign, 0)[GRAB / 6];
  return {
    title: '고리 만들기', view,
    enter() {
      phase = 'fold'; fold = foldTo = shown = 0; side = 0; twist = createTwist(false);
      setDots([], 2); setMsg('모루를 아래로 내려 반으로 접어요');
    },
    down(w) {
      const p = toLocal(w, view());
      if (phase === 'done') return false;
      if (phase === 'twist') { twist.down(); this.move(w); return true; }
      side = p.x < 0 ? -1 : 1;
      if (dist(p, grip(side)) > 80) { side = 0; setMsg('반짝이는 곳을 잡아 주세요'); return false; }
      return true;
    },
    move(w) {
      const p = toLocal(w, view());
      if (phase === 'fold' && side) {
        const x = side * p.x, y = p.y - TOP;
        if (Math.hypot(x, y) > 30 && y > -20) foldTo = clamp(Math.atan2(y, Math.max(0, x - 34)), 0, DOWN);
        if (foldTo > 1.36) {
          foldTo = DOWN; side = 0; phase = 'twist';
          setDots(['good'], 2); praiseAt(view(), JOIN, 'good', 0); setMsg('고리 아래를 두 번 돌려요');
        }
      } else if (phase === 'twist') {
        twist.move(p, JOIN);
        if (twist.t === 1) {
          phase = 'done'; setDots(['good', 'perfect'], 2); praiseAt(view(), JOIN, 'perfect', 1);
          setMsg('손가락 두 개 크기 고리 완성!'); later(1.4, nextStage);
        }
      }
    },
    up() { side = 0; },
    step(dt) { fold += (foldTo - fold) * Math.min(1, dt * 24); shown += (twist.t - shown) * Math.min(1, dt * 18); },
    draw() {
      inView(view(), () => {
        if (phase === 'twist') drawTurnGuide(JOIN, 92, twist.t, twist.angle);
        for (const sign of [-1, 1]) drawWire(points(sign, smooth(shown)), { shadow: true, end: true, wire: true });
        if (phase === 'fold' && !side) for (const sign of [-1, 1]) { const g = grip(sign); drawGrab(g.x, g.y); }
      });
    }
  };
})();

/* ===== 2. 귀: 모루 끝을 모두 고리에 통과시키고, 당겨서 길이 정하기 ===== */
const earStage = (() => {
  const FIRST = 84, BEND = Math.PI * 14, view = spanView(-300, 200);
  let phase, t, length, held, from;
  // 위로 뻗은 모루가 t만큼 구부러져 안쪽으로 내려옴
  function bendPoints(side, k) {
    const pts = [], total = FIRST * 2 + BEND;
    let x = EAR.x + Math.cos(EAR.a) * 14, y = EAR.y + Math.sin(EAR.a) * 14;
    for (let s = 0; s <= total + 50; s += 6) {
      pts.push({ x: side * x, y });
      const a = EAR.a - Math.PI * k * smooth((s - FIRST) / BEND) - 0.25 * k * smooth((s - total + 40) / 60);
      x += Math.sin(a) * 6; y -= Math.cos(a) * 6;
    }
    return pts;
  }
  const GRIP = Math.round((FIRST * 2 + BEND) / 6);
  const knot = () => { for (const side of [-1, 1]) drawWire([{ x: 0, y: -LOOP_R }, { x: side * EAR.x * 0.6, y: EAR.y - 4 }, { x: side * (EAR.x + 12), y: EAR.y + 6 }]); };
  return {
    title: '귀 만들기', view,
    enter() { phase = 'through'; t = 0; length = FIRST; held = false; setMsg('두 끝을 내려 고리에 통과시켜요'); },
    down(w) {
      const p = toLocal(w, view());
      if (phase === 'through') {
        const g = bendPoints(1, t)[GRIP];
        if (dist({ x: Math.abs(p.x), y: p.y }, g) > 90) { setMsg('반짝이는 모루 끝을 잡아 주세요'); return false; }
      } else from = { y: p.y, length };
      held = true;
      return true;
    },
    move(w) {
      const p = toLocal(w, view());
      if (phase === 'through') {      // 양쪽이 함께 움직임
        const q = { x: Math.abs(p.x), y: p.y }, now = t; let min = Infinity;
        for (let k = Math.max(0, now - 0.15); k <= Math.min(1, now + 0.15); k += 0.01) {
          const d = dist(bendPoints(1, k)[GRIP], q);
          if (d < min) { min = d; t = k; }
        }
        if (t > 0.9) {
          phase = 'pull'; t = 1; from = { y: p.y, length };
          praiseAt(view(), { x: 0, y: 0 }, 'done', 1); setMsg('당기면 짧은 귀, 올리면 긴 귀'); setGo('이 귀로 할래요');
        }
      } else {
        const was = length > EAR.rabbit;
        length = clamp(from.length - (p.y - from.y) * 0.6, EAR.min, EAR.max);
        if (was !== length > EAR.rabbit) { tone(600, 760, 0.07, 0.2); buzz(FEEL.vibrate); }
      }
    },
    up() { held = false; },
    go() { if (phase === 'pull') { doll.earLength = length; nextStage(); } },
    draw() {
      const v = view();
      inView(v, () => {
        if (phase === 'through') {
          knot();
          for (const side of [-1, 1]) drawWire(bendPoints(side, t), { shadow: true, end: true, wire: true });
          drawLoop();
          const path = [];
          for (let k = t; k <= 1; k += 0.05) path.push(bendPoints(1, k)[GRIP]);
          for (const side of [-1, 1]) {
            ctx.setLineDash([3, 13]); strokePath(path.map(q => ({ x: q.x * side, y: q.y })), 5, '#fff'); ctx.setLineDash([]);
            if (!held) drawGrab(side * path[0].x, path[0].y);
          }
          return;
        }
        const out = 80 + (FIRST - length) * 1.2;   // 당긴 만큼 아래로 더 나옴
        for (const side of [-1, 1]) {
          const ear = earPoints(side, length), end = ear[ear.length - 1];
          drawWire([...ear, ...smoothPath([[end.x, end.y], [side * 10, 8], [side * 13, 60], [side * 15, 70 + out]]).slice(1)], { shadow: true, end: true, wire: true });
        }
        knot(); drawLoop();
        const name = length > EAR.rabbit ? '토끼 귀' : '곰 귀';
        ctx.font = '800 26px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#3d2415';
        ctx.fillText(name, 0, EAR.y - Math.max(95, length * 0.88 + 55));
        if (!held) { drawGrab(0, 60 + out * 0.6); drawArrow(0, 78 + out * 0.6 + Math.sin(time * 4) * 8, Math.PI / 2); }
      });
    }
  };
})();

/* ===== 3. 귀 고정: 손가락을 넣고 귀를 오른쪽으로 두 번씩 꼬기 ===== */
const earTwistStage = (() => {
  const view = () => spanView(Math.min(-165, EAR.y - doll.earLength - 75), 170)();
  let now, twist, results;
  const middle = i => ({ x: (i ? -1 : 1) * (EAR.x + Math.sin(EAR.a) * doll.earLength * 0.6), y: EAR.y - Math.cos(EAR.a) * doll.earLength * 0.6 });
  return {
    title: '귀 고정하기', view,
    enter() {
      now = 0; twist = createTwist(true); results = [];
      setDots([], 2); setMsg('귀를 오른쪽으로 두 번 꼬아요');
    },
    get center() { return middle(now); },
    down(w) { if (now > 1) return false; twist.down(); this.move(w); return true; },
    move(w) {
      if (now > 1) return;
      twist.move(toLocal(w, view()), middle(now));
      if (twist.wrongWay) setMsg('반대예요! 오른쪽으로 돌려요');
      if (twist.t < 1) return;
      results.push('perfect'); setDots(results, 2); praiseAt(view(), middle(now), 'perfect', now);
      now++; twist = createTwist(true);
      if (now > 1) { setMsg('귀가 튼튼하게 고정됐어요!'); later(1.3, nextStage); }
      else setMsg('다른 귀도 오른쪽으로 두 번 꼬아요');
    },
    up() {},
    draw() {
      inView(view(), () => {
        for (const side of [-1, 1]) drawWire(hangPoints(side * 10, 30, side * 46, 130), { shadow: true, end: true, wire: true });
        for (const i of [0, 1]) drawEar(i, i === now ? twist.angle : 0);
        drawFinger(); drawLoop();
        if (now < 2) drawTurnGuide(middle(now), 66 + doll.earLength * 0.25, twist.t, twist.angle);
      });
    }
  };
})();

/* ===== 4·5·8. 길을 따라 양쪽을 한 번씩 두르기: 얼굴과 몸통 ===== */
function createWrap({ title, paths, view, firstText, secondText, doneText, paint }) {
  let side, follow, rope, held, pointer, results, finish;
  const counts = () => paths.map((p, i) => i < side ? 999 : i === side ? follow.count : 0);
  function start(i) {
    side = i; follow = createFollow(paths[i]); rope = createRope(follow.here); held = false;
  }
  return {
    title, view,
    enter() { start(0); finish = 0; results = []; setDots([], 2); setMsg(firstText); },
    down(w) {
      const p = toLocal(w, view());
      if (side > 1) return false;
      if (Math.min(dist(p, follow.here), dist(p, rope.grip)) > 80) { setMsg('반짝이는 모루를 잡아 주세요'); return false; }
      held = true; this.move(w); setMsg('점선을 따라 한 번 둘러요');
      return true;
    },
    move(w) {
      if (!held || side > 1) return;
      pointer = toLocal(w, view());
      follow.move(pointer);
      if (!follow.done) return;
      const result = follow.result, end = follow.here;
      held = false; results.push(result); setDots(results, 2); praiseAt(view(), end, result, side * 2);
      if (side === 0) { start(1); setMsg(secondText); }
      else { side = 2; setMsg(doneText); chime([784, 988, 1175, 1568]); later(1.8, nextStage); }
    },
    up() { if (held) setMsg('모루를 잡고 이어서 둘러요'); held = false; },
    step(dt) {
      if (side > 1) finish += (1 - finish) * Math.min(1, dt * 5);
      else rope.step(dt, follow.here, held && pointer);
    },
    draw() {
      inView(view(), () => {
        const back = side < 2 && follow.here.back;
        paint({
          counts: counts(), finish, side,
          rest(isBack) { if (side < 2 && back === isBack) drawWire(rope.nodes, { shadow: !back, end: true, wire: true }); }
        });
        if (side > 1) return;
        follow.drawGuide();
        if (!held) drawGrab(rope.grip.x, rope.grip.y);
      });
    }
  };
}
const faceWrapStage = createWrap({
  title: '얼굴 두르기', paths: FACE_PATHS, view: () => spanView(Math.min(-165, EAR.y - doll.earLength - 45), 175)(),
  firstText: '오른쪽 모루를 잡고 얼굴에 둘러요', secondText: '왼쪽 모루도 반대로 한 번 둘러요', doneText: '동그란 얼굴 완성!',
  paint({ counts, finish, side, rest }) {
    // 기다리는 모루와 앞 고리에 넣고 남은 모루는 얼굴 뒤로 늘어짐
    for (const i of [0, 1]) if (i !== side) {
      const s = i ? -1 : 1;
      drawWire(hangPoints(s * 14, 50, s * lerp(46, 18, finish), 115), { shadow: true, end: true, wire: true });
    }
    if (finish > 0.6) { drawFinger(finish); drawHead(); return; }
    rest(true);
    drawFaceWraps(counts, () => { drawEar(0); drawEar(1); drawFinger(finish); });
    rest(false);
  }
});
const bodyWrapStage = createWrap({
  title: '몸통 감기', paths: BODY_PATHS, view: spanView(-200, 250, 0.82),
  firstText: '남은 모루를 어깨 너머로 감아요', secondText: '반대쪽도 어깨 너머로 한 번 감아요', doneText: '남은 끝은 귀여운 꼬리가 됐어요!',
  paint({ counts, finish, rest }) {
    if (finish > 0.95) drawBody(); else drawBodyWraps(counts, { tail: finish, rest, shadow: true });
    drawHeadOnTop();
  }
});

/* ===== 6·7. 팔과 다리: 하나씩 접고 오른쪽으로 두 번 돌리기 ===== */
function createFold({ title, pair, legs, foldText, doneText }) {
  const view = spanView(-200, 310, 0.82);
  let twisting, twist, tip, want, done, grabbed, results;
  const spot = i => ({ x: LIMBS[i].x + LIMBS[i].dx * tip[i], y: LIMBS[i].y + LIMBS[i].dy * tip[i] });
  const middle = i => ({ x: LIMBS[i].x + LIMBS[i].dx * 62, y: LIMBS[i].y + LIMBS[i].dy * 62 });
  function folded(i) {
    doll.limbs[i] = clamp(1 + want[i] / LIMBS[i].wire, 0.9, 1.1);
    grabbed = -1; twisting = i; twist = createTwist(true);
    lapSound(1); buzz(FEEL.vibrate); setMsg('오른쪽으로 두 번 돌려 고정해요');
  }
  return {
    title, view,
    get center() { return middle(twisting); },
    enter() {
      twisting = grabbed = -1; results = [];
      tip = LIMBS.map(l => l.wire); want = [...tip]; done = LIMBS.map(() => false);
      setDots([], 2); setMsg(foldText);
    },
    down(w) {
      const p = toLocal(w, view()); let min = 85;
      if (results.length > 1) return false;
      if (twisting >= 0) { twist.down(); this.move(w); return true; }
      grabbed = -1;
      for (const i of pair) { const d = dist(spot(i), p); if (!done[i] && d < min) { min = d; grabbed = i; } }
      if (grabbed < 0) { setMsg('반짝이는 곳을 잡아 주세요'); return false; }
      return true;
    },
    move(w) {
      const p = toLocal(w, view());
      if (twisting >= 0) {
        const i = twisting;
        twist.move(p, middle(i));
        if (twist.wrongWay) setMsg('반대예요! 오른쪽으로 돌려요');
        if (twist.t < 1) return;
        done[i] = true; twisting = -1;
        results.push('perfect'); setDots(results, 2); praiseAt(view(), middle(i), 'perfect', results.length);
        if (results.length > 1) { setMsg(doneText); chime([784, 988, 1175]); later(1.4, nextStage); }
        else setMsg('반대쪽도 똑같이 접어요');
        return;
      }
      if (grabbed < 0) return;
      const l = LIMBS[grabbed];
      want[grabbed] = clamp((p.x - l.x) * l.dx + (p.y - l.y) * l.dy, -12, l.wire);
      if (want[grabbed] <= -12) folded(grabbed);
    },
    up() {                    // 몸 가까이에서 손을 떼면 접힘, 아니면 그대로 멈춤
      if (grabbed >= 0 && want[grabbed] < 28) folded(grabbed);
      grabbed = -1;
    },
    step(dt) { tip = tip.map((t, i) => t + (want[i] - t) * Math.min(1, dt * 26)); },
    draw() {
      inView(view(), () => {
        if (legs) for (const i of [0, 1]) drawLimb(i, foldedTip(i));
        for (const i of pair) {
          const k = 1 - clamp(tip[i] / LIMBS[i].wire, 0, 1);
          drawLimb(i, tip[i], { tail: legs ? lerp(20, 75, k) : lerp(60, 210, k), spin: i === twisting ? twist.angle : 0 });
        }
        if (legs) drawTrunk();
        drawHeadOnTop();
        if (twisting >= 0) { drawTurnGuide(middle(twisting), 84, twist.t, twist.angle); return; }
        for (const i of pair) {
          if (done[i]) continue;
          const s = spot(i);
          if (i === grabbed) {  // 여기까지 접으라는 표시
            ctx.beginPath(); ctx.arc(LIMBS[i].x, LIMBS[i].y, 28, 0, TAU);
            ctx.setLineDash([3, 10]); ctx.lineWidth = 5; ctx.strokeStyle = want[i] < 28 ? '#ffe27a' : '#fff'; ctx.stroke(); ctx.setLineDash([]);
          } else if (grabbed < 0) drawGrab(s.x, s.y);
        }
      });
    }
  };
}
const armStage = createFold({
  title: '팔 만들기', pair: [0, 1], legs: false, foldText: '반짝이는 곳을 얼굴 아래로 접어요', doneText: '양쪽 팔 완성!'
});
const legStage = createFold({
  title: '다리 만들기', pair: [2, 3], legs: true, foldText: '반짝이는 곳을 팔 아래로 접어요', doneText: '양쪽 다리 완성!'
});

/* ===== 얼굴 붙이기 ===== */
const faceStage = (() => {
  const LIFT = 42;            // 손가락에 가리지 않게 위로 띄우는 높이
  const REACH = { eyeL: 88, eyeR: 88, nose: 84 };
  const NAMES = { eyeL: '눈', eyeR: '눈', nose: '코' }, TABS = { eyeL: '왼쪽 눈', eyeR: '오른쪽 눈', nose: '코' };
  let parts, grabbed, lift, chosen;
  const view = () => {        // 귀 끝부터 턱까지 보이게 함
    const top = EAR.y - Math.cos(EAR.a) * (doll.earLength + 40) - 8, bottom = 100, room = area.h - 90;
    const s = Math.min(1.1, room / (bottom - top)); return { y: area.bottom - 90 - room / 2 - (top + bottom) / 2 * s, s };
  };
  const tray = i => toLocal({ x: [-75, 0, 75][i], y: area.bottom - 40 }, view());
  const missing = () => FACE_PARTS.filter(n => !parts[n].on);
  // 부품을 고르면 그 부품의 색 버튼이 나옴. 부품을 만져도 골라짐
  function choose(part) {
    chosen = part;
    setOptions([
      ...FACE_PARTS.map(n => ({ label: TABS[n], on: () => chosen === n, pick: () => choose(n) })),
      'br',
      ...Object.entries(part === 'nose' ? NOSES : EYES).map(([key, o]) => ({
        label: o.name, color: part === 'nose' ? o.base : eyeSwatch(o),
        on: () => doll.look[part] === key, pick: () => { doll.look[part] = key; }
      }))
    ]);
  }
  function refresh() {
    const left = missing();
    setDots(FACE_PARTS.map(n => parts[n].on ? 'good' : ''), FACE_PARTS.length);
    setGo(left.length ? '알아서 붙이기' : '다음');
    setMsg(left.length ? `${NAMES[left[0]]}${left[0] === 'nose' ? '를' : '을'} 끌어 붙여요` : '마음에 들 때까지 옮겨 보세요');
  }
  return {
    title: '얼굴 붙이기', view,
    enter() {
      grabbed = null; lift = 0; parts = {};
      setGo('알아서 붙이기'); setMsg('눈과 코를 골라 끌어 붙여요'); setDots([], FACE_PARTS.length);
      choose('eyeL');
      areaDirty = true; measureArea();
      FACE_PARTS.forEach((n, i) => { const t = tray(i); parts[n] = { on: false, x: t.x, y: t.y, to: t }; });
    },
    go() {
      const left = missing();
      if (!left.length) {
        for (const n of FACE_PARTS) doll.face[n] = { ...parts[n].to };
        nextStage(); return;
      }
      const base = defaultFace();
      for (const n of left) { parts[n].on = true; parts[n].to = base[n]; }
      lapSound(2); refresh();
    },
    down(w) {
      const p = toLocal(w, view()); let min = 44;
      for (const n of [...FACE_PARTS].reverse()) {   // 위에 있는 부품 먼저
        const d = dist(p, parts[n]);
        if (d < min - 6) { min = d; grabbed = n; }
      }
      if (!grabbed) return false;
      if (grabbed !== chosen) choose(grabbed);
      lift = 0; parts[grabbed].grip = { x: parts[grabbed].x - p.x, y: parts[grabbed].y - p.y }; parts[grabbed].p = p;
      tone(500, 620, 0.06, 0.2);
      return true;
    },
    move(w) { if (grabbed) parts[grabbed].p = toLocal(w, view()); },
    up() {
      if (!grabbed) return;
      const n = grabbed, q = parts[n], r = Math.hypot(q.to.x, q.to.y); grabbed = null;
      if (r < REACH[n] + 45) {  // 머리 밖으로 조금 나가면 안쪽으로 당겨 줌
        const k = Math.min(1, REACH[n] / (r || 1));
        q.to = { x: q.to.x * k, y: q.to.y * k }; q.on = true;
        lapSound(FACE_PARTS.indexOf(n)); buzz(FEEL.vibrate);
      } else q.on = false;
      refresh();
    },
    step(dt) {
      lift += (1 - lift) * Math.min(1, dt * 14);
      FACE_PARTS.forEach((n, i) => {
        const q = parts[n];
        if (n === grabbed) q.to = { x: q.p.x + q.grip.x * (1 - lift), y: q.p.y + q.grip.y * (1 - lift) - LIFT * lift };
        else if (!q.on) q.to = tray(i);
        const k = Math.min(1, dt * (n === grabbed ? 40 : 16));
        q.x += (q.to.x - q.x) * k; q.y += (q.to.y - q.y) * k;
      });
    },
    draw() {
      const v = view();
      strokePath([{ x: -122, y: area.bottom - 40 }, { x: 122, y: area.bottom - 40 }], 76, '#d9ece5');
      inView(v, () => {
        drawHead();
        for (const n of FACE_PARTS) drawFacePart(n, parts[n].x, parts[n].y);
      });
    }
  };
})();

/* ===== 꾸미기 ===== */
const decoStage = {
  title: '꾸미기',
  enter() {
    setMsg('소품을 골라 달아 주세요');
    setOptions([
      ...Object.entries(ACCESSORIES).map(([key, label]) => ({
        label, on: () => doll.accessory === key, pick: () => { doll.accessory = key; }
      })),
      { label: '키링 고리', on: () => doll.keyring, pick: () => { doll.keyring = !doll.keyring; } }
    ]);
    setGo('완성하기');
  },
  go: () => nextStage(),
  draw() { inView(dollView(), () => { drawShadow(); drawBear({ accessory: doll.accessory, keyring: doll.keyring }); }); }
};

/* ===== 완성 ===== */
const doneStage = (() => {
  let tilt, tiltV, squash, squashV, saving;
  const bear = () => { drawShadow(); drawBear({ accessory: doll.accessory, keyring: doll.keyring }); };
  function picture() {
    const c = document.createElement('canvas'), keep = ctx;
    c.width = 1080; c.height = 1350;
    ctx = c.getContext('2d');
    ctx.fillStyle = '#a9cfc4'; ctx.fillRect(0, 0, 1080, 1350);
    ctx.lineCap = ctx.lineJoin = 'round';
    const v = fitDoll(1200 / 2.5); ctx.translate(540, 675); ctx.scale(2.5, 2.5);
    ctx.translate(0, v.y); ctx.scale(v.s, v.s);
    bear();
    ctx = keep;
    return new Promise(done => c.toBlob(done, 'image/png'));
  }
  async function saveImage() {
    if (saving) return;
    saving = true;
    try {
      const blob = await picture();
      if (!blob) throw new Error('no image');
      const file = new File([blob], 'moru-doll.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file] }); return; }
        catch (e) { if (e.name === 'AbortError') return; }   // 공유 창을 닫은 경우
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = file.name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      if (stage === doneStage) setMsg('이미지를 저장했어요');
    } catch (e) {
      if (stage === doneStage) setMsg('저장하지 못했어요. 다시 눌러 주세요');
    } finally { saving = false; }
  }
  return {
    get title() { return isRabbit() ? '모루 토끼 완성!' : '모루 곰 완성!'; },
    enter() {
      tilt = squash = tiltV = 0; squashV = -3; saving = false;
      setMsg('인형을 톡톡 건드려 보세요'); setGo('이미지 저장');
      $('alt').textContent = '다시 만들기'; $('alt').hidden = false;
      chime([784, 988, 1175, 1568]); burst(0, area.cy, 120, 50);
    },
    go: saveImage,
    alt: () => goStage(0),
    down(w) {
      const p = toLocal(w, dollView());
      if (Math.abs(p.x) > 150 || Math.abs(p.y) > 240) return false;
      tiltV += (p.x < 0 ? 1 : -1) * 2.2; squashV -= 1.6;
      tone(700, 900, 0.08, 0.25); buzz(FEEL.vibrate);
      return false;
    },
    step(dt) {
      tiltV += (-tilt * 190 - tiltV * 4) * dt; tilt += tiltV * dt;
      squashV += (-squash * 500 - squashV * 10) * dt; squash += squashV * dt;
    },
    draw() {
      inView(dollView(), () => {
        ctx.translate(0, 225); ctx.rotate(clamp(tilt, -0.35, 0.35));
        const q = clamp(squash, -0.2, 0.2); ctx.scale(1 - q, 1 + q); ctx.translate(0, -225);
        bear();
      });
    }
  };
})();
