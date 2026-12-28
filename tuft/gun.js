'use strict';
/* ===== 터프팅 건 그림 (5단계에서 손가락 위에 보이는 건) =====
   drawGun(ctx, x, y, opts): (x, y) = 바늘 끝 = 실이 쏴지는 자리
   opts: { scale, time, firing(쏘는 중), yarn(실 색), faded(더 투명하게) }

   ▶ 내가 찍은 사진으로 바꾸기
     1. 배경을 지운 PNG를 images 폴더에 넣어요 (예: images/my-gun.png)
     2. 아래 GUN_PHOTO.src에 경로를 적어요
     3. tipX, tipY = 사진 속 바늘 끝 위치(사진 픽셀). 이 점이 쏘는 자리에 옴
     4. width = 화면에서 보일 사진 폭(px), angle = 돌리는 각도(라디안, 시계 방향 +)
     src가 비어 있으면 아래 코드로 그린 건을 써요 */
const GUN_PHOTO = { src: '', tipX: 0, tipY: 0, width: 120, angle: 0 };

const drawGun = (() => {
  // 옆모습 그대로: 건이 오른쪽에서 들어와 바늘이 왼쪽(살짝 아래)을 향함
  // → 몸통·손잡이는 쏘는 자리 오른쪽에 있어 손가락(아래)을 가리지 않음
  // 각도를 바꾸려면 TURN만 고치면 됨 (0 = 수평, -1.2 = 바늘이 아래로)
  const TURN = -0.2;
  let photo = null;
  if (GUN_PHOTO.src) { photo = new Image(); photo.src = GUN_PHOTO.src; }

  const BLUE = '#3fa9d6', BLUE_D = '#2a7fa8', BLUE_L = '#7cc8e8';

  function rod(c, x0, x1, y, r) {   // 은색 금속 막대
    const g = c.createLinearGradient(0, y - r, 0, y + r);
    g.addColorStop(0, '#f4f6f8'); g.addColorStop(0.5, '#a9b0b7'); g.addColorStop(1, '#6f767d');
    c.fillStyle = g; c.beginPath(); c.roundRect(x0, y - r, x1 - x0, r * 2, r); c.fill();
  }
  function gear(c, x, y, r, a) {     // 흰 톱니바퀴
    c.save(); c.translate(x, y); c.rotate(a);
    c.fillStyle = '#f7f7f2'; c.strokeStyle = '#b9bab3'; c.lineWidth = 0.8;
    c.beginPath();
    const n = 14;
    for (let i = 0; i < n * 2; i++) {
      const rr = i % 2 ? r : r + 1.8, t = i / (n * 2) * TAU;
      c.lineTo(Math.cos(t) * rr, Math.sin(t) * rr);
    }
    c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#d8d8d0'; c.beginPath(); c.arc(0, 0, r * 0.35, 0, TAU); c.fill();
    c.restore();
  }

  function drawBody(c, t, firing, yarn) {
    const stab = firing ? (Math.sin(t * 70) * 0.5 + 0.5) * 5 : 0;   // 바늘이 들어갔다 나옴

    // 1. 전선 (손잡이 아래로)
    c.strokeStyle = '#1d1d1f'; c.lineWidth = 4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(96, 54); c.bezierCurveTo(98, 72, 112, 80, 126, 82); c.stroke();
    c.fillStyle = '#2b2b2e'; c.beginPath(); c.roundRect(90, 50, 12, 9, 3); c.fill();

    // 8. 보조 손잡이 (앞쪽 아래 검은 원통)
    c.strokeStyle = '#9aa1a8'; c.lineWidth = 2.4; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(26, 6); c.lineTo(26, 20); c.lineTo(30, 23); c.stroke();
    c.save(); c.translate(28, 24); c.rotate(1.98);
    const hg = c.createLinearGradient(0, -4.5, 0, 4.5);
    hg.addColorStop(0, '#55565a'); hg.addColorStop(0.4, '#1f1f22'); hg.addColorStop(1, '#0e0e10');
    c.fillStyle = hg; c.beginPath(); c.roundRect(0, -4.5, 28, 9, 4.5); c.fill();
    c.restore();

    // 6. 앞으로 뻗은 은색 막대들
    rod(c, 18, 62, -7, 1.6);
    rod(c, 14, 62, -2.5, 2.2);
    rod(c, 18, 62, 3, 1.8);
    rod(c, 22, 62, 7.5, 1.4);
    // 막대 위 작은 스프링
    c.strokeStyle = '#c3c8cd'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(12, -10);
    for (let i = 1; i <= 8; i++) c.lineTo(12 + i * 1.3, i % 2 ? -14 : -10);
    c.stroke();
    // 앞쪽 금속 판
    c.fillStyle = '#b4bac0'; c.beginPath(); c.ellipse(18, 0, 2.6, 11, 0, 0, TAU); c.fill();
    c.fillStyle = '#e8ebee'; c.beginPath(); c.ellipse(17.4, -3, 1, 5, 0, 0, TAU); c.fill();

    // 7. 누름쇠 (ㄷ자 금속 발)
    c.strokeStyle = '#8e959c'; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(1, -5); c.lineTo(9, -5); c.lineTo(9, 5); c.lineTo(1, 5); c.stroke();
    c.beginPath(); c.moveTo(9, 0); c.lineTo(16, 0); c.stroke();
    // 바늘 (쏠 때 빠르게 들락날락)
    c.strokeStyle = '#d9dde1'; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(stab + 1, 0); c.lineTo(stab + 16, -1); c.stroke();
    c.fillStyle = '#5d646b'; c.beginPath(); c.arc(stab + 1, 0, 0.9, 0, TAU); c.fill();

    // 9. 실: 건 뒤쪽에서 막대를 따라 바늘 끝으로
    c.strokeStyle = yarn; c.lineWidth = 2;
    c.beginPath(); c.moveTo(124, -30); c.quadraticCurveTo(112, -22, 96, -16);
    c.lineTo(60, -12);
    c.quadraticCurveTo(30, -8, stab + 6, -1); c.lineTo(stab + 1.5, 0);
    c.stroke();

    // 2. 파란 몸통 + 권총 손잡이
    const bg = c.createLinearGradient(0, -14, 0, 56);
    bg.addColorStop(0, BLUE_L); bg.addColorStop(0.25, BLUE); bg.addColorStop(1, BLUE_D);
    c.fillStyle = bg; c.strokeStyle = BLUE_D; c.lineWidth = 1;
    c.beginPath();
    c.moveTo(56, -12); c.lineTo(98, -14); c.quadraticCurveTo(106, -14, 106, -6);
    c.lineTo(106, 18); c.lineTo(110, 48); c.quadraticCurveTo(111, 56, 103, 56);
    c.lineTo(91, 56); c.quadraticCurveTo(86, 56, 85, 50);
    c.lineTo(82, 26); c.quadraticCurveTo(80, 18, 70, 16);
    c.lineTo(60, 14); c.quadraticCurveTo(54, 13, 54, 6); c.lineTo(54, -8);
    c.quadraticCurveTo(54, -12, 56, -12);
    c.closePath(); c.fill(); c.stroke();
    // 윗면 반짝임
    c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 1.4;
    c.beginPath(); c.moveTo(60, -10); c.lineTo(96, -12); c.stroke();
    // 나사
    c.fillStyle = '#1f5f80';
    for (const [sx, sy] of [[60, -7], [60, 9], [100, -8], [102, 14], [104, 44], [92, 50]]) {
      c.beginPath(); c.arc(sx, sy, 1.1, 0, TAU); c.fill();
    }

    // 5. 가운데 흰 톱니바퀴 (쏠 때 돎)
    gear(c, 70, 2, 8.5, firing ? t * 14 : 0);

    // 4. 뒤쪽 위 회색 원통 모터
    const mg = c.createLinearGradient(0, -30, 0, -12);
    mg.addColorStop(0, '#e9eaec'); mg.addColorStop(0.45, '#b8bcc1'); mg.addColorStop(1, '#7b8087');
    c.fillStyle = mg; c.beginPath(); c.roundRect(78, -30, 26, 17, 3); c.fill();
    c.strokeStyle = 'rgba(80,85,92,.5)'; c.lineWidth = 0.8;
    for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(82 + i * 4.5, -29); c.lineTo(82 + i * 4.5, -14); c.stroke(); }
    c.fillStyle = '#8c9198'; c.beginPath(); c.ellipse(104, -21.5, 2.6, 8.5, 0, 0, TAU); c.fill();
    c.fillStyle = '#c9a34a'; c.beginPath(); c.arc(105, -21.5, 1.4, 0, TAU); c.fill();   // 모터 끝 구리 단자

    // 3. 검은 전원 스위치 + 방아쇠
    c.fillStyle = '#151517'; c.beginPath(); c.roundRect(94, 0, 6, 8, 1.2); c.fill();
    c.fillStyle = '#d23b2f'; c.fillRect(95.5, 1.5, 3, 1.6);
    c.fillStyle = '#18181a';
    c.beginPath(); c.moveTo(82, 24); c.quadraticCurveTo(74, 28, 77, 38);
    c.quadraticCurveTo(80, 34, 84, 33); c.closePath(); c.fill();
  }

  return function drawGun(c, x, y, o) {
    const t = o.time || 0, firing = !!o.firing;
    c.save();
    c.translate(x, y); c.scale(o.scale || 1, o.scale || 1);
    c.globalAlpha = o.faded ? 0.6 : 0.9;
    if (firing) {   // 쏠 때 살짝 떨림
      c.translate(Math.sin(t * 93) * 0.6, Math.cos(t * 77) * 0.6);
      c.rotate(Math.sin(t * 61) * 0.012);
    }
    if (photo && photo.complete && photo.naturalWidth) {
      const s = GUN_PHOTO.width / photo.naturalWidth;
      c.rotate(GUN_PHOTO.angle); c.scale(s, s);
      c.drawImage(photo, -GUN_PHOTO.tipX, -GUN_PHOTO.tipY);
    } else {
      c.rotate(TURN);
      drawBody(c, t, firing, o.yarn || '#e9e2d3');
    }
    c.restore();
  };
})();
