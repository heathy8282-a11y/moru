'use strict';
/* 이불속공방 동화책: 글과 그림은 모두 content.json에서 읽음 */
(() => {
  const $ = id => document.getElementById(id);
  const book = $('book'), viewport = $('viewport'), area = $('area'), floatBox = $('float');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const SIZE = { desk: { w: 840, h: 600 }, mobile: { w: 342, h: 560 } };
  const FLIP_MS = 750, STAGGER_MS = 90;   // 여러 장을 한 번에 넘길 때 한 장씩 사이를 둠

  let data, leaves = [], state = 0, max = 0, mode = '', swipe = null, quietUntil = 0;

  /* ===== 만들기 도우미 ===== */
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function img(src, alt, cls) {
    const i = el('img', cls); i.src = src; i.alt = alt || ''; i.decoding = 'async'; i.draggable = false;
    return i;
  }
  function ornament() {            // 양쪽 가로선 + 가운데 잎
    const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 120 14'); svg.setAttribute('class', 'orn'); svg.setAttribute('aria-hidden', 'true');
    for (const d of ['M4 7H48', 'M72 7H116']) {
      const p = document.createElementNS(ns, 'path');
      p.setAttribute('d', d); p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', '1');
      svg.appendChild(p);
    }
    const leaf = document.createElementNS(ns, 'path');
    leaf.setAttribute('d', 'M52 7C56 2 64 2 68 7C64 12 56 12 52 7Z'); leaf.setAttribute('fill', 'currentColor');
    svg.appendChild(leaf);
    return svg;
  }
  function heading(box, p) {
    if (p.kicker) box.appendChild(el('p', 'kicker', p.kicker));
    const lines = [].concat(p.title || []), h = el('h2', 'title');
    lines.forEach((t, i) => { if (i) h.appendChild(el('br')); h.appendChild(document.createTextNode(t)); });
    box.append(h, ornament());
  }
  // 휴대폰에서 쪽 위에 넣는 작은 삽화 (데스크톱의 왼쪽 그림)
  function smallArt(left) {
    if (!left || (left.type !== 'image' && left.type !== 'placeholder')) return null;
    const box = el('div', 'illus');
    box.appendChild(left.type === 'image' ? img(left.src, left.alt) : el('p', 'empty-note', left.text));
    return box;
  }

  /* ===== 쪽 만들기 ===== */
  function rightPage(p, left) {
    const pg = el('div', 'pg'), art = smallArt(left);
    if (art) pg.appendChild(art);
    if (p.type === 'prologue') {
      pg.classList.add('middle');
      heading(pg, p);
      const poem = el('p', 'poem');
      p.poem.forEach((t, i) => { if (i) poem.appendChild(el('br')); poem.appendChild(document.createTextNode(t)); });
      pg.appendChild(poem);
    } else if (p.type === 'chapter' || p.type === 'cta') {
      heading(pg, p);
      pg.appendChild(el('p', 'body drop', p.body));
      if (p.button) {
        const a = el('a', 'cta', p.button.label); a.href = p.button.href;
        pg.appendChild(a);
      }
      if (p.note) pg.appendChild(el('p', 'note', p.note));
    } else if (p.type === 'steps') {
      heading(pg, p);
      const ol = el('ol', 'steps');
      for (const s of p.steps) {
        const li = el('li');
        li.append(el('span', 'no', s.no), el('strong', '', s.title), el('span', '', s.text));
        ol.appendChild(li);
      }
      pg.appendChild(ol);
    } else if (p.type === 'end') {
      pg.classList.add('middle', 'end');
      pg.appendChild(el('h2', 'title', p.title));
      pg.appendChild(ornament());
      for (const t of p.lines || []) pg.appendChild(el('p', 'body', t));
      if (p.sign) pg.appendChild(el('p', 'sign', p.sign));
    } else if (p.type === 'back') {
      heading(pg, p);
      const dl = el('dl', 'info');
      for (const it of p.items) dl.append(el('dt', '', it.label), el('dd', '', it.text));
      pg.appendChild(dl);
      const small = el('p', 'small');
      for (const t of p.footer || []) small.appendChild(el('span', '', t));
      pg.appendChild(small);
    }
    if (p.folio) pg.appendChild(el('p', 'folio', `— ${p.folio} —`));
    return pg;
  }
  function leftPage(face, l) {
    if (!l || l.type === 'endpaper') { face.classList.add('endpaper'); return; }
    const box = el('div', 'left-art');
    box.appendChild(l.type === 'image' ? img(l.src, l.alt) : el('p', 'empty-note', l.text));
    face.appendChild(box);
  }
  function coverPage(face, c) {
    face.classList.add('cover');
    const plate = el('div', 'plate'), wrap = el('div', 'arch-wrap'), arch = el('div', 'arch');
    arch.append(img(c.illustration.src, c.illustration.alt, 'ill'), img(data.images.frame, '', 'frame'));
    wrap.appendChild(arch);
    const tp = el('div', 'title-plate');
    tp.append(el('h1', '', c.title), el('p', '', c.subtitle));
    plate.append(wrap, tp);
    face.appendChild(plate);
  }

  function build() {
    const { spreads } = data;
    max = spreads.length;
    document.documentElement.style.setProperty('--tile', `url("${data.images.tile}")`);
    for (let i = 0; i <= max; i++) {
      const leaf = el('div', 'leaf'), front = el('div', 'face front'), back = el('div', 'face back');
      if (i === 0) coverPage(front, data.cover);
      else front.appendChild(rightPage(spreads[i - 1].right, spreads[i - 1].left));
      leftPage(back, i < max ? spreads[i].left : null);
      leaf.append(front, back);
      leaf.style.zIndex = 10 - i;
      leaf.token = 0;
      book.appendChild(leaf);
      leaves.push({ leaf, front, back });
    }
    const edge = (cls, label, fn) => {
      const b = el('button', 'edge ' + cls); b.type = 'button'; b.setAttribute('aria-label', label);
      b.addEventListener('click', fn); book.appendChild(b); return b;
    };
    edges.open = edge('open', '책 펼치기', () => go(1));
    edges.prev = edge('prev', '이전 장', () => go(state - 1));
    edges.next = edge('next', '다음 장', () => go(state + 1));
  }
  const edges = {};

  /* ===== 넘기기 ===== */
  const finalZ = i => (leaves[i].leaf.classList.contains('flipped') ? 10 + i : 10 - i);
  function setInstant(n) {
    book.classList.add('instant');
    leaves.forEach(({ leaf }, i) => { leaf.token++; leaf.classList.toggle('flipped', i < n); leaf.style.zIndex = finalZ(i); });
    state = n; refresh();
    void book.offsetWidth;            // 움직임 없이 바로 자리 잡게 함
    requestAnimationFrame(() => book.classList.remove('instant'));
  }
  function go(n, fromHash) {
    n = Math.max(0, Math.min(max, n));
    if (n === state || !data) return;
    if (reduce.matches) {              // 넘김 대신 서서히 바뀜
      book.classList.add('fade');
      const target = n; state = n; refresh(fromHash);
      setTimeout(() => { if (state === target) { setInstant(target); book.classList.remove('fade'); } }, 250);
      return;
    }
    const forward = n > state, list = [];
    if (forward) for (let i = state; i < n; i++) list.push(i);
    else for (let i = state - 1; i >= n; i--) list.push(i);
    list.forEach((i, order) => {
      const { leaf } = leaves[i], token = ++leaf.token;
      leaf.style.zIndex = 100 + (list.length - order);   // 넘어가는 동안 맨 위
      setTimeout(() => { if (leaf.token === token) leaf.classList.toggle('flipped', forward); }, order * STAGGER_MS);
      setTimeout(() => { if (leaf.token === token) leaf.style.zIndex = finalZ(i); }, order * STAGGER_MS + FLIP_MS);
    });
    state = n; refresh(fromHash);
  }

  /* ===== 화면 상태 ===== */
  function label(s) { return s === 0 ? '표지' : data.spreads[s - 1].label; }
  function refresh(fromHash) {
    book.classList.toggle('closed', state === 0);
    floatBox.classList.toggle('floating', state === 0);
    $('hint').classList.toggle('off', state !== 0);
    $('prev').disabled = state === 0;
    $('next').disabled = state === max;
    $('home').disabled = state === 0;
    $('where').textContent = label(state);
    edges.open.hidden = state !== 0;
    edges.prev.hidden = state === 0;
    edges.next.hidden = state === 0 || state === max;
    // 보이는 쪽만 누르거나 읽을 수 있게 함
    leaves.forEach(({ front, back }, i) => {
      front.inert = i !== state;
      back.inert = !(mode === 'desk' && i === state - 1);
    });
    if (!fromHash) writeHash();
  }
  function writeHash() {
    const h = state ? `#page-${state}` : '';
    if (location.hash === h || (!h && !location.hash)) return;
    if (h) location.hash = h;
    else history.pushState(null, '', location.pathname + location.search);
  }
  function readHash() {
    const m = /^#page-(\d+)$/.exec(location.hash);
    return m ? Math.min(max, +m[1]) : 0;
  }

  /* ===== 화면 크기 ===== */
  function layout() {
    const m = innerWidth >= 900 ? 'desk' : 'mobile';
    if (m !== mode) {
      mode = m; document.body.dataset.mode = m;
      if (data) setInstant(state);
    }
    const { w, h } = SIZE[mode], aw = area.clientWidth, ah = area.clientHeight;
    const k = mode === 'desk' ? Math.min(1, (aw - 48) / w, ah / h) : Math.min((aw - 48) / w, ah / h);
    viewport.style.setProperty('--bw', w + 'px');
    viewport.style.setProperty('--bh', h + 'px');
    viewport.style.setProperty('--k', Math.max(0.3, k).toFixed(4));
  }

  /* ===== 손과 키보드 ===== */
  function hookInput() {
    $('prev').addEventListener('click', () => go(state - 1));
    $('next').addEventListener('click', () => go(state + 1));
    $('home').addEventListener('click', () => go(0));
    $('logo').addEventListener('click', e => { e.preventDefault(); go(0); });
    addEventListener('keydown', e => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); go(state + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(state - 1); }
    });
    // 휴대폰: 왼쪽으로 밀면 다음, 오른쪽으로 밀면 이전 (40px 이상)
    viewport.addEventListener('pointerdown', e => {
      if (mode !== 'mobile' || !e.isPrimary) return;
      swipe = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    const end = e => {
      if (!swipe || e.pointerId !== swipe.id) return;
      const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
      swipe = null;
      if (e.type !== 'pointerup' || Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)) return;
      quietUntil = Date.now() + 400;   // 밀고 손을 뗄 때 버튼이 눌리지 않게
      go(state + (dx < 0 ? 1 : -1));
    };
    viewport.addEventListener('pointerup', end);
    viewport.addEventListener('pointercancel', end);
    viewport.addEventListener('click', e => {
      if (Date.now() < quietUntil) { e.preventDefault(); e.stopPropagation(); }
    }, true);
    addEventListener('hashchange', () => go(readHash(), true));
    addEventListener('popstate', () => go(readHash(), true));
    addEventListener('resize', layout);
    if (window.ResizeObserver) new ResizeObserver(layout).observe(area);   // 글씨체가 늦게 와서 자리가 바뀌어도 맞춤
    if (document.fonts) document.fonts.ready.then(layout);
  }

  function fillSite() {
    const s = data.site;
    $('logo').textContent = s.name;
    $('quick').textContent = s.quickLink.label; $('quick').href = s.quickLink.href;
    $('hint').textContent = s.hint;
    const foot = $('foot');
    s.footerLinks.forEach((l, i) => {
      if (i) foot.appendChild(document.createTextNode(' · '));
      const a = el('a', '', l.label); a.href = `#page-${l.page}`;
      foot.appendChild(a);
    });
  }

  async function start() {
    layout();
    try {
      const res = await fetch('content.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error(res.status);
      data = await res.json();
    } catch (e) {
      book.appendChild(el('p', 'error', '이야기를 불러오지 못했어요. 새로고침해 주세요.'));
      $('hint').classList.add('off');
      return;
    }
    fillSite();
    build();
    hookInput();
    layout();
    setInstant(readHash());
  }
  start();
})();
