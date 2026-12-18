'use strict';

// 빙글빙글 돌린 양을 잼. 왔다 갔다 하는 것은 치지 않음
function createTwist() {
  let last = null, sum = 0;
  return {
    down() { last = null; },
    move(p, cx, cy) {
      const x = p.x - cx, y = p.y - cy;
      if (Math.hypot(x, y) < 18) return;
      const a = Math.atan2(y, x);
      if (last !== null) sum += wrap(a - last);
      last = a;
    },
    get angle() { return sum; },
    get t() { return clamp(Math.abs(sum) / (FEEL.twistTurns * TAU), 0, 1); }
  };
}
// 곰 전체를 빈 공간에 맞춰 보여 줄 때의 자리와 크기
const bearView = () => { const s = Math.min(1, area.h / 480); return { y: area.cy - 2 * s, s }; };
const toLocal = (p, v) => ({ x: p.x / v.s, y: (p.y - v.y) / v.s });
function inView(v, paint) {
  ctx.save(); ctx.translate(0, v.y); ctx.scale(v.s, v.s); paint(); ctx.restore();
}

/* ===== 0. 색 고르기 ===== */
const colorStage = {
  title: '모루 색 고르기',
  enter() {
    setMsg('어떤 색 곰을 만들까요?');
    setOptions(Object.entries(COLORS).map(([key, c]) => ({
      label: c.name, color: c.fur[2], on: () => doll.color === key,
      pick: () => { doll.color = key; pal = c; }
    })));
    setGo('만들기 시작');
  },
  go: () => nextStage(),
  draw() { inView(bearView(), () => { drawShadow(); drawBear(); }); }
};

