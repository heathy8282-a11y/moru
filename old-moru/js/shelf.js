'use strict';

/* ===== 인형 그림: 화면에 보이는 인형과 상관없이 d를 그림 ===== */
function dollPicture(d, width) {
  const c = document.createElement('canvas'), keep = [ctx, doll, pal], k = width / 432;
  c.width = width; c.height = Math.round(width * 1.25);
  ctx = c.getContext('2d'); doll = d; pal = COLORS[d.color];
  try {
    ctx.fillStyle = '#a9cfc4'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.lineCap = ctx.lineJoin = 'round';
    const v = fitDoll(480); ctx.translate(c.width / 2, c.height / 2); ctx.scale(k, k);
    ctx.translate(0, v.y); ctx.scale(v.s, v.s);
    drawShadow(); drawBear({ accessory: d.accessory, keyring: d.keyring });   // d가 인형이 되어 있음
  } finally { [ctx, doll, pal] = keep; }
  return c;
}
let savingImage = false;
// say: 결과를 알려 줄 함수
async function saveImage(d, say) {
  if (savingImage) return;
  savingImage = true;
  try {
    const blob = await new Promise(done => dollPicture(d, 1080).toBlob(done, 'image/png'));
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
    say('이미지를 저장했어요');
  } catch (e) {
    say('저장하지 못했어요. 다시 눌러 주세요');
  } finally { savingImage = false; }
}

