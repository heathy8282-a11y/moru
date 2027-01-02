'use strict';
/* ===== 제로공방 상단 메뉴 (첫 화면, 공방 이야기, 이용 안내, 준비 중 화면이 같이 씀) =====
   화면에는 <div id="siteHeader" data-current="이름"></div> 한 줄만 두고 이 파일을 불러요.
   맨 위 안내 띠 문구는 tuft/config.js의 notice 한 줄에서 바꿔요.
   메뉴 이름과 주소는 아래 SITE_MENU에서 바꿔요. */
const SITE_MENU = {
  home: { name: '홈', href: 'index.html' },
  // 글자 메뉴 줄 (휴대폰에서도 한 줄, 넘치면 옆으로 밀기)
  tabs: [
    { id: 'story', name: '공방 이야기', href: 'story.html' },
    { id: 'make', name: '만들기', href: 'make.html' },
    { id: 'gallery', name: '갤러리', href: 'soon.html?p=gallery' },
    { id: 'help', name: '고객센터', href: 'order.html' }
  ],
  // ☰ 전체 메뉴에만 더 있는 곳
  more: [
    { id: 'mypage', name: '마이페이지', href: 'soon.html?p=mypage' },
    { id: 'orders', name: '주문 조회', href: 'soon.html?p=orders' },
    { id: 'guide', name: '이용 안내', href: 'order.html' },
    { id: 'instagram', name: '인스타그램', href: 'soon.html?p=instagram' }
  ],
  cart: 'soon.html?p=cart',
  // 검색: 이 말들이 들어가면 그 메뉴가 나와요
  words: {
    story: '공방 이야기 소개 대표 창업',
    make: '만들기 체험 터프팅 게임 공방 입장 사진 실 거울 액자',
    gallery: '갤러리 작품 디자인 구경',
    help: '고객센터 문의 가격 배송 주문 거울 액자 결제 안내',
    guide: '이용 안내 가격 배송 주문 결제',
    mypage: '마이페이지 내 정보',
    orders: '주문 조회 배송 조회 주문 내역',
    instagram: '인스타그램 sns',
    cart: '장바구니 카트',
    home: '홈 처음 첫 화면'
  }
};

// 흔한 문구 확인: 주소 뒤에 ?check를 붙여 열면 data-copy-check 문구에 노란 형광펜 (copy-check.md 참고)
if (/[?&]check\b/.test(location.search)) document.documentElement.classList.add('copy-check');

// 장바구니 개수: 아직 장바구니가 없어서 0. 나중에 여기만 바꾸면 돼요
function cartCount() { return 0; }

