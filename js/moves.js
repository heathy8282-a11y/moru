'use strict';

/* ===== 손동작 부품: 돌리기, 늘어진 모루, 길 따라 두르기 ===== */

// 빙글빙글 돌린 양을 잼. rightOnly면 오른쪽(시계 방향)만 쳐 줌
function createTwist(rightOnly) {
  const goal = FEEL.twistTurns * TAU;
  let last = null, sum = 0, wrong = 0, ticks = 0;
  return {
    down() { last = null; },
    move(p, c) {
      const x = p.x - c.x, y = p.y - c.y;
      if (Math.hypot(x, y) < 18) return;
      const a = Math.atan2(y, x), d = last === null ? 0 : wrap(a - last);
      last = a;
      sum += d;
      if (rightOnly && sum < 0) { wrong -= sum; sum = 0; }
      if (d > 0) wrong = 0;
      const turn = Math.floor(Math.abs(sum) / TAU);
      if (turn > ticks && turn < FEEL.twistTurns) { lapSound(turn - 1); buzz(FEEL.vibrate); }
      ticks = Math.max(ticks, turn);
    },
    get wrongWay() { return wrong > 0.8; },
    get angle() { return clamp(sum, -goal, goal); },
    get t() { return clamp(Math.abs(sum) / goal, 0, 1); }
  };
}

// 손에 들린 모루. 첫 마디는 고정된 자리, 셋째 마디는 손가락을 따라가고 나머지는 출렁이며 늘어짐
function createRope(at, count = 11) {
  const LINK = 11, HOLD = 2;
  const nodes = Array.from({ length: count }, (_, i) => ({ x: at.x, y: at.y + i * LINK, px: at.x, py: at.y + i * LINK, sx: 0, sy: 0 }));
  const hand = { x: nodes[HOLD].x, y: nodes[HOLD].y, vx: 0, vy: 0 };
  return {
    nodes,
    get grip() { return nodes[HOLD]; },
    step(dt, pin, hold) {
      if (hold) {
        const k = FEEL.followSpeed * 1.6, z = FEEL.followDamping;
        hand.vx += ((hold.x - hand.x) * k * k - 2 * z * k * hand.vx) * dt;
        hand.vy += ((hold.y - hand.y) * k * k - 2 * z * k * hand.vy) * dt;
        hand.x += hand.vx * dt; hand.y += hand.vy * dt;
      } else Object.assign(hand, { x: nodes[HOLD].x, y: nodes[HOLD].y, vx: 0, vy: 0 });
      for (const n of nodes) {
        const vx = (n.x - n.px) * 0.988, vy = (n.y - n.py) * 0.988;
        n.px = n.x; n.py = n.y;
        n.x += vx; n.y += vy + 1500 * dt * dt;
        const gx = clamp(-vx / dt * FEEL.furSway, -10, 10), gy = clamp(-vy / dt * FEEL.furSway, -10, 10);
        n.sx += (gx - n.sx) * Math.min(1, dt * 14); n.sy += (gy - n.sy) * Math.min(1, dt * 14);
      }
      for (let r = 0; r < 8; r++) {
        for (let i = 1; i < count; i++) {
          const a = nodes[i - 1], b = nodes[i], d = dist(a, b) || 1, f = (d - LINK) / d / 2;
          const x = (b.x - a.x) * f, y = (b.y - a.y) * f;
          a.x += x; a.y += y; b.x -= x; b.y -= y;
        }
        nodes[0].x = pin.x; nodes[0].y = pin.y;
        if (hold) { nodes[HOLD].x = hand.x; nodes[HOLD].y = hand.y; }
      }
    }
  };
}

