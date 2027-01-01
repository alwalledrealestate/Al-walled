/* شركة الوليد للاستثمار العقاري — trial v2 behaviours (no dependencies) */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var num = function (v) { return v === '' || v == null ? null : Number(v); };
  var fmt = function (n) { return n == null ? '' : Number(n).toLocaleString('en-US'); };

  /* ---------- background scroll lock, shared by every overlay ----------
     Locks the page behind a drawer / sheet / modal / stats panel so it cannot
     scroll (including iOS rubber-band), and restores the exact scroll position
     when the last overlay closes. */
  var awLock = (function () {
    var n = 0, y = 0, b = document.body;
    function lock() {
      if (n++ > 0) return;
      y = window.pageYOffset || document.documentElement.scrollTop || 0;
      b.style.position = 'fixed';
      b.style.top = (-y) + 'px';
      b.style.left = '0';
      b.style.right = '0';
      b.style.width = '100%';
      b.style.overflow = 'hidden';
    }
    function unlock() {
      if (n === 0) return;
      if (--n > 0) return;
      b.style.position = ''; b.style.top = ''; b.style.left = '';
      b.style.right = ''; b.style.width = ''; b.style.overflow = '';
      window.scrollTo(0, y);
    }
    return { lock: lock, unlock: unlock, open: function () { return n; } };
  })();
  window.awLock = awLock;

  /* Overscroll past the end of a scrollable overlay dismisses it:
     pulling up past the last line (touch) or scrolling on past it (wheel) closes it. */
  function awOverscrollClose(el, close, opts) {
    if (!el) return;
    var o = opts || {}, touchNeed = o.touch || 80, wheelNeed = o.wheel || 240;
    var acc = 0, y = null;
    function atEnd() { return el.scrollHeight - el.scrollTop - el.clientHeight <= 2; }
    el.addEventListener('touchstart', function (e) { y = e.touches[0].clientY; acc = 0; }, { passive: true });
    el.addEventListener('touchend', function () { y = null; acc = 0; }, { passive: true });
    el.addEventListener('touchmove', function (e) {
      if (y == null) return;
      var dy = y - e.touches[0].clientY;
      y = e.touches[0].clientY;
      if (dy <= 0 || !atEnd()) { acc = 0; return; }
      acc += dy;
      if (acc >= touchNeed) { acc = 0; close(); }
    }, { passive: true });
    el.addEventListener('wheel', function (e) {
      if (e.deltaY <= 0 || !atEnd()) { acc = 0; return; }
      acc += e.deltaY;
      if (acc >= wheelNeed) { acc = 0; close(); }
    }, { passive: true });
  }
  window.awOverscrollClose = awOverscrollClose;

  /* ---------- mobile nav ---------- */
  var navToggle = $('#navToggle'), nav = $('#nav');
  if (navToggle && nav) {
    var closeNav = function () {
      if (!nav.classList.contains('open')) return;
      nav.classList.remove('open');
      navToggle.setAttribute('aria-expanded', 'false');
      awLock.unlock();
    };
    navToggle.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      navToggle.setAttribute('aria-expanded', String(open));
      if (open) awLock.lock(); else awLock.unlock();
    });
    nav.addEventListener('click', function (e) {
      if (e.target.tagName === 'A') closeNav();
    });
    awOverscrollClose(nav, closeNav, { touch: 70, wheel: 200 });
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

    /* full-screen viewer: tap the main photo, swipe or use the arrows; Escape closes */
    var view = null, vimg = null, vcount = null;
    function vkey(e) {
      if (!view) return;
      if (e.key === 'Escape') vclose();
      else if (e.key === 'ArrowRight') vshow(idx + 1);
      else if (e.key === 'ArrowLeft') vshow(idx - 1);
    }
    function vclose() {
      if (!view) return;
      view.remove(); view = null; vimg = vcount = null;
      if (window.awLock) window.awLock.unlock();
      document.removeEventListener('keydown', vkey);
    }
    function vshow(i) {
      idx = (i + shots.length) % shots.length;
      var img = shots[idx].querySelector('img');
      vimg.src = img.dataset.full || img.src;
      vimg.alt = img.alt || '';
      if (vcount) vcount.textContent = (idx + 1) + ' / ' + shots.length;
      show(idx);
    }
    function vopen(i) {
      if (!shots.length) return;
      if (!view) {
        view = document.createElement('div');
        view.id = 'gview';
        view.setAttribute('role', 'dialog');
        view.setAttribute('aria-modal', 'true');
        view.setAttribute('aria-label', 'صور الوحدة');
        view.innerHTML = '<button type="button" class="gv-close" aria-label="إغلاق">✕</button>' +
          '<button type="button" class="gv-nav gv-prev" aria-label="الصورة السابقة">‹</button>' +
          '<img alt="">' +
          '<button type="button" class="gv-nav gv-next" aria-label="الصورة التالية">›</button>' +
          '<span class="gv-count"></span>';
        document.body.appendChild(view);
        vimg = view.querySelector('img'); vcount = view.querySelector('.gv-count');
        view.querySelector('.gv-close').addEventListener('click', vclose);
        view.querySelector('.gv-prev').addEventListener('click', function () { vshow(idx - 1); });
        view.querySelector('.gv-next').addEventListener('click', function () { vshow(idx + 1); });
        view.addEventListener('click', function (e) { if (e.target === view) vclose(); });
        var tx = null;
        view.addEventListener('touchstart', function (e) { tx = e.touches[0].clientX; }, { passive: true });
        view.addEventListener('touchend', function (e) {
          if (tx == null) return;
          var dx = e.changedTouches[0].clientX - tx; tx = null;
          if (Math.abs(dx) < 40) return;
          vshow(dx > 0 ? idx - 1 : idx + 1);
        }, { passive: true });
        document.addEventListener('keydown', vkey);
        if (window.awLock) window.awLock.lock();
      }
      vshow(i);
    }
    gmain.style.cursor = 'zoom-in';
    gmain.addEventListener('click', function () { vopen(idx); });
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


  /* ---------- unit page: «اطبع الوحدة» (Bayut stage 5) ---------- */


  /* ---------- share: native sheet on mobile, menu elsewhere, copy link always ---------- */
  (function initShare() {
    var btn = document.getElementById('shareBtn');
    if (!btn) return;
    var menu = document.getElementById('shareMenu');
    var copy = document.getElementById('shareCopy');
    var url = btn.getAttribute('data-url') || location.href;
    var text = btn.getAttribute('data-text') || document.title;
    var nativeFailed = false;
    function close() { if (menu) menu.setAttribute('hidden', ''); }
    function open() { if (menu) menu.removeAttribute('hidden'); }
    function isOpen() { return !!menu && !menu.hasAttribute('hidden'); }
    function toast(msg) {
      var t = document.createElement('div');
      t.textContent = msg;
      t.style.cssText = 'position:fixed;left:50%;bottom:88px;transform:translateX(-50%);background:rgba(24,26,33,.94);color:#fff;padding:10px 16px;border-radius:12px;font-size:14px;z-index:99999';
      document.body.appendChild(t);
      setTimeout(function () { t.remove(); }, 1800);
    }
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (navigator.share && !nativeFailed) {
        navigator.share({ title: text, text: text, url: url }).catch(function (err) {
          if (err && (err.name === 'AbortError' || err.name === 'NotAllowedError')) return;
          nativeFailed = true; open();
        });
        return;
      }
      isOpen() ? close() : open();
    });
    /* outside tap closes the menu even when another handler stops propagation */
    ['pointerdown', 'touchstart', 'mousedown'].forEach(function (ev) {
      document.addEventListener(ev, function (e) {
        if (!isOpen()) return;
        if ((menu && menu.contains(e.target)) || btn.contains(e.target)) return;
        close();
      }, true);
    });
    /* choosing any option closes it (before the link navigates) */
    if (menu) menu.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('a,button') : null;
      if (t) setTimeout(close, 0);
    });
    window.addEventListener('scroll', function () { if (isOpen()) close(); }, { passive: true });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    window.addEventListener('popstate', close);
    document.addEventListener('visibilitychange', function () { if (document.hidden) close(); });
    if (copy) copy.addEventListener('click', function () {
      var done = function () { toast('تم نسخ اللينك'); close(); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done).catch(function () { window.prompt('انسخ اللينك:', url); });
      else window.prompt('انسخ اللينك:', url);
    });
  })();

  /* ---------- sticky section tabs with scroll-spy ---------- */
  (function initTabs() {
    var nav = document.getElementById('unitTabs');
    if (!nav) return;
    var links = Array.prototype.slice.call(nav.querySelectorAll('a'));
    var secs = links.map(function (a) { return document.querySelector(a.getAttribute('href')); });
    links.forEach(function (a) {
      a.addEventListener('click', function (e) {
        var t = document.querySelector(a.getAttribute('href'));
        if (!t) return;
        e.preventDefault();
        t.scrollIntoView({ behavior: 'smooth', block: 'start' });
        history.replaceState(null, '', a.getAttribute('href'));
      });
    });
    if (!('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var i = secs.indexOf(en.target);
        if (i < 0) return;
        links.forEach(function (a, k) { a.setAttribute('aria-current', String(k === i)); });
      });
    }, { rootMargin: '-70px 0px -60% 0px', threshold: 0 });
    secs.forEach(function (s) { if (s) io.observe(s); });
  })();

  /* ---------- book a viewing: day + time -> WhatsApp request with the unit number ---------- */
  (function initBooking() {
    var box = document.getElementById('bookBox');
    if (!box) return;
    var unit = box.getAttribute('data-unit');
    var openBtn = document.getElementById('bookOpen');
    var panel = document.getElementById('bookPanel');
    var dateEl = document.getElementById('bookDate');
    var timeEl = document.getElementById('bookTime');
    var send = document.getElementById('bookSend');
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    var today = new Date();
    var iso = today.getFullYear() + '-' + pad(today.getMonth() + 1) + '-' + pad(today.getDate());
    if (dateEl) { dateEl.min = iso; if (!dateEl.value) dateEl.value = iso; }
    function sync() {
      if (!dateEl || !timeEl || !send) return;
      var d = dateEl.value, t = timeEl.value;
      if (!d || !t) { send.setAttribute('href', '#'); return; }
      var msg = 'السلام عليكم، عايز أحجز معاينة الوحدة ' + unit + ' يوم ' + d + ' الساعة ' + t + '.';
      send.setAttribute('href', 'https://wa.me/201068914209?text=' + encodeURIComponent(msg));
    }
    if (openBtn && panel) {
      openBtn.addEventListener('click', function () {
        var hidden = panel.hasAttribute('hidden');
        if (hidden) panel.removeAttribute('hidden'); else panel.setAttribute('hidden', '');
        openBtn.setAttribute('aria-expanded', String(hidden));
        if (hidden) sync();
      });
    }
    if (dateEl) dateEl.addEventListener('change', sync);
    if (timeEl) timeEl.addEventListener('change', sync);
    sync();
  })();

  (function initPrint() {
    var btns = $$('[data-print]');
    btns.forEach(function (b) { b.addEventListener('click', function () { window.print(); }); });
  })();

  /* ---------- home: filters / search / sort / load more ---------- */
  var grid = $('#unitsGrid');
  if (!grid) return;

  var cards = $$('.card', grid);
  var LIMIT = 9;
  var limit = LIMIT;
  var state = {
    cat: 'all', pmin: null, pmax: null, amin: null, amax: null,
    beds: 'all', baths: 'all', finish: 'all', docs: 'all', floor: 'all', pay: 'all', status: 'all', q: '', sort: 'new', flag: null
  };
  var GROUPS = ['cat', 'beds', 'baths', 'finish', 'docs', 'floor', 'pay', 'status'];
  var LABELS = {
    cat: { apartment: 'شقق', chalet: 'شاليهات', villa: 'فلل' },
    beds: { '1': 'غرفة', '2': 'غرفتان', '3': '3 غرف', '4': '4 غرف أو أكثر' },
    pay: { cash: 'كاش فقط', inst: 'يوجد تقسيط' },
    status: { available: 'متاحة', sold: 'تم البيع', unconfirmed: 'التوافر قيد التأكيد' },
    baths: { '1': 'حمام', '2': 'حمامان', '3': '3 حمامات أو أكثر' },
    finish: { super: 'سوبر لوكس', shell: 'تحت التشطيب' },
    docs: { yes: 'بمستندات موثقة' }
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


  /* ---------- search: Arabic-aware, dictionary-driven, spec-wide ---------- */
  var STOP = { 'في': 1, 'من': 1, 'علي': 1, 'على': 1, 'مع': 1, 'عن': 1, 'الي': 1, 'او': 1, 'و': 1, 'هل': 1, 'هو': 1, 'دي': 1, 'عايز': 1, 'اريد': 1 };
  /* singular <-> plural and real-estate synonyms, so no blind suffix cutting */
  var WORD_GROUPS = [
    ['شقه', 'شقق', 'شقة', 'شقتين', 'شقتي'],
    ['شاليه', 'شاليهات', 'شليه', 'شاليهين'],
    ['فيلا', 'فلل', 'فيلات', 'فله'],
    ['غرفه', 'غرف', 'غرفتين', 'غرفه نوم', 'غرف نوم'],
    ['صاله', 'صالات', 'ريسبشن', 'ريسبشنات', 'رسيبشن', 'صالون'],
    ['حمام', 'حمامات', 'حمامين'],
    ['مطبخ', 'مطابخ', 'امريكان', 'كيتشن'],
    ['اسانسير', 'مصعد', 'مصاعد', 'الاسانسير', 'اسانصير'],
    ['بحري', 'بحر', 'بحريه', 'جهة بحرية', 'بحرية', 'علي البحر', 'على البحر'],
    ['قبلي', 'قبليه', 'قبلية'],
    ['شرقي', 'شرقيه', 'شرقية'],
    ['غربي', 'غربيه', 'غربية'],
    ['تراس', 'تراث', 'بلكونه', 'بلكونة', 'طرقه'],
    ['مساحه', 'مساحات', 'متر', 'امتار'],
    ['سعر', 'اسعار', 'السعر', 'سعرها', 'تمن', 'ثمن'],
    ['تقسيط', 'اقساط', 'قسط', 'دفعات', 'مقدم'],
    ['كاش', 'نقدا', 'كاشا'],
    ['دور', 'ادوار', 'الطابق', 'طابق'],
    ['مسجله', 'مسجل', 'توكيل', 'اوراق', 'مستندات', 'عدادات', 'عداد'],
    ['وحده', 'وحدات', 'شقه للبيع', 'عقار'],
    ['قرية', 'قريه', 'القرية'],
    ['مصيف', 'مصايف', 'سكن', 'سكني', 'استثمار', 'تجاري']
  ];
  var SYN = {};
  WORD_GROUPS.forEach(function (g) {
    var canon = g[0];
    g.forEach(function (w) {
      var k = w.replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/[ىي]/g, 'ي');
      SYN[k] = canon;
      if (k.indexOf('ال') === 0) SYN[k.slice(2)] = canon;
    });
  });
  var AR_DIGITS = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9', '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4', '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9' };
  function arNorm(str) {
    return String(str == null ? '' : str)
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
      .replace(/[٠-٩۰-۹]/g, function (d) { return AR_DIGITS[d] || d; })
      .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/[ىي]/g, 'ي')
      .replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').toLowerCase();
  }
  function arStem(w) {
    if (!w) return '';
    if (SYN[w]) return SYN[w];
    if (w.indexOf('ال') === 0 && w.length > 3) {
      var bare = w.slice(2);
      if (SYN[bare]) return SYN[bare];
      return bare;
    }
    /* attached prepositions: بأسانسير، للشقق، بالشاليه … */
    if (w.length > 4 && 'بلكفو'.indexOf(w.charAt(0)) !== -1) {
      var rest = w.slice(1);
      if (rest.indexOf('ال') === 0) rest = rest.slice(2);
      if (SYN[rest]) return SYN[rest];
    }
    return w;
  }
  function arTokens(str) {
    return arNorm(str).split(/[^\u0621-\u064Aa-z0-9]+/).filter(Boolean)
      .map(arStem).filter(function (w) { return w && w.length > 1 && !STOP[w]; });
  }
  var searchIndex = null;
  function buildIndex() {
    searchIndex = cards.map(function (c) {
      var d = c.dataset;
      var blob = d.search || [d.title, d.loc, d.id, d.floor].join(' ');
      return { words: arTokens(blob), digits: (d.search || '').replace(/[^\d]/g, ' ') };
    });
  }
  /* Sentence search (Bayut stage 3): «شقة 3 غرف أقل من مليون» becomes real filters.
     Only words the data actually has are interpreted; anything else stays ordinary search text. */
  var AR_FLAG = [
    ['على البحر', 'sea'], ['اول تقاطع', 'firstrow'],
    ['اسانسير', 'elev'], ['مصعد', 'elev'], ['مفروش', 'furnished'],
    ['تقسيط', 'inst'], ['تسليم فوري', 'ready'], ['جاهز', 'ready']
  ];
  function parseQuery(q) {
    var norm = arNorm(String(q || ''));
    var p = { cat: null, beds: null, pmin: null, pmax: null, amin: null, amax: null, flags: [], rest: '', bits: [] };
    var work = ' ' + norm + ' ';
    function money(n, unit) {
      var v = n ? Number(n) : 1;
      if (unit === 'مليون' || (!unit && v < 100)) v = v * 1000000;
      else if (unit === 'الف') v = v * 1000;
      return v;
    }
    work = work.replace(/(^|\s)(شقه|شقق)(\s|$)/, function () { p.cat = 'apartment'; p.bits.push('شقق'); return ' '; });
    work = work.replace(/(^|\s)(شاليه|شاليهات)(\s|$)/, function () { p.cat = 'chalet'; p.bits.push('شاليهات'); return ' '; });
    work = work.replace(/(^|\s)(فيلا|فلل)(\s|$)/, function () { p.cat = 'villa'; p.bits.push('فلل'); return ' '; });
    work = work.replace(/([0-9]+)\s*غرف[هات]*/, function (m, n) { p.beds = Number(n); p.bits.push(n + ' غرف'); return ' '; });
    work = work.replace(/غرفتين/, function () { p.beds = 2; p.bits.push('غرفتان'); return ' '; });
    work = work.replace(/(^|\s)غرفه(\s|$)/, function () { p.beds = 1; p.bits.push('غرفة'); return ' '; });
    work = work.replace(/(اقل من|تحت|حدود|لغايه|في حدود)\s*([0-9.]+)?\s*(مليون|الف)?/, function (m, w, n, unit) {
      var v = money(n, unit);
      if (v > 0) { p.pmax = v; p.bits.push('حتى ' + v.toLocaleString('en-US') + ' جنيه'); }
      return ' ';
    });
    work = work.replace(/(فوق|اكثر من)\s*([0-9.]+)?\s*(مليون|الف)?/, function (m, w, n, unit) {
      var v = money(n, unit);
      if (v > 0) { p.pmin = v; p.bits.push('أكثر من ' + v.toLocaleString('en-US') + ' جنيه'); }
      return ' ';
    });
    work = work.replace(/([0-9]+)\s*(متر|م2)/, function (m, n) {
      var v = Number(n);
      if (v > 20) { p.amin = Math.round(v * 0.9); p.amax = Math.round(v * 1.1); p.bits.push('حوالي ' + v + ' م²'); }
      return ' ';
    });
    AR_FLAG.forEach(function (pair) {
      var needle = arNorm(pair[0]);
      if (norm.indexOf(needle) !== -1) {
        if (p.flags.indexOf(pair[1]) === -1) { p.flags.push(pair[1]); p.bits.push(pair[0]); }
        work = work.split(needle).join(' ');
      }
    });
    p.rest = work.replace(/\s+/g, ' ').trim();
    return p;
  }
  var parseCache = { q: null, p: null };
  function parsed(q) {
    if (parseCache.q !== q) parseCache = { q: q, p: parseQuery(q) };
    return parseCache.p;
  }

  function searchHit(card, q) {
    if (!searchIndex) buildIndex();
    var tokens = arTokens(q);
    var qDigits = arNorm(q).replace(/[^\d]/g, '');
    var idQuery = cards.filter(function (c) { return String(c.dataset.id) === qDigits; });
    var rec = searchIndex[cards.indexOf(card)];
    if (!rec) return true;
    if (!tokens.length && !qDigits) return true;
    /* a number matches the unit number, the price or the area */
    if (qDigits) {
      var d = card.dataset;
      if (idQuery && idQuery.length) return String(d.id) === qDigits;   /* a unit number returns just that unit */
      var nums = [String(d.price || ''), String(d.area || '')];
      if (nums.some(function (n) { return n && n.indexOf(qDigits) === 0; })) return true;
      if (!tokens.length) return false;
    }
    return tokens.every(function (t) {
      return rec.words.some(function (h) {
        if (h === t) return true;
        if (t.length < 3 || h.length < 3) return false;
        return h.indexOf(t) === 0;
      });
    });
  }

  function matches(card) {
    var d = card.dataset;
    if (state.flag && (' ' + (d.flags || '') + ' ').indexOf(' ' + state.flag + ' ') === -1) return false;
    if (state.cat !== 'all' && d.cat !== state.cat) return false;
    if (state.status !== 'all' && d.status !== state.status) return false;
    if (state.pay === 'cash' && d.pay !== '1') return false;
    if (state.pay === 'inst' && d.pay !== '2') return false;
    if (state.beds !== 'all') {
      var b = num(d.beds);
      if (state.beds === '4' ? !(b != null && b >= 4) : b !== Number(state.beds)) return false;
    }
    if (state.baths !== 'all') {
      var ba = num(d.baths);
      if (state.baths === '3' ? !(ba != null && ba >= 3) : ba !== Number(state.baths)) return false;
    }
    if (state.finish !== 'all' && (d.finish || '') !== state.finish) return false;
    if (state.docs === 'yes' && !(d.papers || '').trim()) return false;
    if (state.floor !== 'all') {
      var f = d.floornum === '' ? 'none' : d.floornum;
      if (String(state.floor) !== String(f)) return false;
    }
    if (!inRange(num(d.price), state.pmin, state.pmax)) return false;
    if (!inRange(num(d.area), state.amin, state.amax)) return false;
    if (state.q) {
      var pq = parsed(state.q);
      if (pq.cat && d.cat !== pq.cat) return false;
      if (pq.beds != null && Number(d.beds || 0) !== pq.beds) return false;
      if (pq.pmax != null && !(Number(d.price) > 0 && Number(d.price) <= pq.pmax)) return false;
      if (pq.pmin != null && !(Number(d.price) >= pq.pmin)) return false;
      if (pq.amin != null && !(Number(d.area) >= pq.amin && Number(d.area) <= pq.amax)) return false;
      for (var fi = 0; fi < pq.flags.length; fi++) {
        if ((' ' + (d.flags || '') + ' ').indexOf(' ' + pq.flags[fi] + ' ') === -1) return false;
      }
      if (pq.rest && !searchHit(card, pq.rest)) return false;
    }
    return true;
  }

  function sortCards(list) {
    var s = state.sort;
    var v = function (c, k) { var x = num(c.dataset[k]); return x == null ? null : x; };
    var asc = function (k) { return function (a, b) { var x = v(a, k), y = v(b, k); if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1; return x - y; }; };
    var desc = function (k) { return function (a, b) { var x = v(a, k), y = v(b, k); if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1; return y - x; }; };
    var cmp;
    if (s === 'price-asc') cmp = asc('price');
    else if (s === 'price-desc') cmp = desc('price');
    else if (s === 'area-asc') cmp = asc('area');
    else if (s === 'area-desc') cmp = desc('area');
    else cmp = function (a, b) { return Number(b.dataset.id) - Number(a.dataset.id); };
    /* sold units never lead the listing: they always sink to the bottom, whatever the sort order */
    var group = function (c) { return c.dataset.status === 'sold' ? 1 : 0; };
    return list.sort(function (a, b) { var d = group(a) - group(b); return d !== 0 ? d : cmp(a, b); });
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
      state.cat = b.dataset.tab; markFilterState(); sync(); render();
      var u = $('#units'); if (u) window.scrollTo(0, u.offsetTop - 6);
    });
  });

  /* ---------- history: one step back returns to the full list ---------- */
  var pushedFilterState = false;
  function markFilterState() {
    if (pushedFilterState) return;
    pushedFilterState = true;
    try { history.pushState({ alwFilter: 1 }, '', location.pathname + location.search + '#units'); } catch (e) { }
  }
  function resetForBack() {
    state.cat = state.beds = state.baths = state.floor = state.pay = state.status = 'all';
    state.pmin = state.pmax = state.amin = state.amax = null;
    state.q = '';
    if (el.q) el.q.value = '';
    sync(); render();
  }
  function goToList() {
    var u = $('#units');
    if (u && u.getBoundingClientRect().top < -4) window.scrollTo(0, u.offsetTop - 8);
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
  /* Back behaves normally (Ali, 2026-12-27): no exit toast, no double press.
     If a filter or search is active, one Back clears it and keeps the visitor here. */
  window.addEventListener('popstate', function () {
    pushedFilterState = false;
    if (activeCount() > 0) { resetForBack(); goToList(); }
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
  /* ---------- saved units on this device only ---------- */
  (function initFavorites() {
    var KEY = 'alwFavs';
    var modal = document.getElementById('favModal');
    var body = document.getElementById('favBody');
    var openBtn = document.getElementById('favOpen');
    var countEl = document.getElementById('favCount');
    if (!modal || !body || !openBtn) return;
    var ids = [];
    try { ids = JSON.parse(localStorage.getItem(KEY) || '[]') || []; } catch (e) { ids = []; }
    ids = ids.filter(function (v) { return v != null; }).map(String);
    function save() { try { localStorage.setItem(KEY, JSON.stringify(ids)); } catch (e) { } }
    function cardFor(id) { return document.querySelector('.card[data-id="' + id + '"]'); }
    function sync() {
      if (countEl) countEl.textContent = ids.length;
      $$('.fav-btn[data-fav]').forEach(function (b) {
        var on = ids.indexOf(String(b.dataset.fav)) !== -1;
        b.setAttribute('aria-pressed', String(on));
        b.classList.toggle('on', on);
        if (b.classList.contains('card-fav')) b.textContent = on ? '♥' : '♡';
        if (b.classList.contains('fav-page')) b.textContent = on ? '♥ محفوظة في المفضلة' : '♡ حفظ في المفضلة';
      });
      if (!ids.length) {
        body.innerHTML = '<p class="fav-empty">لا توجد وحدات محفوظة بعد. اضغط ♡ على أي وحدة لحفظها هنا.</p>';
        return;
      }
      body.innerHTML = ids.map(function (id) {
        var c = cardFor(id);
        if (!c) return '';
        var price = c.dataset.price ? '<span class="fav-price">' + Number(c.dataset.price).toLocaleString('en-US') + ' جنيه</span>' : '';
        return '<div class="fav-row"><a href="' + c.dataset.url + '"><b>' + c.dataset.ref + '</b> — ' + c.dataset.title +
          '</a>' + price +
          '<button type="button" class="fav-del" data-fav-del="' + id + '" aria-label="إزالة">✕</button></div>';
      }).join('');
      $$('[data-fav-del]').forEach(function (b) {
        b.addEventListener('click', function () {
          ids = ids.filter(function (x) { return x !== String(b.dataset.favDel); });
          save(); sync();
        });
      });
    }
    $$('.fav-btn[data-fav]').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        var id = String(b.dataset.fav);
        var i = ids.indexOf(id);
        if (i === -1) { ids.push(id); toast('تم حفظ الوحدة في المفضلة'); }
        else { ids.splice(i, 1); }
        save(); sync();
      });
    });
    openBtn.addEventListener('click', function () { sync(); modal.hidden = false; document.body.style.overflow = 'hidden'; });
    $$('[data-fav-close]').forEach(function (b) {
      b.addEventListener('click', function () { modal.hidden = true; document.body.style.overflow = ''; });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !modal.hidden) { modal.hidden = true; document.body.style.overflow = ''; }
    });
    sync();
  })();

  /* ---------- compare up to three units ---------- */
  (function initCompare() {
    var bar = document.getElementById('cmpBar');
    var modal = document.getElementById('cmpModal');
    var body = document.getElementById('cmpBody');
    var countEl = document.getElementById('cmpCount');
    if (!bar || !modal || !body) return;
    var picked = [];
    function cardFor(id) { return document.querySelector('.card[data-id="' + id + '"]'); }
    function sync() {
      countEl.textContent = picked.length;
      bar.hidden = picked.length === 0;
      document.body.classList.toggle('cmp-on', picked.length > 0);
      $$('.cmp-btn').forEach(function (b) {
        var on = picked.indexOf(b.dataset.compare) !== -1;
        b.setAttribute('aria-pressed', String(on));
        b.classList.toggle('on', on);
      });
    }
    $$('.cmp-btn').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        var id = b.dataset.compare;
        var i = picked.indexOf(id);
        if (i !== -1) picked.splice(i, 1);
        else {
          if (picked.length >= 3) { toast('يمكن مقارنة 3 وحدات كحد أقصى'); return; }
          picked.push(id);
        }
        sync();
      });
    });
    function row(label, values) {
      return '<tr><th>' + label + '</th>' + values.map(function (v) { return '<td>' + (v || '') + '</td>'; }).join('') + '</tr>';
    }
    function open() {
      if (!picked.length) return;
      var cards = picked.map(cardFor).filter(Boolean);
      var head = '<tr><th></th>' + cards.map(function (c) {
        return '<td><a href="' + c.dataset.url + '"><b>' + c.dataset.ref + '</b></a><br><span class="cmp-sub">' + c.dataset.title + '</span></td>';
      }).join('') + '</tr>';
      var rows = [
        ['النوع', cards.map(function (c) { return c.dataset.type || ''; })],
        ['المساحة', cards.map(function (c) { return c.dataset.area ? c.dataset.area + ' م²' : ''; })],
        ['غرف النوم', cards.map(function (c) { return c.dataset.beds || ''; })],
        ['الحمامات', cards.map(function (c) { return c.dataset.baths || ''; })],
        ['الدور', cards.map(function (c) { return c.dataset.floorlabel || ''; })],
        ['السعر', cards.map(function (c) {
            return c.dataset.price ? Number(c.dataset.price).toLocaleString('en-US') + ' جنيه' : '';
          })],
        ['التقسيط', cards.map(function (c) { return c.dataset.inst || ''; })],
        ['المستندات', cards.map(function (c) { return c.dataset.papers || ''; })],
        ['التوافر', cards.map(function (c) {
            return c.dataset.status === 'unconfirmed' ? 'التوافر قيد التأكيد' : (c.dataset.status === 'sold' ? 'تم البيع' : 'متاحة');
          })]
      ].filter(function (r) { return r[1].some(function (v) { return v; }); });
      var html = '<table class="cmp-table">' + head
        + rows.map(function (r) { return row(r[0], r[1]); }).join('')
        + '</table>';
      body.innerHTML = html;
      modal.hidden = false;
      awLock.lock();
    }
    function close() {
      if (modal.hidden) return;
      modal.hidden = true;
      awLock.unlock();
    }
    awOverscrollClose(modal, close, { touch: 80, wheel: 240 });
    document.getElementById('cmpOpen').addEventListener('click', open);
    document.getElementById('cmpClear').addEventListener('click', function () { picked = []; sync(); });
    $$('[data-cmp-close]').forEach(function (b) { b.addEventListener('click', close); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    sync();
  })();


  if (el.more) el.more.addEventListener('click', function () { limit += LIMIT; render(false); });

  var sheet = $('#filterSheet');
  function openSheet() { if (sheet) { sheet.classList.add('open'); awLock.lock(); } }
  function closeSheet() { if (!sheet || !sheet.classList.contains('open')) return; sheet.classList.remove('open'); awLock.unlock(); }
  awOverscrollClose(sheet, closeSheet, { touch: 80, wheel: 240 });
  var fb = $('#filterBtn'); if (fb) fb.addEventListener('click', openSheet);
  $$('[data-close-sheet]').forEach(function (b) { b.addEventListener('click', closeSheet); });
  var apply = $('#applyFilters');
  if (apply) apply.addEventListener('click', function () { closeSheet(); var u = $('#units'); if (u) u.scrollIntoView({ behavior: 'smooth' }); });
  function clearFilters() {
    state.cat = state.beds = state.floor = state.pay = state.status = 'all';
    state.flag = null;
    state.pmin = state.pmax = state.amin = state.amax = null;
    sync(); render();
  }
  function resetAll() {
    clearFilters();
    state.q = '';
    state.sort = 'new';
    if (el.q) el.q.value = '';
    if (el.sort) el.sort.value = 'new';
    sync(); render();
  }
  /* quick chips: one flag at a time, tap again to clear */
  var chipBtns = $$('.chip-btn');
  function syncChips() {
    chipBtns.forEach(function (b) {
      var on = b.dataset.flag === state.flag;
      b.setAttribute('aria-pressed', String(on));
      b.classList.toggle('on', on);
    });
  }
  chipBtns.forEach(function (b) {
    b.addEventListener('click', function () {
      state.flag = (state.flag === b.dataset.flag) ? null : b.dataset.flag;
      syncChips(); render();
    });
  });
  /* «اطلب وحدتك»: the WhatsApp message follows whatever the visitor is filtering for */
  function syncParsed() {
    var box = document.getElementById('qParse');
    if (!box) return;
    var p = state.q ? parsed(state.q) : null;
    if (!p || !p.bits.length) { box.hidden = true; box.textContent = ''; return; }
    box.hidden = false;
    box.textContent = 'فهمنا البحث: ' + p.bits.join(' · ');
  }

  function syncRequest() {
    var btn = document.getElementById('reqBtn');
    if (!btn) return;
    var bits = [];
    if (state.cat !== 'all' && LABELS.cat[state.cat]) bits.push('النوع: ' + LABELS.cat[state.cat]);
    if (state.beds !== 'all' && LABELS.beds[state.beds]) bits.push('الغرف: ' + LABELS.beds[state.beds]);
    if (state.pmin || state.pmax) bits.push('الميزانية: ' + (state.pmin ? Number(state.pmin).toLocaleString('en-US') : '—') + ' إلى ' + (state.pmax ? Number(state.pmax).toLocaleString('en-US') : '—') + ' جنيه');
    if (state.amin || state.amax) bits.push('المساحة: ' + (state.amin || '—') + ' إلى ' + (state.amax || '—') + ' م²');
    if (state.flag) {
      var chip = chipBtns.filter(function (b) { return b.dataset.flag === state.flag; })[0];
      if (chip) bits.push('المطلوب: ' + chip.textContent.replace(/[0-9٠-٩]+/g, '').trim());
    }
    var msg = 'السلام عليكم، عايز أطلب وحدة في شاطئ النخيل.' + (bits.length ? ' ' + bits.join('، ') + '.' : '');
    btn.href = 'https://wa.me/201068914209?text=' + encodeURIComponent(msg);
  }

  /* ---------- «نبّهني بالجديد» (Bayut stage 4): saved-search alert as a WhatsApp link ----------
     Same filter state the «اطلب وحدتك» link already uses. The row stays hidden until at least one
     filter (type, rooms, budget, area, quick chip or search) is active, so the link never sends
     an empty message. No backend: the message is the saved search. */
  function alertBits() {
    var bits = [];
    if (state.cat !== 'all' && LABELS.cat[state.cat]) bits.push('النوع: ' + LABELS.cat[state.cat]);
    if (state.beds !== 'all' && LABELS.beds[state.beds]) bits.push('الغرف: ' + LABELS.beds[state.beds]);
    if (state.pmin != null || state.pmax != null) {
      bits.push('الميزانية: ' + (state.pmin != null ? Number(state.pmin).toLocaleString('en-US') : 'بدون حد أدنى') +
        ' إلى ' + (state.pmax != null ? Number(state.pmax).toLocaleString('en-US') : 'بدون حد أقصى') + ' جنيه');
    }
    if (state.amin != null || state.amax != null) {
      bits.push('المساحة: ' + (state.amin != null ? state.amin : 'بدون حد أدنى') +
        ' إلى ' + (state.amax != null ? state.amax : 'بدون حد أقصى') + ' م²');
    }
    if (state.flag) {
      var chip = chipBtns.filter(function (b) { return b.dataset.flag === state.flag; })[0];
      if (chip) bits.push('المطلوب: ' + chip.textContent.replace(/[0-9٠-٩]+/g, '').trim());
    }
    if (state.q) {
      /* a sentence search already means real filters: send the interpreted version */
      var pq = parsed(state.q);
      bits.push('بحث: ' + (pq && pq.bits.length ? pq.bits.join(' · ') : state.q));
    }
    return bits;
  }
  function syncAlert() {
    var row = document.getElementById('alertRow');
    var btn = document.getElementById('alertBtn');
    if (!row || !btn) return;
    var bits = alertBits();
    if (!bits.length) {
      row.hidden = true;
      btn.setAttribute('href', 'https://wa.me/201068914209');
      return;
    }
    var msg = 'السلام عليكم، عايز أبلغوني أول ما تنزل وحدات جديدة بنفس المواصفات دي في شاطئ النخيل: ' +
      bits.join('، ') + '.';
    btn.href = 'https://wa.me/201068914209?text=' + encodeURIComponent(msg);
    row.hidden = false;
  }
  var _render = render;
  render = function (a) { _render(a); syncChips(); syncRequest(); syncParsed(); syncAlert(); };
  syncChips(); syncRequest(); syncAlert();
  ['clearFilters', 'clearFiltersTop'].forEach(function (id) {
    var b = document.getElementById(id);
    if (b) b.addEventListener('click', function () { clearFilters(); });
  });
  ['resetAll', 'resetAllTop'].forEach(function (id) {
    var b = document.getElementById(id);
    if (b) b.addEventListener('click', function () { resetAll(); });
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