/* ===== 1. 귀: 반 접기 → 꼬기 → 고리 두 개 ===== */
const earStage = (() => {
  const HALF = 170, EXTRA = 90, STEM = 44, TAIL = HALF - STEM, MID = { x: 0, y: 85 }, JOIN = { x: 0, y: MID.y - STEM };
  const UP = 1.5;             // 다 접었을 때의 각도
  let phase, fold, foldTo, twist, loops, size, grabbed, results;
  const view = () => { const s = Math.min(0.9, area.h / 350); return { y: area.cy + 25 * s, s }; };

  // 가운데에서 한쪽 끝까지의 점. HALF가 잡는 자리이고 그 뒤로 남은 모루가 이어짐
  function foldPts(side, angle) {
    const pts = []; let x = 0, y = 0;
    for (let s = 0; s <= HALF + EXTRA; s += 5) {
      pts.push({ x: MID.x + side * x, y: MID.y - y });
      const a = angle * smooth(s / 34);
      x += Math.cos(a) * 5; y += Math.sin(a) * 5;
    }
    return pts;
  }
  function twistPts(side, t) {
    const from = foldPts(side, UP), h = STEM * t, lean = 0.6 * t, k = smooth(t * 5), pts = [];
    from.forEach((p, i) => {
      const s = i * 5, over = Math.max(0, s - h), u = Math.min(s, h);
      const x = side * (9 * Math.sin(u / STEM * Math.PI * 3) + Math.sin(lean) * over), y = MID.y - u - Math.cos(lean) * over;
      pts.push({ x: lerp(p.x, x, k), y: lerp(p.y, y, k) });
    });
    return pts;
  }
  // t가 0이면 곧은 모루, 1이면 동그란 고리
  function loopPts(side, t, k = 1) {
    const pts = []; let x = 0, y = 0;
    const n = 30, d = TAIL * k / n;
    for (let i = 0; i <= n; i++) {
      pts.push({ x: JOIN.x + side * x, y: JOIN.y - y });
      const a = lerp(0.6, -0.85, t) + (i + 0.5) / n * TAU * 0.97 * t;
      x += Math.sin(a) * d; y += Math.cos(a) * d;
    }
    return pts;
  }
  // 고리를 만들고 남은 모루는 아래로 늘어짐
  function restPts(side, t, from) {
    const a0 = lerp(0.6, -0.85, t) + TAU * 0.97 * t, pts = []; let { x, y } = from;
    for (let s = 5; s <= EXTRA + 25 * t; s += 5) {
      const a = lerp(a0, Math.PI - 0.12, smooth(s / lerp(90, 22, t)) * smooth(t * 3));
      x += side * Math.sin(a) * 5; y -= Math.cos(a) * 5; pts.push({ x, y });
    }
    return pts;
  }
  const tipOf = pts => pts[pts.length - 1];
  const stemPts = side => twistPts(side, 1).filter((_, i) => i * 5 <= STEM + 2);
  const tips = () => [-1, 1].map((s, i) => phase === 'fold' ? foldPts(s, fold)[HALF / 5] : tipOf( loopPts(s, loops[i], size[i])));
  function mark(result) {
    const v = view(); results.push(result); setDots(results, 4);
    praise(result, results.length - 1, 0, v.y, 60);
  }
  return {
    title: '귀 만들기',
    enter() {
      phase = 'fold'; fold = foldTo = 0; twist = createTwist(); loops = [0, 0]; size = [1, 1]; grabbed = -1; results = [];
      setDots(results, 4); setMsg('긴 모루 하나를 위로 올려 반 접어요');
    },
    down(w) {
      const p = toLocal(w, view());
      if (phase === 'twist') { twist.down(); this.move(w); return true; }
      if (phase === 'done') return false;
      const near = tips().map((t, i) => phase === 'loop' && loops[i] === 1 ? Infinity : dist(t, p));
      grabbed = near[0] < near[1] ? 0 : 1;
      if (near[grabbed] > 75) { grabbed = -1; setMsg('반짝이는 곳을 잡아 주세요'); return false; }
      return true;
    },
    move(w) {
      const p = toLocal(w, view());
      if (phase === 'twist') {
        twist.move(p, 0, JOIN.y);
        if (twist.t === 1) { phase = 'loop'; mark('good'); setMsg('반짝이는 곳을 둥글게 내려요'); }
        return;
      }
      if (grabbed < 0) return;
      const side = grabbed ? 1 : -1;
      if (phase === 'fold') {
        const x = side * p.x, y = MID.y - p.y;
        if (Math.hypot(x, y) < 25) return;
        foldTo = y < 0 && x < 0 ? foldTo : clamp(Math.atan2(y, x), 0, UP);
        if (foldTo > 1.32) {
          foldTo = UP; grabbed = -1; phase = 'twist'; mark('good');
          setMsg('점선을 따라 빙글빙글 돌려 꼬아요');
        }
      } else if (phase === 'loop') {
        // 손가락에 가장 가까운 만큼 구부림. 갑자기 건너뛰지 않게 근처만 찾음
        const i = grabbed, now = loops[i]; let best = now, min = Infinity;
        for (let t = Math.max(0, now - 0.2); t <= Math.min(1, now + 0.2); t += 0.01) {
          const d = dist(tipOf(loopPts(side, t, size[i])), p);
          if (d < min) { min = d; best = t; }
        }
        loops[i] = best;
        if (best < 0.7) {     // 크게 돌리면 귀도 조금 커짐
          const want = clamp(1 + (dist(p, JOIN) - dist(tipOf(loopPts(side, best)), JOIN)) / 160, 0.9, 1.1);
          size[i] = lerp(size[i], want, 0.15);
        }
        if (best > 0.88) {
          loops[i] = 1; grabbed = -1; doll.earSize[i] = size[i];
          mark(Math.abs(size[i] - 1) < 0.05 ? 'perfect' : 'good');
          if (loops[0] === 1 && loops[1] === 1) {
            phase = 'done'; setMsg('귀 두 개 완성!'); chime([784, 988, 1175]); later(1.2, nextStage);
          } else setMsg('반대쪽 귀도 만들어요');
        }
      }
    },
    up() {
      grabbed = -1;
    },
    step(dt) { fold += (foldTo - fold) * Math.min(1, dt * 24); },
    draw() {
      const v = view();
      inView(v, () => {
        if (phase === 'twist') drawTurnGuide(0, JOIN.y, 95, twist.t);
        if (phase === 'loop' && grabbed >= 0) {
          const side = grabbed ? 1 : -1, path = [];
          for (let t = loops[grabbed]; t <= 1; t += 0.04) path.push(tipOf(loopPts(side, t)));
          ctx.setLineDash([3, 13]); strokePath(path, 5, '#fff'); ctx.setLineDash([]);
        }
        for (const i of [0, 1]) {
          const side = i ? 1 : -1;
          let pts;
          if (phase === 'fold') pts = foldPts(side, fold);
          else if (phase === 'twist') pts = twist.t ? twistPts(side, twist.t) : foldPts(side, fold);
          else {
            const loop = loopPts(side, loops[i], size[i]);
            pts = [...stemPts(side), ...loop, ...restPts(side, loops[i], tipOf(loop))];
          }
          drawFurPath(pts, { start: false, end: true, wire: true });
        }
        if (grabbed < 0 && (phase === 'fold' || phase === 'loop'))
          tips().forEach((t, i) => { if (loops[i] < 1) drawGrab(t.x, t.y); });
      });
    }
  };
})();