(() => {
  const root = document.getElementById('siteHeader');
  if (!root) return;
  const current = root.dataset.current || '';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const cur = id => (id === current ? ' aria-current="page"' : '');
  const icon = d => `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const I = {
    menu: icon('<path d="M4 7h16M4 12h16M4 17h16"/>'),
    search: icon('<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>'),
    cart: icon('<path d="M5 8h14l-1.2 11.2a1.5 1.5 0 0 1-1.5 1.3H7.7a1.5 1.5 0 0 1-1.5-1.3z"/><path d="M9 10V7a3 3 0 0 1 6 0v3"/>'),
    close: icon('<path d="M6 6l12 12M18 6L6 18"/>')
  };
  const notice = (typeof CONFIG !== 'undefined' && CONFIG.notice) ? String(CONFIG.notice).trim() : '';
  const count = cartCount();
  const all = [{ id: 'home', ...SITE_MENU.home }, ...SITE_MENU.tabs, ...SITE_MENU.more, { id: 'cart', name: '장바구니', href: SITE_MENU.cart }];
  const link = (m, cls = '') => `<a${cls ? ` class="${cls}"` : ''} href="${esc(m.href)}"${cur(m.id)}>${esc(m.name)}</a>`;

  root.outerHTML = `
<div class="sh-notice"${notice ? '' : ' hidden'}><p>${esc(notice)}</p></div>
<div class="sh-sentinel" aria-hidden="true"></div>
<header class="sh-bar" id="shBar">
  <button type="button" class="sh-icon" id="shMenu" aria-label="전체 메뉴 열기" aria-expanded="false" aria-controls="shDrawer">${I.menu}</button>
  <a class="sh-logo" href="${esc(SITE_MENU.home.href)}" aria-label="제로공방 첫 화면"><span class="sh-name">제로공방</span><span class="sh-en" aria-hidden="true">ZERO WORKSHOP</span></a>
  <div class="sh-right">
    <button type="button" class="sh-icon" id="shSearchBtn" aria-label="검색" aria-expanded="false" aria-controls="shSearch">${I.search}</button>
    <a class="sh-icon sh-cart" href="${esc(SITE_MENU.cart)}" aria-label="장바구니 ${count}개"${cur('cart')}>${I.cart}<span class="sh-badge" aria-hidden="true">${count > 99 ? '99+' : count}</span></a>
  </div>
  <div class="sh-search" id="shSearch" hidden>
    <form role="search" id="shSearchForm">
      <input type="search" id="shQuery" placeholder="무엇을 찾으세요? (예: 가격, 만들기)" autocomplete="off" enterkeyhint="search" aria-label="메뉴 검색">
      <button type="button" class="sh-icon" id="shSearchClose" aria-label="검색 닫기">${I.close}</button>
    </form>
    <ul class="sh-results" id="shResults"></ul>
  </div>
</header>
<nav class="sh-tabs" aria-label="주 메뉴"><ul>${SITE_MENU.tabs.map(m => `<li>${link(m)}</li>`).join('')}</ul></nav>
<div class="sh-dim" id="shDim" hidden></div>
<aside class="sh-drawer" id="shDrawer" role="dialog" aria-modal="true" aria-label="전체 메뉴" hidden>
  <div class="sh-drawer-head">
    <a class="sh-logo" href="${esc(SITE_MENU.home.href)}" aria-label="제로공방 첫 화면"><span class="sh-name">제로공방</span><span class="sh-en" aria-hidden="true">ZERO WORKSHOP</span></a>
    <button type="button" class="sh-icon" id="shDrawerClose" aria-label="전체 메뉴 닫기">${I.close}</button>
  </div>
  <ul class="sh-list">
    <li>${link({ id: 'home', ...SITE_MENU.home })}</li>
    ${SITE_MENU.tabs.map(m => `<li>${link(m)}</li>`).join('')}
  </ul>
  <ul class="sh-list sh-more">${SITE_MENU.more.map(m => `<li>${link(m)}</li>`).join('')}</ul>
  <a class="sh-pill" href="make.html">공방 입장하기</a>
</aside>`;

  const $ = id => document.getElementById(id);
  const bar = $('shBar'), tabs = document.querySelector('.sh-tabs');

  // 메뉴 전체 높이를 --head-h로 (첫 화면 사진 칸 = 화면 높이 − 메뉴 높이)
  const measure = () => {
    if (bar.classList.contains('stuck')) return;   // 작아진 동안은 재지 않음 (사진 칸이 흔들리지 않게)
    const h = [document.querySelector('.sh-notice'), bar, tabs].reduce((a, n) => a + (n && !n.hidden ? n.offsetHeight : 0), 0);
    document.documentElement.style.setProperty('--head-h', h + 'px');
  };
  measure();
  addEventListener('resize', measure);
  if (document.fonts) document.fonts.ready.then(measure);

  // 지금 메뉴가 글자 메뉴 줄 밖이면 보이게 밀어 둠
  const on = tabs.querySelector('[aria-current="page"]');
  if (on) tabs.scrollLeft = Math.max(0, on.offsetLeft - (tabs.clientWidth - on.offsetWidth) / 2);

  // 스크롤하면 로고 줄만 위에 작게 붙음
  const sentinel = document.querySelector('.sh-sentinel');
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => bar.classList.toggle('stuck', !e.isIntersecting)).observe(sentinel);
  }

  // ☰ 전체 메뉴 (왼쪽 서랍)
  const drawer = $('shDrawer'), dim = $('shDim'), menuBtn = $('shMenu');
  let lastFocus = null;
  const setDrawer = open => {
    if (open === !drawer.hidden && !drawer.classList.contains('closing')) return;
    menuBtn.setAttribute('aria-expanded', String(open));
    document.documentElement.classList.toggle('sh-lock', open);
    if (open) {
      setSearch(false);
      lastFocus = document.activeElement;
      drawer.hidden = dim.hidden = false;
      drawer.classList.remove('closing'); dim.classList.remove('closing');
      requestAnimationFrame(() => { drawer.classList.add('open'); dim.classList.add('open'); });
      $('shDrawerClose').focus({ preventScroll: true });
    } else {
      drawer.classList.remove('open'); dim.classList.remove('open');
      drawer.classList.add('closing'); dim.classList.add('closing');
      drawer.style.transform = '';
      const done = () => { if (!drawer.classList.contains('closing')) return; drawer.hidden = dim.hidden = true; drawer.classList.remove('closing'); dim.classList.remove('closing'); };
      setTimeout(done, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 210);
      if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    }
  };
  menuBtn.addEventListener('click', () => setDrawer(true));
  $('shDrawerClose').addEventListener('click', () => setDrawer(false));
  dim.addEventListener('click', () => setDrawer(false));
  drawer.addEventListener('click', e => { if (e.target.closest('a')) setDrawer(false); });
  // 왼쪽으로 밀어서 닫기
  let sx = null, dx = 0;
  drawer.addEventListener('touchstart', e => { sx = e.touches[0].clientX; dx = 0; drawer.style.transition = 'none'; }, { passive: true });
  drawer.addEventListener('touchmove', e => {
    if (sx === null) return;
    dx = Math.min(0, e.touches[0].clientX - sx);
    drawer.style.transform = `translateX(${dx}px)`;
  }, { passive: true });
  drawer.addEventListener('touchend', () => {
    drawer.style.transition = '';
    if (dx < -70) setDrawer(false); else drawer.style.transform = '';
    sx = null;
  });

  // 검색: 사이트 안의 메뉴 목록에서 찾기
  const search = $('shSearch'), q = $('shQuery'), results = $('shResults'), searchBtn = $('shSearchBtn');
  let found = [];
  const render = () => {
    const t = q.value.trim().toLowerCase().replace(/\s+/g, ' ');
    results.textContent = '';
    if (!t) { found = []; return; }
    const parts = t.split(' ');
    found = all.filter(m => {
      const hay = `${m.name} ${SITE_MENU.words[m.id] || ''}`.toLowerCase();
      return parts.every(p => hay.includes(p));
    }).filter((m, i, a) => a.findIndex(o => o.href === m.href && o.name === m.name) === i);
    if (!found.length) { const li = document.createElement('li'); li.className = 'sh-empty'; li.textContent = '찾는 메뉴가 없어요'; results.append(li); return; }
    for (const m of found) {
      const li = document.createElement('li'), a = document.createElement('a');
      a.href = m.href; a.textContent = m.name; li.append(a); results.append(li);
    }
  };
  function setSearch(open) {
    if (open === !search.hidden) return;
    search.hidden = !open;
    searchBtn.setAttribute('aria-expanded', String(open));
    if (open) { q.value = ''; render(); q.focus(); } else if (document.activeElement === q) searchBtn.focus({ preventScroll: true });
  }
  searchBtn.addEventListener('click', () => setSearch(search.hidden));
  $('shSearchClose').addEventListener('click', () => setSearch(false));
  q.addEventListener('input', render);
  $('shSearchForm').addEventListener('submit', e => { e.preventDefault(); if (found.length) location.href = found[0].href; });
  document.addEventListener('pointerdown', e => { if (!search.hidden && !bar.contains(e.target)) setSearch(false); });

  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (!drawer.hidden) setDrawer(false); else setSearch(false);
  });
})();
