/* مؤسسة الوليد العقارية — trial v2 behaviours (no dependencies) */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var num = function (v) { return v === '' || v == null ? null : Number(v); };

  /* ---------- mobile nav ---------- */
  var navToggle = $('#navToggle'), nav = $('#nav');
  if (navToggle && nav) {
    navToggle.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      navToggle.setAttribute('aria-expanded', String(open));
    });
    nav.addEventListener('click', function (e) {
      if (e.target.tagName === 'A') { nav.classList.remove('open'); navToggle.setAttribute('aria-expanded', 'false'); }
    });
  }

  /* ---------- unit page gallery ---------- */
  (function initGallery() {
    var gmain = $('#gmain');
    if (!gmain) return;
    var shots = $$('.thumbs button');
    var counter = $('#gcounter');
    var idx = 0;
    function show(i) {
      if (!shots.length) return;
      idx = (i + shots.length) % shots.length;
      var img = shots[idx].querySelector('img');
      gmain.src = img.dataset.full || img.src;
      if (img.dataset.w) { gmain.setAttribute('width', img.dataset.w); gmain.setAttribute('height', img.dataset.h); }
      if (counter) counter.textContent = (idx + 1) + ' / ' + shots.length;
      shots.forEach(function (b, k) { b.setAttribute('aria-current', String(k === idx)); });
    }
    shots.forEach(function (b, k) { b.addEventListener('click', function () { show(k); }); });
    var prev = $('.g-prev'), next = $('.g-next');
    if (prev) prev.addEventListener('click', function () { show(idx - 1); });
    if (next) next.addEventListener('click', function () { show(idx + 1); });
    show(0);
  })();

  /* ---------- home: filter / search / sort / load more ---------- */
  var grid = $('#unitsGrid');
  if (!grid) return;

  var cards = $$('.card', grid);
  var LIMIT = 9;
  var limit = LIMIT;
  var state = { cat: 'all', price: 'all', area: 'all', beds: 'all', pay: 'all', status: 'all', q: '', sort: 'new' };

  var PRICE = {
    'lt700': function (p) { return p != null && p < 700000; },
    '700-1000': function (p) { return p != null && p >= 700000 && p <= 1000000; },
    '1000-2000': function (p) { return p != null && p > 1000000 && p <= 2000000; },
    'gt2000': function (p) { return p != null && p > 2000000; }
  };
  var AREA = {
    'lt100': function (a) { return a != null && a < 100; },
    '100-160': function (a) { return a != null && a >= 100 && a <= 160; },
    '160-250': function (a) { return a != null && a > 160 && a <= 250; },
    'gt250': function (a) { return a != null && a > 250; }
  };
  var LABELS = {
    cat: { apartment: 'شقق', chalet: 'شاليهات', villa: 'فلل' },
    price: { 'lt700': 'أقل من 700 ألف', '700-1000': '700 ألف – مليون', '1000-2000': 'مليون – 2 مليون', 'gt2000': 'أكثر من 2 مليون' },
    area: { 'lt100': 'أقل من 100 م²', '100-160': '100–160 م²', '160-250': '160–250 م²', 'gt250': 'أكثر من 250 م²' },
    beds: { '2': 'غرفتان', '3': '3 غرف', '4': '4 غرف أو أكثر' },
    pay: { 'cash': 'كاش', 'inst': 'تقسيط' },
    status: { unconfirmed: 'حالة غير مؤكدة', available: 'متاحة', sold: 'تم البيع' }
  };

  function matches(card) {
    var d = card.dataset;
    if (state.cat !== 'all' && d.cat !== state.cat) return false;
    if (state.status !== 'all' && d.status !== state.status) return false;
    if (state.pay === 'cash' && d.pay !== '1') return false;
    if (state.pay === 'inst' && d.pay !== '2') return false;
    if (state.beds !== 'all') {
      var b = num(d.beds);
      if (state.beds === '4' ? !(b != null && b >= 4) : b !== Number(state.beds)) return false;
    }
    if (state.price !== 'all' && !PRICE[state.price](num(d.price))) return false;
    if (state.area !== 'all' && !AREA[state.area](num(d.area))) return false;
    if (state.q) {
      var hay = (d.title + ' ' + (d.loc || '') + ' ' + d.id).toLowerCase();
      if (hay.indexOf(state.q.toLowerCase()) === -1) return false;
    }
    return true;
  }

  function sortCards(list) {
    var s = state.sort;
    var v = function (c, k) { var x = num(c.dataset[k]); return x == null ? null : x; };
    var asc = function (k) { return function (a, b) { var x = v(a, k), y = v(b, k); if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1; return x - y; }; };
    var desc = function (k) { return function (a, b) { var x = v(a, k), y = v(b, k); if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1; return y - x; }; };
    if (s === 'price-asc') return list.sort(asc('price'));
    if (s === 'price-desc') return list.sort(desc('price'));
    if (s === 'area-asc') return list.sort(asc('area'));
    if (s === 'area-desc') return list.sort(desc('area'));
    return list.sort(function (a, b) { return Number(b.dataset.id) - Number(a.dataset.id); });
  }

  function render(resetLimit) {
    if (resetLimit !== false) limit = LIMIT;
    var matched = cards.filter(matches);
    sortCards(matched).forEach(function (c) { grid.appendChild(c); });
    cards.forEach(function (c, i) { c.hidden = matched.indexOf(c) === -1 || matched.indexOf(c) >= limit; });
    var more = $('#loadMore');
    if (more) {
      var rest = matched.length - limit;
      more.hidden = rest <= 0;
      more.textContent = rest > 0 ? 'عرض ' + Math.min(rest, LIMIT) + ' وحدة إضافية (' + rest + ' متبقية)' : '';
    }
    $$('#resCount, #heroCount, #sheetCount').forEach(function (el) { if (el) el.textContent = matched.length; });
    var empty = $('#emptyState'); if (empty) empty.hidden = matched.length !== 0;
    var apply = $('#applyFilters');
    if (apply) apply.innerHTML = 'عرض <span id="sheetCount">' + matched.length + '</span> وحدة';
    var fb = $('#filterBtn'); if (fb) fb.classList.toggle('active', activeCount() > 0);
    renderTags();
  }

  function activeCount() {
    return ['cat', 'price', 'area', 'beds', 'pay', 'status'].filter(function (k) { return state[k] !== 'all'; }).length;
  }

  function renderTags() {
    var box = $('#activeFilters'); if (!box) return;
    box.innerHTML = '';
    ['cat', 'price', 'area', 'beds', 'pay', 'status'].forEach(function (k) {
      if (state[k] === 'all') return;
      var tag = document.createElement('span');
      tag.className = 'tag';
      tag.innerHTML = LABELS[k][state[k]] + ' <button type="button" aria-label="إزالة">×</button>';
      tag.querySelector('button').addEventListener('click', function () { state[k] = 'all'; syncOpts(); render(); });
      box.appendChild(tag);
    });
  }

  function syncOpts() {
    $$('[data-group]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(state[b.dataset.group] === b.dataset.value));
    });

  }

  $$('[data-group]').forEach(function (b) {
    b.addEventListener('click', function () { state[b.dataset.group] = b.dataset.value; syncOpts(); render(); });
  });

  $$('[data-tab]').forEach(function (b) {
    b.addEventListener('click', function () {
      $$('[data-tab]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      state.cat = b.dataset.tab; syncOpts(); render();
      var u = $('#units'); if (u) u.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  var q = $('#q');
  if (q) {
    q.addEventListener('input', function () { state.q = q.value.trim(); render(); });
    var form = $('#searchForm');
    if (form) form.addEventListener('submit', function (e) {
      e.preventDefault(); state.q = q.value.trim(); render();
      var u = $('#units'); if (u) u.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  var sort = $('#sort');
  if (sort) sort.addEventListener('change', function () { state.sort = sort.value; render(); });

  var moreBtn = $('#loadMore');
  if (moreBtn) moreBtn.addEventListener('click', function () { limit += LIMIT; render(false); });

  var sheet = $('#filterSheet');
  function openSheet() { if (sheet) { sheet.classList.add('open'); document.body.style.overflow = 'hidden'; } }
  function closeSheet() { if (sheet) { sheet.classList.remove('open'); document.body.style.overflow = ''; } }
  var fb = $('#filterBtn'); if (fb) fb.addEventListener('click', openSheet);
  $$('[data-close-sheet]').forEach(function (b) { b.addEventListener('click', closeSheet); });
  var apply = $('#applyFilters');
  if (apply) apply.addEventListener('click', function () { closeSheet(); var u = $('#units'); if (u) u.scrollIntoView({ behavior: 'smooth' }); });
  var reset = $('#resetFilters');
  if (reset) reset.addEventListener('click', function () {
    state.cat = state.price = state.area = state.beds = state.pay = state.status = 'all';
    syncOpts(); render();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSheet(); });

  $$('.card-media').forEach(function (media) {
    var dots = $$('.dots i', media.parentNode);
    if (!dots.length) return;
    media.addEventListener('scroll', function () {
      var i = Math.round(Math.abs(media.scrollLeft) / media.clientWidth);
      dots.forEach(function (d, k) { d.classList.toggle('on', k === i); });
    }, { passive: true });
  });

  syncOpts();
  render();
})();