/* ===== 3·4. 팔과 다리: 남은 두 가닥을 접기 ===== */
// 머리 아래로 이어서 만드는 동안의 자리와 크기
const boneView = () => { const s = Math.min(0.82, area.h / 530); return { y: area.cy - 50 * s, s }; };
function drawHeadOnTop() { ctx.save(); ctx.translate(HEAD.x, HEAD.y); drawHead(); ctx.restore(); }

// pair: 접을 LIMBS 번호 두 개, spine: 접기 전에 등뼈부터 꼴지
function createFold({ title, pair, spine, foldText, doneText }) {
  const TWIST_AT = { x: 0, y: 90 };
  let phase, twist, tip, want, done, grabbed, results;
  const total = spine ? 3 : 2;
  const spot = i => ({ x: LIMBS[i].x + LIMBS[i].dx * tip[i], y: LIMBS[i].y + LIMBS[i].dy * tip[i] });
  function mark(result, p) {
    const v = boneView(); results.push(result); setDots(results, total);
    praise(result, results.length - 1, p.x * v.s, v.y + p.y * v.s, 20);
  }
  function finish(i) {
    const result = Math.abs(want[i]) < 8 ? 'perfect' : 'good';
    done[i] = true; grabbed = -1;
    doll.limbs[i] = clamp(1 + want[i] / LIMBS[i].wire, 0.9, 1.1);
    mark(result, spot(i));
    if (results.length === total) { phase = 'done'; setMsg(doneText); chime([784, 988, 1175]); later(1.4, nextStage); }
    else setMsg('반대쪽도 똑같이 접어요');
  }
  return {
    title,
    enter() {
      phase = spine ? 'twist' : 'fold'; twist = createTwist(); grabbed = -1; results = [];
      tip = LIMBS.map(l => l.wire); want = [...tip]; done = LIMBS.map(() => false);
      setDots(results, total); setMsg(spine ? '두 가닥을 빙글빙글 돌려 꼬아요' : foldText);
    },
    down(w) {
      if (phase === 'done') return false;
      if (phase === 'twist') { twist.down(); this.move(w); return true; }
      const p = toLocal(w, boneView()); let min = 85;
      grabbed = -1;
      for (const i of pair) { const d = dist(spot(i), p); if (!done[i] && d < min) { min = d; grabbed = i; } }
      if (grabbed < 0) { setMsg('반짝이는 곳을 잡아 주세요'); return false; }
      return true;
    },
    move(w) {
      const p = toLocal(w, boneView());
      if (phase === 'twist') {
        twist.move(p, TWIST_AT.x, TWIST_AT.y);
        if (twist.t === 1) { phase = 'fold'; mark('good', TWIST_AT); setMsg(foldText); }
        return;
      }
      if (grabbed < 0) return;
      const l = LIMBS[grabbed];
      want[grabbed] = clamp((p.x - l.x) * l.dx + (p.y - l.y) * l.dy, -12, l.wire);
      if (want[grabbed] <= -12) finish(grabbed);
    },
    up() {                    // 등뼈 가까이에서 손을 떼면 완성, 아니면 그대로 멈춤
      if (grabbed >= 0 && want[grabbed] < 26) finish(grabbed);
      grabbed = -1;
    },
    step(dt) { tip = tip.map((t, i) => t + (want[i] - t) * Math.min(1, dt * 26)); },
    draw() {
      inView(boneView(), () => {
        if (phase === 'twist') drawTurnGuide(TWIST_AT.x, TWIST_AT.y, 105, twist.t);
        drawSkeleton({ arms: spine, spine: spine && phase !== 'twist' ? 1 : 0, rest() {
          if (phase === 'twist') {
            for (const side of [-1, 1]) drawFurPath(spinePoints(side, twist.t, 280), { start: false, end: true, wire: true });
            return;
          }
          for (const i of pair) {   // 팔은 두 가닥 다, 다리는 오른쪽 가닥만 길게 남음
            const k = 1 - clamp(tip[i] / LIMBS[i].wire, 0, 1);
            const tail = !spine ? lerp(70, 245, k) : i === 3 ? lerp(20, 120, k) : 0;
            drawLimb(i, tip[i], tail, tail > 0 || !done[i]);
          }
        } });
        drawHeadOnTop();
        if (phase !== 'fold') return;
        for (const i of pair) {
          if (done[i]) continue;
          const s = spot(i);
          if (i === grabbed) {  // 여기까지 접으라는 표시
            ctx.beginPath(); ctx.arc(LIMBS[i].x, LIMBS[i].y, 24, 0, TAU);
            ctx.setLineDash([3, 10]); ctx.lineWidth = 5; ctx.strokeStyle = want[i] < 8 ? '#ffe27a' : '#fff'; ctx.stroke(); ctx.setLineDash([]);
          } else if (grabbed < 0) drawGrab(s.x, s.y);
        }
      });
    }
  };
}
const armStage = createFold({
  title: '팔 접기', pair: [0, 1], spine: false, foldText: '반짝이는 곳을 목까지 접어요', doneText: '팔 완성! 아직 모루가 남았어요'
});
const legStage = createFold({
  title: '다리 접기', pair: [2, 3], spine: true, foldText: '반짝이는 곳을 골반까지 접어요', doneText: '다리 완성! 한 가닥이 남았어요'
});