/* ===== 보관함: 인형의 색과 모양만 이 휴대폰의 브라우저에 저장함 ===== */
const shelf = (() => {
  const KEY = 'moru-dolls';
  let dolls = [], stored = true;      // stored가 false면 화면을 닫을 때 사라짐
  const pictures = new Map();

  // 저장된 값이 이상하면 기본값으로 바꿔서 그림이 깨지지 않게 함
  function clean(d) {
    if (!d || typeof d !== 'object' || typeof d.id !== 'string') return null;
    const pick = (table, key, other) => typeof key === 'string' && Object.hasOwn(table, key) ? key : other;
    const num = (v, a, b, other) => Number.isFinite(v) ? clamp(v, a, b) : other;
    const base = newDoll(pick(COLORS, d.color, 'brown')), look = d.look || {}, face = d.face || {}, limbs = d.limbs || [];
    for (const n of FACE_PARTS) {
      base.look[n] = pick(n === 'nose' ? NOSES : EYES, look[n], base.look[n]);
      const p = face[n] || {};
      base.face[n] = { x: num(p.x, -90, 90, base.face[n].x), y: num(p.y, -90, 90, base.face[n].y) };
    }
    // 예전에 저장한 인형에는 없는 값: 예전 모습 그대로(머리 1바퀴, 털 보통, 다듬기 끝, 자세 0)
    const fur = d.fur || {}, pose = d.pose || {}, head = d.head || {}, play = d.play || {};
    const list = (v, n, f) => Array.from({ length: n }, (_, i) => f(Array.isArray(v) ? v[i] : undefined));
    return { ...base, id: d.id, earLength: num(d.earLength, EAR.min, EAR.max, EAR.bear),
      earType: d.earType === 'pointed' ? 'pointed' : 'round',
      head: { wraps: Math.round(num(head.wraps, 1, 3, 1)) },
      limbs: base.limbs.map((v, i) => num(limbs[i], 0.8, 1.15, v)),
      fur: { fluff: Math.round(num(fur.fluff, 0, 3, 1)), strays: list(fur.strays, STRAY_COUNT, v => v === true), trim: num(fur.trim, 0, 1, 1) },
      pose: { ears: list(pose.ears, 2, v => num(v, -0.3, 0.3, 0)), limbs: list(pose.limbs, 4, v => num(v, -0.35, 0.35, 0)) },
      name: typeof d.name === 'string' ? d.name.slice(0, 12) : '',
      play: { stars: Math.round(num(play.stars, 0, 3, 0)), perfect: Math.round(num(play.perfect, 0, 99, 0)), total: Math.round(num(play.total, 0, 99, 0)) },
      accessory: pick(ACCESSORIES, d.accessory, 'none'), keyring: d.keyring === true };
  }
  function read() {                   // 다른 탭에서 바뀌었을 수 있어 쓸 때마다 다시 읽음
    if (!stored) return;
    try {
      const list = JSON.parse(localStorage.getItem(KEY) || '[]');
      dolls = Array.isArray(list) ? list.map(clean).filter(Boolean) : [];
    } catch (e) { if (!(e instanceof SyntaxError)) stored = false; }
  }
  function write() {
    if (stored) try { localStorage.setItem(KEY, JSON.stringify(dolls)); } catch (e) { stored = false; }
    badge();
    return stored;
  }
  function badge() { $('shelfCount').textContent = dolls.length || ''; $('shelf').setAttribute('aria-label', `보관함, 인형 ${dolls.length}개`); }
  // 같은 id가 있으면 바꾸고(완성 후 고친 경우), 없으면 새로 넣음. 저장된 id를 돌려줌, 저장이 안 되면 null
  function keep(d) {
    read();
    const copy = cloneDoll(d), at = dolls.findIndex(x => x.id === copy.id);
    if (at >= 0) { dolls[at] = copy; pictures.delete(copy.id); }
    else { copy.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 7); dolls.push(copy); }
    return write() ? copy.id : null;
  }

  /* --- 화면 --- */
  const box = $('box'), list = $('boxList'), one = $('boxOne');
  const name = d => d.name || `${COLORS[d.color].name} ${KIND_NAMES[dollKind(d)]}`;
  const note = text => { $('boxNote').textContent = text; };
  let queue = [], busy = false, seen = null, shown = null, sure = false;
  function paintNext() {              // 멈칫하지 않게 한 번에 하나씩 그림
    busy = box.open && queue.length > 0;
    if (!busy) { queue = []; return; }
    const card = queue.shift(), d = dolls.find(x => x.id === card.dataset.id);
    if (d && card.isConnected) {
      if (!pictures.has(d.id)) pictures.set(d.id, dollPicture(d, 320));
      card.firstChild.replaceChildren(pictures.get(d.id));
    }
    requestAnimationFrame(paintNext);
  }
  function showList() {
    shown = null; one.hidden = true; list.hidden = false;
    $('boxTitle').textContent = `보관함 ${dolls.length || ''}`.trim();
    note(!dolls.length ? '아직 만든 인형이 없어요. 인형을 완성하면 여기에 들어와요.'
      : stored ? '인형을 누르면 크게 볼 수 있어요. 인형은 이 휴대폰에만 보관돼요.'
        : '이 브라우저에서는 저장이 안 돼요. 화면을 닫으면 인형이 사라져요.');
    if (seen) seen.disconnect();
    seen = new IntersectionObserver(entries => {
      for (const e of entries) if (e.isIntersecting) { seen.unobserve(e.target); queue.push(e.target); }
      if (!busy && queue.length) { busy = true; requestAnimationFrame(paintNext); }
    }, { root: box, rootMargin: '200px' });
    list.replaceChildren(...[...dolls].reverse().map(d => {   // 새로 만든 인형부터
      const b = document.createElement('button'), pic = document.createElement('span'), label = document.createElement('span');
      b.className = 'card'; b.dataset.id = d.id; pic.className = 'pic'; label.textContent = name(d);
      b.append(pic, label);
      b.addEventListener('click', () => { tone(620, 480, 0.07, 0.2); showOne(d); });
      seen.observe(b);
      return b;
    }));
  }
  function showOne(d) {
    shown = d; sure = false; list.hidden = true; one.hidden = false; box.scrollTop = 0;
    $('boxTitle').textContent = name(d); note('');
    $('boxPic').replaceChildren(dollPicture(d, 720));
    $('boxSave').hidden = !CAN_SAVE_IMAGE; $('boxDelete').textContent = '지우기';
    $('boxBack').focus();
  }
  function open() { read(); badge(); showList(); box.showModal(); box.scrollTop = 0; }
  $('shelf').addEventListener('click', () => { wakeAudio(); if (goingTo === null) open(); });
  $('boxClose').addEventListener('click', () => box.close());
  $('boxBack').addEventListener('click', showList);
  $('boxSave').addEventListener('click', () => { const d = shown; saveImage(d, text => { if (shown === d) note(text); }); });
  $('boxDelete').addEventListener('click', () => {
    if (!sure) { sure = true; $('boxDelete').textContent = '정말 지울까요? 한 번 더 누르기'; return; }
    const id = shown.id;
    read(); dolls = dolls.filter(d => d.id !== id); pictures.delete(id); write(); showList();
  });
  box.addEventListener('close', () => { shown = null; if (seen) seen.disconnect(); $('boxPic').replaceChildren(); });
  read(); badge();
  return { keep, isOpen: () => box.open };
})();
