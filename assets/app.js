/* شركة الوليد العقارية — trial v2 behaviours (no dependencies) */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var num = function (v) { return v === '' || v == null ? null : Number(v); };
  var fmt = function (n) { return n == null ? '' : Number(n).toLocaleString('en-US'); };

  /* ---------- mobile nav ---------- */
  var navToggle = $('#navToggle'), nav = $('#nav');
  if (navToggle && nav) {
    var closeNav = function () {
      if (!nav.classList.contains('open')) return;
      nav.classList.remove('open');
      navToggle.setAttribute('aria-expanded', 'false');
    };
    navToggle.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      navToggle.setAttribute('aria-expanded', String(open));
    });
    nav.addEventListener('click', function (e) {
      if (e.target.tagName === 'A') closeNav();
    });
    /* close on scroll (any direction, any distance) */
    window.addEventListener('scroll', closeNav, { passive: true });
    document.addEventListener('scroll', closeNav, { passive: true, capture: true });
    /* close on a tap outside the drawer and outside the toggle */
    document.addEventListener('click', function (e) {
      if (!nav.classList.contains('open')) return;
      if (nav.contains(e.target) || navToggle.contains(e.target)) return;
      closeNav();
    }, true);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeNav(); });
  }

  /* ---------- unit page gallery (thumbnails load on demand) ---------- */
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

  /* ---------- per-unit price marker (only when coordinates are confirmed) ---------- */
  (function initMarker() {
    var box = $('#priceMarkers');
    var geo = window.UNIT_GEO;
    if (!box || !geo) return;
    if (geo.lat == null || geo.lng == null) return;   /* no invented coordinates */
    box.hidden = false;
    var a = document.createElement('a');
    a.className = 'marker';
    a.href = 'https://www.google.com/maps/search/?api=1&query=' + geo.lat + ',' + geo.lng;
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = geo.price ? (Number(geo.price).toLocaleString('en-US') + ' جنيه') : 'موقع الوحدة';
    box.appendChild(a);
  })();

  /* ---------- home: filters / search / sort / load more ---------- */
  var grid = $('#unitsGrid');
  if (!grid) return;

  var cards = $$('.card', grid);
  var LIMIT = 9;
  var limit = LIMIT;
  var state = {
    cat: 'all', pmin: null, pmax: null, amin: null, amax: null,
    beds: 'all', floor: 'all', pay: 'all', status: 'all', q: '', sort: 'new'
  };
  var GROUPS = ['cat', 'beds', 'floor', 'pay', 'status'];
  var LABELS = {
    cat: { apartment: 'شقق', chalet: 'شاليهات', villa: 'فلل' },
    beds: { '1': 'غرفة', '2': 'غرفتان', '3': '3 غرف', '4': '4 غرف أو أكثر' },
    pay: { cash: 'كاش فقط', inst: 'يوجد تقسيط' },
    status: { available: 'متاحة', sold: 'تم البيع', unconfirmed: 'غير مؤكدة' }
  };

  var el = {
    pmin: $('#priceMin'), pmax: $('#priceMax'), amin: $('#areaMin'), amax: $('#areaMax'),
    floor: $('#floorSel'), q: $('#q'), sort: $('#sort'), more: $('#loadMore')
  };

  function inRange(v, lo, hi) {
    if (lo == null && hi == null) return true;
    if (v == null) return false;
    if (lo != null && v < lo) return false;
    if (hi != null && v > hi) return false;
    return true;
  }


  /* ---------- search: Arabic-aware, plural/singular tolerant ---------- */
  var CAT_WORDS = {
    apartment: 'شقة شقق شقه شقق للبيع عمارة عقار',
    chalet: 'شاليه شاليهات شاليه للبيع شاليهات القرية',
    villa: 'فيلا فلل فيلا للبيع مستقلة'
  };
  var WORD_MAP = {
    'شقق': 'شقه', 'شاليهات': 'شاليه', 'فلل': 'فيلا', 'غرف': 'غرفه',
    'اسعار': 'سعر', 'ادوار': 'دور', 'مصايف': 'مصيف', 'وحدات': 'وحده'
  };
  function arNorm(str) {
    return String(str == null ? '' : str)
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/[ىي]/g, 'ي')
      .replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').toLowerCase();
  }
  function arStem(w) {
    if (!w) return '';
    if (w.indexOf('ال') === 0 && w.length > 3) w = w.slice(2);
    if (WORD_MAP[w]) return WORD_MAP[w];
    if (w.length > 4 && w.slice(-2) === 'ات') return w.slice(0, -2);
    if (w.length > 4 && w.slice(-2) === 'ين') return w.slice(0, -2);
    if (w.length > 4 && w.slice(-1) === 'ه' && WORD_MAP[w.slice(0, -1)]) return WORD_MAP[w.slice(0, -1)];
    return w;
  }
  var STOP = { 'في': 1, 'من': 1, 'علي': 1, 'على': 1, 'مع': 1, 'عن': 1, 'الي': 1, 'او': 1, 'و': 1, 'هل': 1, 'هو': 1, 'دي': 1 };
  function arTokens(str) {
    return arNorm(str).split(/[^\u0621-\u064Aa-z0-9]+/).filter(Boolean)
      .map(arStem).filter(function (w) { return w && w.length > 1 && !STOP[w]; });
  }
  var searchIndex = null;
  function buildIndex() {
    searchIndex = cards.map(function (c) {
      var d = c.dataset;
      var blob = [d.title, d.loc, d.id, d.floor, CAT_WORDS[d.cat] || '', d.cat === 'chalet' ? 'شاليه' : ''].join(' ');
      return arTokens(blob);
    });
  }
  function searchHit(card, q) {
    if (!searchIndex) buildIndex();
    var tokens = arTokens(q);
    if (!tokens.length) return true;
    var hay = searchIndex[cards.indexOf(card)] || [];
    return tokens.every(function (t) {
      return hay.some(function (h) {
        if (h === t) return true;
        if (t.length < 3 || h.length < 3) return false;
        return h.indexOf(t) === 0 || t.indexOf(h) === 0;
      });
    });
  }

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
    if (state.floor !== 'all') {
      var f = d.floornum === '' ? 'none' : d.floornum;
      if (String(state.floor) !== String(f)) return false;
    }
    if (!inRange(num(d.price), state.pmin, state.pmax)) return false;
    if (!inRange(num(d.area), state.amin, state.amax)) return false;
    if (state.q) {
      if (!searchHit(card, state.q)) return false;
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
    cards.forEach(function (c) {
      var i = matched.indexOf(c);
      c.hidden = i === -1 || i >= limit;
    });
    if (el.more) {
      var rest = matched.length - limit;
      el.more.hidden = rest <= 0;
      el.more.textContent = rest > 0 ? 'عرض ' + Math.min(rest, LIMIT) + ' وحدة إضافية (' + rest + ' متبقية)' : '';
    }
    $$('#resCount, #sheetCount, #sheetLive').forEach(function (n) { if (n) n.textContent = matched.length; });
    var empty = $('#emptyState'); if (empty) empty.hidden = matched.length !== 0;
    var minis = $$('.mini');
    if (minis.length) {
      var shown = 0;
      minis.forEach(function (m) { var ok = matches(m); m.hidden = !ok; if (ok) shown++; });
      var newest = $('#newest');
      if (newest) newest.hidden = shown === 0;
    }
    var cmpRows = $$('#compare tbody tr, .compare-mobile > a');
    if (cmpRows.length) {
      var shownRows = 0;
      cmpRows.forEach(function (r) { var ok = matches(r); r.hidden = !ok; if (ok) shownRows++; });
      var cmp = $('#compare');
      if (cmp) cmp.hidden = shownRows === 0;
    }
    var pill = $('#countPill');
    if (pill) pill.textContent = matched.length;
    var apply = $('#applyFilters');
    if (apply) apply.innerHTML = 'عرض <span id="sheetCount">' + matched.length + '</span> وحدة';
    var fb = $('#filterBtn'); if (fb) fb.classList.toggle('active', activeCount() > 0);
    renderTags();
  }

  function activeCount() {
    var n = GROUPS.filter(function (k) { return state[k] !== 'all'; }).length;
    if (state.pmin != null || state.pmax != null) n++;
    if (state.amin != null || state.amax != null) n++;
    if (state.q) n++;
    return n;
  }

  function renderTags() {
    var box = $('#activeFilters'); if (!box) return;
    box.innerHTML = '';
    var add = function (label, clear) {
      var tag = document.createElement('span');
      tag.className = 'tag';
      tag.appendChild(document.createTextNode(label + ' '));
      var b = document.createElement('button');
      b.type = 'button'; b.setAttribute('aria-label', 'إزالة'); b.textContent = '×';
      b.addEventListener('click', function () { clear(); sync(); render(); });
      tag.appendChild(b);
      box.appendChild(tag);
    };
    GROUPS.forEach(function (k) {
      if (state[k] === 'all') return;
      add(k === 'floor'
        ? 'الدور: ' + (el.floor && el.floor.selectedOptions[0] ? el.floor.selectedOptions[0].textContent : state[k])
        : LABELS[k][state[k]], function () { state[k] = 'all'; });
    });
    if (state.pmin != null || state.pmax != null) {
      add('السعر: ' + (state.pmin != null ? 'من ' + fmt(state.pmin) : '') +
        (state.pmin != null && state.pmax != null ? ' ' : '') +
        (state.pmax != null ? 'إلى ' + fmt(state.pmax) : ''), function () { state.pmin = state.pmax = null; });
    }
    if (state.amin != null || state.amax != null) {
      add('المساحة: ' + (state.amin != null ? 'من ' + fmt(state.amin) : '') +
        (state.amin != null && state.amax != null ? ' ' : '') +
        (state.amax != null ? 'إلى ' + fmt(state.amax) : '') + ' م²', function () { state.amin = state.amax = null; });
    }
    if (state.q) add('بحث: ' + state.q, function () { state.q = ''; });
  }

  function sync() {
    $$('[data-group]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(state[b.dataset.group] === b.dataset.value));
    });
    if (el.pmin) el.pmin.value = state.pmin == null ? '' : state.pmin;
    if (el.pmax) el.pmax.value = state.pmax == null ? '' : state.pmax;
    if (el.amin) el.amin.value = state.amin == null ? '' : state.amin;
    if (el.amax) el.amax.value = state.amax == null ? '' : state.amax;
    if (el.floor) el.floor.value = state.floor;
    if (el.q) el.q.value = state.q;
    $$('[data-preset]').forEach(function (b) {
      var lo = b.dataset.min === '' ? null : Number(b.dataset.min);
      var hi = b.dataset.max === '' ? null : Number(b.dataset.max);
      var on = b.dataset.preset === 'price'
        ? (state.pmin === lo && state.pmax === hi)
        : (state.amin === lo && state.amax === hi);
      b.setAttribute('aria-pressed', String(on));
    });
  }

  $$('[data-group]').forEach(function (b) {
    b.addEventListener('click', function () { state[b.dataset.group] = b.dataset.value; markFilterState(); sync(); render(); });
  });

  $$('[data-preset]').forEach(function (b) {
    b.addEventListener('click', function () {
      var lo = b.dataset.min === '' ? null : Number(b.dataset.min);
      var hi = b.dataset.max === '' ? null : Number(b.dataset.max);
      var key = b.dataset.preset === 'price' ? ['pmin', 'pmax'] : ['amin', 'amax'];
      var on = state[key[0]] === lo && state[key[1]] === hi;
      state[key[0]] = on ? null : lo;
      state[key[1]] = on ? null : hi;
      sync(); render();
    });
  });

  ['pmin', 'pmax', 'amin', 'amax'].forEach(function (k) {
    var input = el[k]; if (!input) return;
    input.addEventListener('input', function () {
      var v = input.value.trim();
      state[k] = v === '' ? null : Math.max(0, Number(v) || 0);
      sync(); render();
    });
  });

  if (el.floor) el.floor.addEventListener('change', function () { state.floor = el.floor.value; sync(); render(); });

  $$('[data-tab]').forEach(function (b) {
    b.addEventListener('click', function () {
      $$('[data-tab]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      state.cat = b.dataset.tab; sync(); render();
      var u = $('#units'); if (u) u.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  /* ---------- history: one step back returns to the full list ---------- */
  var pushedFilterState = false;
  function markFilterState() {
    if (pushedFilterState) return;
    pushedFilterState = true;
    try { history.pushState({ alwFilter: 1 }, '', location.pathname + location.search + '#units'); } catch (e) { }
  }
  function resetAll() {
    state.cat = state.beds = state.floor = state.pay = state.status = 'all';
    state.pmin = state.pmax = state.amin = state.amax = null;
    state.q = '';
    if (el.q) el.q.value = '';
    sync(); render();
  }
  function goToList() {
    var u = $('#units');
    if (u && u.getBoundingClientRect().top < -4) window.scrollTo(0, u.offsetTop - 8);
  }
  /* double-press guard: the first Back on the home page never leaves the site */
  var exitArmed = false, exitTimer = null;
  function pushGuard() {
    try { history.pushState({ alwGuard: 1 }, '', location.pathname + location.search + (location.hash || '')); } catch (e) { }
  }
  function toast(msg) {
    var t = document.getElementById('alwToast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'alwToast';
      t.setAttribute('role', 'status');
      t.style.cssText = 'position:fixed;left:50%;bottom:86px;transform:translateX(-50%);background:rgba(24,26,33,.94);' +
        'color:#fff;font:700 13.5px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;padding:10px 16px;border-radius:12px;' +
        'z-index:9999;box-shadow:0 6px 24px rgba(0,0,0,.28);pointer-events:none;opacity:0;transition:opacity .18s';
      document.body.appendChild(t);
    }
    t.textContent = msg;
    requestAnimationFrame(function () { t.style.opacity = '1'; });
    clearTimeout(t._hide);
    t._hide = setTimeout(function () { t.style.opacity = '0'; }, 1800);
  }
  pushGuard();
  window.addEventListener('popstate', function () {
    pushedFilterState = false;
    if (activeCount() > 0) { resetAll(); goToList(); pushGuard(); return; }
    if (exitArmed) { exitArmed = false; clearTimeout(exitTimer); history.back(); return; }
    exitArmed = true;
    toast('اضغط مرة كمان للخروج');
    clearTimeout(exitTimer);
    exitTimer = setTimeout(function () { exitArmed = false; }, 2000);
    pushGuard();
  });

  if (el.q) {
    el.q.addEventListener('input', function () {
      state.q = el.q.value.trim();
      if (state.q) markFilterState();
      render();
    });
    var form = $('#searchForm');
    if (form) form.addEventListener('submit', function (e) {
      e.preventDefault();
      state.q = el.q.value.trim();
      if (state.q) markFilterState();
      render();
      if (el.q.blur) el.q.blur();
      goToList();
    });
  }

  if (el.sort) el.sort.addEventListener('change', function () { state.sort = el.sort.value; render(); });
  if (el.more) el.more.addEventListener('click', function () { limit += LIMIT; render(false); });

  var sheet = $('#filterSheet');
  function openSheet() { if (sheet) { sheet.classList.add('open'); document.body.style.overflow = 'hidden'; } }
  function closeSheet() { if (sheet) { sheet.classList.remove('open'); document.body.style.overflow = ''; } }
  var fb = $('#filterBtn'); if (fb) fb.addEventListener('click', openSheet);
  $$('[data-close-sheet]').forEach(function (b) { b.addEventListener('click', closeSheet); });
  var apply = $('#applyFilters');
  if (apply) apply.addEventListener('click', function () { closeSheet(); var u = $('#units'); if (u) u.scrollIntoView({ behavior: 'smooth' }); });
  var reset = $('#resetFilters');
  if (reset) reset.addEventListener('click', function () {
    state.cat = state.beds = state.floor = state.pay = state.status = 'all';
    state.pmin = state.pmax = state.amin = state.amax = null;
    sync(); render();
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

  sync();
  render();

  /* old deep links like #unit-13 must land on the unit, even past the first page of cards */
  if (location.hash && /^#unit-\d+$/.test(location.hash)) {
    limit = cards.length;
    render(false);
    var target = document.getElementById(location.hash.slice(1));
    if (target) target.scrollIntoView({ behavior: 'instant', block: 'center' });
  }
})();