/* ===== 5. 몸통: 남은 한 가닥을 등뼈 둘레에 감기 ===== */
const wrapStage = (() => {
  const RX = 138, RY = 64;
  let playing, held, pointer, laps, A, tip, pop, popV, shape;
  const turns = () => Math.abs(A) / TAU;
  const centerY = p => lerp(rowY(0), rowY(FEEL.bodyLaps - 1), clamp(p / FEEL.bodyLaps, 0, 1));
  const guide = a => ({ x: Math.cos(a) * RX, y: centerY(turns()) + Math.sin(a) * RY });
  return {
    title: '몸통 감기',
    enter() {
      laps = createLaps(FEEL.bodyLaps); playing = true; held = false; A = 0; pop = popV = shape = 0;
      doll.bodyShape = 0; tip = guide(0); pointer = tip;
      setMsg('남은 끝을 잡고 몸에 둘러 감아요');
    },
    down(w) {
      const p = toLocal(w, boneView());
      if (!playing) return false;
      if (dist(p, tip) > 85) { setMsg('반짝이는 모루 끝을 잡아 주세요'); return false; }
      held = true; this.move(w); setMsg('몸 앞뒤로 빙글빙글 돌려요');
      return true;
    },
    move(w) {
      pointer = toLocal(w, boneView());
      if (!playing) return;
      const x = pointer.x / RX, y = (pointer.y - centerY(turns())) / RY, r = Math.hypot(x, y);
      if (r < 0.25) return;
      laps.track(Math.atan2(y, x) + START, () => Math.abs(r - 1));
    },
    up() { held = false; laps.near = 0; if (playing) setMsg('모루 끝을 잡고 이어서 감아요'); },
    step(dt) {
      A += (laps.angle - START - A) * Math.min(1, dt * FEEL.followSpeed);
      const to = held ? pointer : playing ? guide(A) : rowSpot(FEEL.bodyLaps - 1, A), k = Math.min(1, dt * 26);
      tip = { x: lerp(tip.x, to.x, k), y: lerp(tip.y, to.y, k) };
      popV += (-pop * 900 - popV * 17) * dt; pop += popV * dt;
      doll.bodyShape += (shape - doll.bodyShape) * Math.min(1, dt * 8);
      if (!playing) return;
      const result = laps.settle(Math.abs(A));
      if (result) {
        const v = boneView(); popV -= 2.4;
        praise(result, laps.judged.length - 1, 0, v.y + centerY(turns()) * v.s, 55);
      }
      if (laps.finished) {
        playing = held = false; laps.near = 0; laps.angle = A + START; shape = laps.squash;
        setMsg('모루 하나로 몸까지 완성!'); chime([784, 988, 1175, 1568]);
        later(1.7, () => { doll.bodyShape = shape; nextStage(); });
      }
    },
    draw() {
      const p = turns(), behind = Math.sin(A) < 0;
      const ring = (from, to) => {
        if (!playing) return;
        ctx.beginPath(); ctx.ellipse(0, centerY(p), RX, RY, 0, from, to);
        ctx.setLineDash([3, 13]); ctx.lineWidth = laps.near ? 6 : 5; ctx.strokeStyle = laps.near === 2 ? '#ffe27a' : '#fff';
        ctx.stroke(); ctx.setLineDash([]);
      };
      const strand = () => {
        const c = rowSpot(Math.floor(p), A), k = clamp(p * 8, 0, 1), pts = [];
        const from = { x: lerp(HIP.x, c.x, k), y: lerp(HIP.y, c.y, k) };
        for (let i = 0; i <= 12; i++) {
          const u = i / 12;
          pts.push({ x: lerp(tip.x, from.x, u), y: lerp(tip.y, from.y, u) + Math.sin(u * Math.PI) * 9 });
        }
        drawFurPath(pts, { wire: playing });
      };
      inView(boneView(), () => {
        ring(Math.PI, TAU);
        if (behind) strand();
        ctx.save(); ctx.translate(0, 92); ctx.scale(1 - pop, 1 + pop); ctx.translate(0, -92);
        drawSkeleton({ rest() { drawLimb(2, foldedTip(2)); drawLimb(3, foldedTip(3)); } });
        drawBodyRows(p, A < 0 ? -1 : 1);
        ctx.restore();
        if (!behind && playing) strand();
        drawHeadOnTop();
        ring(0, Math.PI);
        if (playing && !held) drawGrab(tip.x, tip.y);
      });
    }
  };
})();

