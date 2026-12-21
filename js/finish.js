'use strict';
/* ===== 완성: 돌려 보기, 마지막 수정, 이름 붙이기, 이 인형 그대로 받아 보기 ===== */

let sessionId = null;          // 이번에 만든 인형의 보관함 id (완성 후 고치면 같은 칸을 바꿈)

// 주문서: 손동작으로 정한 모양 값만. 점수(play)는 참고용
function buildOrder(d) {
  const r2 = v => Math.round(v * 100) / 100;
  return {
    version: 1, createdAt: new Date().toISOString(), name: d.name || '',
    color: d.color, colorName: COLORS[d.color].name, kind: dollKind(d),
    ears: { type: dollKind(d), shape: d.earType, length: Math.round(d.earLength) },
    head: { wraps: d.head.wraps },
    limbs: { arms: d.limbs.slice(0, 2).map(r2), legs: d.limbs.slice(2).map(r2) },
    fur: { fluff: d.fur.fluff, fluffName: FUR_NAMES[d.fur.fluff], trim: r2(d.fur.trim ?? 1) },
    pose: { ears: d.pose.ears.map(r2), limbs: d.pose.limbs.map(r2) },
    face: {
      eyeL: d.look.eyeL, eyeR: d.look.eyeR, nose: d.look.nose,
      positions: Object.fromEntries(FACE_PARTS.map(n => [n, { x: Math.round(d.face[n].x), y: Math.round(d.face[n].y) }]))
    },
    deco: { accessory: d.accessory, keyring: d.keyring },
    play: { ...(d.play || {}), note: '참고용 점수, 실물 모양과 상관없음' }
  };
}