// 점 몇 개를 지나는 부드러운 길을 4 간격으로 나눔. knots: [x, y, 여기부터 뒤쪽인지]
const PATH_GAP = 4;
function smoothPath(knots, side = 1) {
  const raw = [], K = i => knots[clamp(i, 0, knots.length - 1)];
  for (let i = 0; i < knots.length - 1; i++) {
    const [a, b, c, d] = [K(i - 1), K(i), K(i + 1), K(i + 2)];
    for (let j = 0; j < 20; j++) {
      const t = j / 20, f = n => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t ** 3);
      raw.push({ x: f(0) * side, y: f(1), back: !!b[2] });
    }
  }
  const end = K(knots.length - 1), out = [raw[0]]; let walked = 0;
  raw.push({ x: end[0] * side, y: end[1], back: !!end[2] });
  for (let i = 1; i < raw.length; i++) {
    walked += dist(raw[i], raw[i - 1]);
    if (walked >= PATH_GAP) { out.push(raw[i]); walked = 0; }
  }
  return out;
}
// 길의 처음부터 count개까지를 앞쪽·뒤쪽 토막으로 나눔
function pathRuns(path, count) {
  const runs = [];
  for (let i = 0; i < Math.min(count, path.length); i++) {
    const run = runs[runs.length - 1];
    if (run && run.back === path[i].back) run.pts.push(path[i]);
    else runs.push({ back: path[i].back, pts: i ? [path[i - 1], path[i]] : [path[i]] });
  }
  return runs;
}

// 손가락이 길을 따라간 만큼 모루를 두름
function createFollow(path) {
  let at = 0, moved = 0, off = 0;
  return {
    path,
    get count() { return at + 1; },
    get here() { return path[at]; },
    get done() { return at >= path.length - 5; },
    get result() {
      const e = moved ? off / moved : 99;
      return e < FEEL.pathPerfect ? 'perfect' : e < FEEL.pathGood ? 'good' : 'done';
    },
    move(p) {
      for (let again = 0; again < 8; again++) {   // 근처만 찾아서 겹치는 길로 건너뛰지 않음
        let best = at, min = dist(path[at], p);
        for (let i = Math.max(0, at - 8); i <= Math.min(path.length - 1, at + 12); i++) {
          const d = dist(path[i], p);
          if (d < min) { min = d; best = i; }
        }
        if (best > at) { moved += best - at; off += min * (best - at); }
        if (best === at) break;
        at = best;
      }
    },
    drawGuide() {
      for (const back of [true, false]) {
        ctx.beginPath();
        for (let i = at + 1; i < path.length; i++) if (path[i].back === back) {
          if (i > at + 1 && path[i - 1].back === back) ctx.lineTo(path[i].x, path[i].y); else ctx.moveTo(path[i].x, path[i].y);
        }
        ctx.setLineDash([3, 13]); ctx.lineDashOffset = -time * 20; ctx.lineWidth = 5.5;
        ctx.strokeStyle = back ? 'rgba(255,255,255,.5)' : '#fff'; ctx.stroke(); ctx.setLineDash([]);
      }
      // 갈 방향을 알려 주는 화살표
      const i = Math.min(path.length - 2, at + 6 + Math.floor(time * 22 % 22)), a = path[i], b = path[i + 1];
      drawArrow(a.x, a.y, Math.atan2(b.y - a.y, b.x - a.x));
    }
  };
}

function drawArrow(x, y, angle) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(-8, -11); ctx.lineTo(-3, 0); ctx.lineTo(-8, 11); ctx.closePath();
  ctx.lineWidth = 5; ctx.strokeStyle = '#3d2415'; ctx.stroke(); ctx.fillStyle = '#ffd84d'; ctx.fill();
  ctx.restore();
}
// 돌리라는 표시. t는 0~1 진행, angle은 지금까지 돌린 각도
function drawTurnGuide(c, r, t, angle = 0) {
  ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, TAU);
  ctx.setLineDash([3, 13]); ctx.lineDashOffset = -time * 20;
  ctx.lineWidth = 5; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.setLineDash([]);
  ctx.beginPath(); ctx.arc(c.x, c.y, r, -TAU / 4, -TAU / 4 + TAU * t * Math.sign(angle || 1), angle < 0);
  ctx.lineWidth = 8; ctx.strokeStyle = '#ffd84d'; ctx.stroke();
  const a = time * 1.6;
  drawArrow(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r, a + TAU / 4);
}