/* ===== 6. 얼굴 ===== */
const faceStage = (() => {
  const LIFT = 42;            // 손가락에 가리지 않게 위로 띄우는 높이
  const REACH = { muzzle: 62, eyeL: 88, eyeR: 88, nose: 84 };
  const NAMES = { muzzle: '주둥이', eyeL: '눈', eyeR: '눈', nose: '코' };
  let parts, grabbed, lift;
  const view = () => { const s = Math.min(1.1, (area.h - 90) / 262); return { y: area.bottom - 90 - (area.h - 90) / 2 + 14 * s, s }; };
  const tray = i => toLocal({ x: [-105, -30, 25, 95][i], y: area.bottom - 40 }, view());
  const missing = () => FACE_PARTS.filter(n => !parts[n].on);
  function refresh() {
    const left = missing();
    setDots(FACE_PARTS.map(n => parts[n].on ? 'good' : ''), 4);
    setGo(left.length ? '알아서 붙이기' : '다음');
    setMsg(left.length ? `${NAMES[left[0]]}${left[0] === 'nose' || left[0] === 'muzzle' ? '를' : '을'} 끌어 붙여요` : '마음에 들 때까지 옮겨 보세요');
  }
  return {
    title: '얼굴 붙이기',
    enter() {
      grabbed = null; lift = 0; parts = {};
      setGo('알아서 붙이기'); setMsg('주둥이를 끌어 붙여요'); setDots([], 4);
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
        const d = dist(p, parts[n]) - (n === 'muzzle' ? 12 : 0);
        if (d < min - 6) { min = d; grabbed = n; }
      }
      if (!grabbed) return false;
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

/* ===== 7. 꾸미기 ===== */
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
  draw() { inView(bearView(), () => { drawShadow(); drawBear({ accessory: doll.accessory, keyring: doll.keyring }); }); }
};

/* ===== 8. 완성 ===== */
const doneStage = (() => {
  let tilt, tiltV, squash, squashV, saving;
  const bear = () => { drawShadow(); drawBear({ accessory: doll.accessory, keyring: doll.keyring }); };
  function picture() {
    const c = document.createElement('canvas'), keep = ctx;
    c.width = 1080; c.height = 1350;
    ctx = c.getContext('2d');
    ctx.fillStyle = '#a9cfc4'; ctx.fillRect(0, 0, 1080, 1350);
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.translate(540, 680); ctx.scale(2.4, 2.4);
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
      const file = new File([blob], 'moru-bear.png', { type: 'image/png' });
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
    title: '모루 곰 완성!',
    enter() {
      tilt = squash = tiltV = 0; squashV = -3; saving = false;
      setMsg('곰을 톡톡 건드려 보세요'); setGo('이미지 저장');
      $('alt').textContent = '다시 만들기'; $('alt').hidden = false;
      chime([784, 988, 1175, 1568]); burst(0, area.cy, 120, 50);
    },
    go: saveImage,
    alt: () => goStage(0),
    down(w) {
      const p = toLocal(w, bearView());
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
      inView(bearView(), () => {
        ctx.translate(0, 225); ctx.rotate(clamp(tilt, -0.35, 0.35));
        const q = clamp(squash, -0.2, 0.2); ctx.scale(1 - q, 1 + q); ctx.translate(0, -225);
        bear();
      });
    }
  };
})();