const doneStage = (() => {
  let tilt, tiltV, squash, squashV, turn, turnV, held, moved, lastX, downAt, mode, part, facePart = 'eyeL';
  const kindName = () => KIND_NAMES[dollKind()];
  const stars = n => '★'.repeat(n) + '☆'.repeat(3 - n);
  function save() {
    if (sessionId) doll.id = sessionId;
    const id = shelf.keep(doll);
    if (id) { doll.id = sessionId = id; }
    return !!id;
  }
  function showTitle() {
    $('title').textContent = doll.name ? `${doll.name} 완성!` : `모루 ${kindName()} 완성!`;
    $('count').textContent = stars(doll.play.stars);
    $('count').setAttribute('aria-label', `별 ${doll.play.stars}개 (재미로 매긴 점수)`);
  }
  /* --- 아래 버튼들: main(처음), name(이름), edit(마지막 수정) --- */
  function show(m) {
    mode = m; $('name').hidden = m !== 'name'; $('order').hidden = m !== 'main';
    if (m === 'main') {
      setOptions([
        { label: '이름 붙이기', on: () => false, pick: () => show('name') },
        { label: '마지막 수정', on: () => false, pick: () => { part = 'face'; show('edit'); } },
        ...(CAN_SAVE_IMAGE ? [{ label: '이미지 저장', on: () => false, pick: () => saveImage(doll, text => { if (stage === doneStage) setMsg(text); }) }] : []),
        { label: '하나 더 만들기', on: () => false, pick: () => goStage(0) }
      ]);
    } else if (m === 'name') {
      setOptions([{ label: '이름 정하기', on: () => true, pick: () => { save(); showTitle(); show('main'); setMsg('이름을 붙였어요!'); } }]);
      $('name').value = doll.name || ''; $('name').focus();
      setMsg('이름을 지어 주세요');
    } else {
      const tabs = [['face', '눈·코'], ['deco', '소품'], ['shape', '모양']].map(([k, label]) => ({ label, on: () => part === k, pick: () => { part = k; show('edit'); } }));
      let list = [];
      if (part === 'face') {
        const n = facePart, PARTS = { eyeL: '왼쪽 눈', eyeR: '오른쪽 눈', nose: '코' };
        list = [
          ...FACE_PARTS.map(k => ({ label: PARTS[k], on: () => facePart === k, pick: () => { facePart = k; show('edit'); } })), 'br',
          ...Object.entries(n === 'nose' ? NOSES : EYES).map(([key, o]) => ({
            label: o.name, color: n === 'nose' ? o.base : eyeSwatch(o), on: () => doll.look[n] === key, pick: () => { doll.look[n] = key; }
          }))
        ];
        setMsg(`${PARTS[n]} 색을 골라요`);
      } else if (part === 'deco') {
        list = [...Object.entries(ACCESSORIES).map(([key, label]) => ({ label, on: () => doll.accessory === key, pick: () => { doll.accessory = key; } })),
          { label: '키링 고리', on: () => doll.keyring, pick: () => { doll.keyring = !doll.keyring; } }];
        setMsg('소품과 키링을 바꿔요');
      } else {
        list = [2, 3, 4, 5, 6, 7].map(ch => ({ label: CHAPTERS[ch - 1], on: () => false, pick: () => redoChapter(ch) }));
        setMsg('모양은 손으로 정해요. 다시 할 단계를 고르면 그 단계부터 다시 만들어요');
      }
      setOptions([...tabs, { label: '완료', on: () => false, pick: () => { save(); show('main'); setMsg('고친 모습으로 보관함에 넣었어요'); } }, 'br', ...list]);
    }
  }
  return {
    get title() { return `모루 ${kindName()} 완성!`; },
    enter() {
      tilt = squash = tiltV = turn = turnV = 0; squashV = -3; held = false;
      doll.play = { stars: starCount(), perfect: stats.perfect, total: stats.total };
      const ok = save();
      showTitle(); show('main');
      setMsg(ok ? '보관함에 쏙! 좌우로 끌면 빙글 돌아가요' : '좌우로 끌면 빙글 돌아가요');
      chime([784, 988, 1175, 1568]); burst(0, area.cy, 120, 50);
    },
    down(w) {
      const p = toLocal(w, dollView());
      if (Math.abs(p.x) > 200 || Math.abs(p.y) > 260) return false;
      held = true; moved = 0; lastX = w.x; downAt = p;
      return true;
    },
    move(w) {
      if (!held) return;
      const dx = w.x - lastX; lastX = w.x; moved += Math.abs(dx);
      const was = Math.cos(turn) < 0;
      turn += dx * 0.018; turnV = dx * 0.018 * 60;
      if (was !== Math.cos(turn) < 0) { tone(640, 820, 0.05, 0.15); buzz(8); }
    },
    up() {
      if (held && moved < 6) {           // 톡 건드리면 흔들림
        tiltV += (downAt.x < 0 ? 1 : -1) * 2.2; squashV -= 1.6;
        tone(700, 900, 0.08, 0.25); buzz(FEEL.vibrate);
      }
      held = false;
    },
    step(dt) {
      tiltV += (-tilt * 190 - tiltV * 4) * dt; tilt += tiltV * dt;
      squashV += (-squash * 500 - squashV * 10) * dt; squash += squashV * dt;
      if (!held) {                       // 손을 떼면 스프링처럼 앞모습으로 돌아옴
        const target = Math.round(turn / TAU) * TAU;
        turnV += ((target - turn) * 26 - turnV * 6) * dt; turn += turnV * dt;
      }
    },
    draw() {
      inView(dollView(), () => {
        const c = Math.cos(turn);
        drawShadow();
        ctx.translate(0, 225); ctx.rotate(clamp(tilt, -0.35, 0.35));
        const q = clamp(squash, -0.2, 0.2); ctx.scale((1 - q) * Math.max(0.06, Math.abs(c)), 1 + q); ctx.translate(0, -225);
        drawBear({ accessory: doll.accessory, keyring: doll.keyring, back: c < 0 });
      });
    }
  };
})();

// 이름 입력, 주문서 만들기 버튼
$('name').addEventListener('input', () => { doll.name = $('name').value.trim().slice(0, 12); });
$('name').addEventListener('keydown', e => {      // 엔터를 누르면 '이름 정하기'
  if (e.key !== 'Enter') return;
  e.preventDefault(); $('name').blur();
  const b = $('opts').querySelector('button'); if (b) b.click();
});
$('order').addEventListener('click', e => {
  try { localStorage.setItem('moru-order', JSON.stringify(buildOrder(doll))); }
  catch (err) { e.preventDefault(); setMsg('주문서를 만들지 못했어요. 브라우저 저장이 막혀 있어요'); }
});
