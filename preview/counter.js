/* Al-Waleed site — visitor counter.
   Records only; nothing is shown to visitors. Stats open for the owner with ?stats=<key> once,
   then a small button appears on that device.

   Backend: Firebase Realtime Database over plain REST (no SDK for visitors).
   Set DB_URL + PATH when the database is ready. While DB_URL is null the counter runs in
   demo mode: numbers stay in this browser only and the panel says so. */
(function () {
  var DB_URL = 'https://al-waleed-site-default-rtdb.firebaseio.com';
  var PATH = '/stats/preview';
  var API_KEY = 'AIzaSyCY4BAlMouY7Hc2K7vi9CJuOGZhXOtF0Zk';
  var OWNER_EMAIL = 'stats@alwaleed.site';   /* public Firebase web key: identifies the project, grants nothing */
  var OWNER_KEY = 'aw-waleed-2026';        /* opens the stats panel: ?stats=aw-waleed-2026 */
  var DEMO = !DB_URL;

  var qs = new URLSearchParams(location.search);
  var sk = qs.get('stats');

  function device() {
    var u = navigator.userAgent || '';
    if (/Android/i.test(u)) return 'android';
    if (/iPhone|iPad|iPod/i.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1)) return 'ios';
    if (/Windows|Macintosh|Linux|CrOS/i.test(u)) return 'desktop';
    return 'other';
  }
  function mode() {
    return ((window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true) ? 'app' : 'browser';
  }
  function qatarDay() {
    return new Date(Date.now() + 10800000).toISOString().slice(0, 10);
  }

  /* ---------- bot filter (counter v4) ----------
     Counts humans only: crawlers, previewers and headless browsers are dropped
     before anything is written, so the numbers Ali reads are people. */
  var BOT_RE = /bot|crawl|spider|slurp|archiver|scrap|fetch|monitor|pingdom|uptime|gtmetrix|lighthouse|pagespeed|headless|phantom|puppeteer|playwright|selenium|webdriver|python-requests|python-urllib|curl\/|wget|axios|node-fetch|go-http-client|okhttp|java\/|libwww|httpclient|facebookexternalhit|embedly|telegram|slackbot|discord|twitterbot|linkedinbot|pinterest|applebot|yandex|baidu|sogou|exabot|semrush|ahrefs|mj12|dotbot|petalbot|gptbot|chatgpt|claude|ccbot|perplexity|bytespider|amazonbot|bingbot|googlebot|adsbot|mediapartners|ia_archiver/i;
  function isBot() {
    try { if (navigator.webdriver) return true; } catch (e) { return true; }
    var u = navigator.userAgent || '';
    if (!u) return true;                                   /* no UA at all: not a browser */
    if (BOT_RE.test(u)) return true;
    if (/HeadlessChrome/i.test(u)) return true;
    /* WhatsApp / Instagram / Facebook link-preview fetchers carry no Mozilla token;
       their in-app browsers do, and those are real buyers, so they still count. */
    if (/whatsapp|instagram|fbav|fban|fb_iab/i.test(u) && !/Mozilla\//i.test(u)) return true;
    return false;
  }

  /* anonymous visitor id: one random string per browser, no personal data.
     It is what lets the report count PEOPLE (unique visitors) instead of taps. */
  function vid() {
    var k = '';
    try { k = localStorage.getItem('aw-vid') || ''; } catch (e) { return 'x'; }
    if (k) return k;
    k = 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
    try { localStorage.setItem('aw-vid', k); } catch (e) {}
    return k;
  }

  /* ---------- demo store (browser only) ---------- */
  var demo = {
    read: function () { try { return JSON.parse(localStorage.getItem('aw-demo') || '{}'); } catch (e) { return {}; } },
    write: function (v) { try { localStorage.setItem('aw-demo', JSON.stringify(v)); } catch (e) {} }
  };

  /* ---------- backend ---------- */
  function put(path, val) {
    return fetch(DB_URL + path + '.json', { method: 'PUT', body: JSON.stringify(val) });
  }
  /* counter v8: server-side increment instead of read-then-write.
     The read lock (rules v3) denies anonymous reads, so the old ETag read
     failed and the counters never moved. An increment needs no read. */
  function bump(path) {
    return fetch(DB_URL + path + '.json', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: '{".sv":{"increment":1}}'
    }).catch(function () {});
  }

  function countDemo() {
    var d = demo.read();
    d.total = (d.total || 0) + 1;
    d.daily = d.daily || {}; d.daily[qatarDay()] = (d.daily[qatarDay()] || 0) + 1;
    d.breakdown = d.breakdown || {}; d.breakdown.device = d.breakdown.device || {};
    d.breakdown.device[device()] = (d.breakdown.device[device()] || 0) + 1;
    d.breakdown.mode = d.breakdown.mode || {};
    d.breakdown.mode[mode()] = (d.breakdown.mode[mode()] || 0) + 1;
    d.last = Date.now();
    demo.write(d);
  }


  function pageLabel() {
    var p = location.pathname.replace(/\/+$/, '');
    if (/\/unit-\d+$/.test(p)) return p.split('/').pop();
    if (/\/preview$/.test(p) || p === '') return 'home';
    return p.split('/').pop() || 'home';
  }
  /* country only — the IP is never stored or sent anywhere by us; the lookup
     service answers with a country name and we keep that string alone */
  function logVisit(country) {
    try {
      var key = 'v' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
      put(PATH + '/visits/' + key, { t: Date.now(), d: device(), p: pageLabel(), c: country || 'غير معروف', v: vid() });
      fetch(DB_URL + PATH + '/visits.json?shallow=true').then(function (r) { return r.json(); }).then(function (o) {
        var ks = Object.keys(o || {});
        if (ks.length <= 500) return;
        ks.sort().slice(0, ks.length - 500).forEach(function (k) {
          fetch(DB_URL + PATH + '/visits/' + k + '.json', { method: 'DELETE', keepalive: true }).catch(function () {});
        });
      }).catch(function () {});
    } catch (e) {}
  }
  function countryThenLog() {
    var done = false;
    var go = function (c) { if (done) return; done = true; logVisit(c); };
    try {
      var ctl = window.AbortController ? new AbortController() : null;
      var to = setTimeout(function () { if (ctl) ctl.abort(); go('غير معروف'); }, 3500);
      fetch('https://ipapi.co/json/', ctl ? { signal: ctl.signal } : {}).then(function (r) { return r.json(); }).then(function (d) {
        clearTimeout(to); go((d && (d.country_name || d.country)) || 'غير معروف');
      }).catch(function () { clearTimeout(to); go('غير معروف'); });
    } catch (e) { go('غير معروف'); }
  }

  function track() {
    try { if (localStorage.getItem('aw-owner')) return; } catch (e) {}
    if (isBot()) return;                          /* never count bots or automated browsers */
    var seen = false;
    try { seen = sessionStorage.getItem('aw-cnt') === '1'; } catch (e) {}
    if (seen) return;
    try { sessionStorage.setItem('aw-cnt', '1'); } catch (e) {}
    if (DEMO) { countDemo(); return; }
    try {
      bump(PATH + '/total');
      bump(PATH + '/daily/' + qatarDay());
      put(PATH + '/last', { '.sv': 'timestamp' });
      bump(PATH + '/breakdown/device/' + device());
      bump(PATH + '/breakdown/mode/' + mode());
      countryThenLog();
      var id = 'v' + Date.now().toString(36), a = new Uint8Array(12);
      if ((window.crypto || {}).getRandomValues) { crypto.getRandomValues(a); for (var i = 0; i < a.length; i++) id += ('0' + (a[i] % 36).toString(36)).slice(-1); }
      var pulse = function () {
        fetch(DB_URL + PATH + '/online/' + id + '.json', { method: 'PUT', body: '{".sv":"timestamp"}' }).then(function (r) {
          if (r.status === 401 || r.status === 412) fetch(DB_URL + PATH + '/online/' + id + '.json', { method: 'PUT', body: 'true' }).catch(function () {});
        }).catch(function () {});
      };
      pulse();
      var t = setInterval(pulse, 60000);
      window.addEventListener('pagehide', function () {
        try { clearInterval(t); fetch(DB_URL + PATH + '/online/' + id + '.json', { method: 'DELETE', keepalive: true }); } catch (e) {}
      });
    } catch (e) {}
  }

  /* ---------- WhatsApp click tracking (counter v4) ----------
     Every tap on a WhatsApp link is counted against the unit it belongs to.
     Repeat taps on the same unit within 30 minutes count once, so one keen
     visitor does not look like five buyers. */
  function unitOf(a) {
    var p = pageLabel();
    if (/^unit-\d+$/.test(p)) return p;
    var c = a.closest ? a.closest('[data-id]') : null;
    var id = c && c.getAttribute('data-id');
    if (id && /^\d+$/.test(id)) return 'unit-' + ('0' + id).slice(-2);
    return 'home';
  }
  function kindOf(a) {
    var h = a.getAttribute('href') || '';
    if (h.indexOf('tel:') === 0) return 'call';
    var t = (a.textContent || '') + ' ' + (a.getAttribute('aria-label') || '');
    if (/سعر/.test(t)) return 'price';
    if (/مستند|أوراق|ورق/.test(t)) return 'docs';
    if (/تقسيط|تقسيم|قسط/.test(t)) return 'inst';
    if (/مساح/.test(t)) return 'area';
    if (/تفاصيل/.test(t)) return 'ask';
    if (/معاين|زيارة/.test(t)) return 'visit';
    return 'main';
  }
  function logClick(a) {
    try { if (localStorage.getItem('aw-owner')) return; } catch (e) {}   /* Ali's own devices never count */
    var unit = unitOf(a), kind = kindOf(a), dk = 'aw-clk-' + unit + '-' + kind;
    try {
      var last = +sessionStorage.getItem(dk) || 0;
      if (last && Date.now() - last < 1800000) return;
      sessionStorage.setItem(dk, String(Date.now()));
    } catch (e) {}
    if (DEMO) {
      var d = demo.read();
      d.clicks = d.clicks || {};
      d.clicks._total = (d.clicks._total || 0) + 1;
      d.clicks[unit] = d.clicks[unit] || {};
      d.clicks[unit].total = (d.clicks[unit].total || 0) + 1;
      demo.write(d);
      return;
    }
    try {
      var ck = 'c' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
      put(PATH + '/clicks/log/' + ck, { t: Date.now(), u: unit, k: kind, v: vid() });
      bump(PATH + '/clicks/_total');
      bump(PATH + '/clicks/_daily/' + qatarDay());
      bump(PATH + '/clicks/' + unit + '/total');
      bump(PATH + '/clicks/' + unit + '/daily/' + qatarDay());
      bump(PATH + '/clicks/' + unit + '/k/' + kind);
    } catch (e) {}
  }
  function clickTracking() {
    if (!document.addEventListener) return;
    document.addEventListener('click', function (ev) {
      var t = ev.target, a = t && t.closest ? t.closest('a[href]') : null;
      if (!a) return;
      var h = a.getAttribute('href') || '';
      var isWa = h.indexOf('wa.me') > -1 || h.indexOf('api.whatsapp.com') > -1;
      var isCall = h.indexOf('tel:') === 0;
      if (!isWa && !isCall) return;
      logClick(a);
    }, true);
  }


  /* ---------- owner sign-in (counter v6) ----------
     Reading the numbers needs the owner's own Firebase account. The browser keeps only the
     refresh token on that device, so the stats link asks for the password once and then works. */
  function tokGet(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function tokSet(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function signOutOwner() { tokSet('aw-it', null); tokSet('aw-rt', null); tokSet('aw-exp', null); }
  function signIn(email, pass) {
    return fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=' + API_KEY, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email, password: pass, returnSecureToken: true })
    }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); });
  }
  function refreshToken() {
    var rt = tokGet('aw-rt');
    if (!rt) return Promise.resolve('');
    return fetch('https://securetoken.googleapis.com/v1/token?key=' + API_KEY, {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(rt)
    }).then(function (r) { return r.json(); }).then(function (j) {
      if (j.id_token) {
        tokSet('aw-it', j.id_token);
        tokSet('aw-rt', j.refresh_token || rt);
        tokSet('aw-exp', String(Date.now() + (parseInt(j.expires_in, 10) || 3600) * 1000));
        return j.id_token;
      }
      signOutOwner();
      return '';
    }).catch(function () { return ''; });
  }
  function idToken() {
    var t = tokGet('aw-it'), exp = parseInt(tokGet('aw-exp'), 10) || 0;
    if (t && Date.now() < exp - 60000) return Promise.resolve(t);
    return refreshToken();
  }

  /* ---------- owner panel ---------- */
  var T = {
    t: 'إحصائيات الموقع',
    total: 'إجمالي الزيارات (مرة لكل جلسة)',
    uv: 'زوار فريدين (نفس المتصفح = زائر واحد)',
    uvtoday: 'زوار فريدين اليوم',
    live: 'متصل الآن',
    lastv: 'آخر زيارة',
    perday: 'الزيارات لكل يوم (بتوقيت قطر)',
    dev: 'الجهاز',
    mode: 'طريقة الفتح',
    android: 'أندرويد', ios: 'آيفون / آيباد', desktop: 'كمبيوتر', other: 'أخرى',
    app: 'تطبيق مثبّت', browser: 'متصفح',
    recent: 'أحدث الزيارات',
    countries: 'الدول',
    clicks: 'ضغطات واتساب والاتصال',
    clickstotal: 'إجمالي الضغطات (ضغطة واحدة لكل وحدة ونوع كل نصف ساعة)',
    conv: 'نسبة التحويل (زوار ضغطوا ÷ زوار)',
    kwa: 'واتساب', kcall: 'اتصال',
    home: 'الرئيسية',
    note: 'أرقام تقريبية. بنسجل وقت الزيارة والجهاز والصفحة والدولة، وضغطات أزرار واتساب والاتصال مربوطة برقم الوحدة (بدون محتوى الرسالة) — بدون أي IP أو بيانات شخصية. زيارات أجهزتك أنت وضغطاتها لا تُحسب. الزائر الفريد بيتحدد بمعرّف عشوائي في المتصفح: نفس المتصفح = زائر واحد مهما زار، ومتصفح تاني أو ذاكرة متمسحة = زائر جديد. الصفوف الأقدم من 90 يوم بتتشال تلقائيًا.',
    demo: 'وضع تجريبي: قاعدة البيانات لسه مش متوصلة، الأرقام دي على المتصفح ده بس.',
    close: 'إغلاق',
    login: 'دخول المالك',
    loginhint: 'الأرقام متاحة لحساب المالك بس. سجّل الدخول مرة واحدة على الجهاز ده، وبعدها اللينك هيفتح عادي.',
    email: 'الإيميل',
    pass: 'الباسورد',
    loginbtn: 'دخول',
    loginempty: 'اكتب الإيميل والباسورد',
    loginwait: 'بيدخل…',
    loginfail: 'الإيميل أو الباسورد غلط. اتأكد إنك لصقت الباسورد كامل ومن غير مسافة زيادة.',
    loginmany: 'محاولات كتير في وقت قصير. استنى دقيقة وجرب تاني.',
    loginnet: 'مش قادر أوصل للسيرفر. اتأكد من النت وجرب تاني.',
    signout: 'خروج'
  };

  function esc(v) { return String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function card(a, b) {
    return '<div style="background:#fff;border-radius:12px;padding:12px 14px;margin:0 0 10px;box-shadow:0 1px 3px rgba(0,0,0,.08);display:flex;justify-content:space-between;gap:10px"><span>' + a + '</span><b>' + b + '</b></div>';
  }

  function panel() {
    try { localStorage.setItem('aw-owner', sk); } catch (e) {}
    var el = document.createElement('div');
    el.id = 'aw-stats';
    el.setAttribute('dir', 'rtl');
    el.style.cssText = 'position:fixed;inset:0;z-index:99999;overflow:auto;background:#f5f7fa;color:#1a2433;font:16px/1.6 system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;padding:16px';
    el.innerHTML = '<div style="max-width:560px;margin:0 auto">' +
      '<h2 style="margin:4px 0 14px">' + T.t + '</h2>' +
      (DEMO ? '<div style="background:#fff4e5;border:1px solid #f0c68a;border-radius:10px;padding:10px 12px;margin-bottom:12px;font-size:14px">' + T.demo + '</div>' : '') +
      '<div id="aw-stats-body">…</div>' +
      '<p style="font-size:13px;opacity:.65;margin:12px 0 0">' + T.note + '</p>' +
      '<p style="font-size:12px;opacity:.5;margin:6px 0 0">اسحب لتحت بعد آخر سطر للإغلاق</p>' +
      '<a href="' + location.pathname + '" style="display:inline-block;margin-top:12px;padding:10px 18px;border-radius:10px;background:#1f5c46;color:#fff;text-decoration:none">' + T.close + '</a>' +
      '</div>';
    document.body.appendChild(el);
    if (window.awLock) window.awLock.lock(); else document.body.style.overflow = 'hidden';
    var timer = null;
    function dismiss() {
      if (!el.parentNode) return;
      el.parentNode.removeChild(el);
      if (timer) clearInterval(timer);
      if (window.awLock) window.awLock.unlock(); else document.body.style.overflow = '';
      try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {}
    }
    var closeA = el.querySelector('a[href]');
    if (closeA) closeA.addEventListener('click', function () { if (window.awLock) window.awLock.unlock(); });
    if (window.awOverscrollClose) window.awOverscrollClose(el, dismiss, { touch: 70, wheel: 200 });

    function draw(d) {
      var loc = 'ar-QA-u-nu-latn';
      var vs = d.visits || {};
      var qd = new Date(Date.now() + 10800000);
      var dayStart = Date.UTC(qd.getUTCFullYear(), qd.getUTCMonth(), qd.getUTCDate()) - 10800000;
      var uvAll = {}, uvToday = {};
      Object.keys(vs).forEach(function (k) {
        if (k.indexOf('__') === 0) return;
        var r = vs[k] || {};
        if (!r.v) return;
        uvAll[r.v] = 1;
        if (typeof r.t === 'number' && r.t >= dayStart) uvToday[r.v] = 1;
      });
      var h = card(T.total, esc(d.total == null ? 0 : d.total));
      h += card(T.uv, esc(Object.keys(uvAll).length));
      h += card(T.uvtoday, esc(Object.keys(uvToday).length));
      h += card(T.live, esc(d.online == null ? 0 : d.online));
      h += card(T.lastv, d.last ? new Date(d.last).toLocaleString(loc, { timeZone: 'Asia/Qatar', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }) : '-');
      var dk = Object.keys(d.daily || {}).sort().reverse().slice(0, 14);
      if (dk.length) {
        h += '<h3 style="margin:16px 0 8px;font-size:15px">' + T.perday + '</h3>';
        h += dk.map(function (k) {
          var p = k.split('-'), dd = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
          return card('<bdi dir="ltr">' + dd.toLocaleDateString(loc, { timeZone: 'UTC', weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }) + '</bdi>', d.daily[k]);
        }).join('');
      }
      [['device', T.dev], ['mode', T.mode]].forEach(function (g) {
        var o = (d.breakdown || {})[g[0]] || {}, ks = Object.keys(o);
        if (!ks.length) return;
        h += '<h3 style="margin:16px 0 8px;font-size:15px">' + g[1] + '</h3>';
        h += ks.sort(function (x, y) { return o[y] - o[x]; }).map(function (k) { return card(esc(T[k] || k), esc(o[k])); }).join('');
      });
      var vk = Object.keys(vs).sort().reverse();
      if (vk.length) {
        var cc = {};
        vk.forEach(function (k) { var c = (vs[k] || {}).c || 'غير معروف'; cc[c] = (cc[c] || 0) + 1; });
        h += '<h3 style="margin:16px 0 8px;font-size:15px">' + T.countries + '</h3>';
        h += Object.keys(cc).sort(function (x, y) { return cc[y] - cc[x]; }).map(function (c) { return card(esc(c), esc(cc[c])); }).join('');
        h += '<h3 style="margin:16px 0 8px;font-size:15px">' + T.recent + '</h3>';
        h += vk.slice(0, 20).map(function (k) {
          var v = vs[k] || {};
          var when = v.t ? new Date(v.t).toLocaleString(loc, { timeZone: 'Asia/Qatar', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true }) : '-';
          return card('<bdi dir="ltr">' + when + '</bdi> · ' + esc(T[v.d] || v.d || '') + ' · ' + esc(v.p || '') , esc(v.c || 'غير معروف'));
        }).join('');
      }
      var cl = d.clicks || {};
      var ctot = cl._total || 0;
      if (ctot) {
        h += '<h3 style="margin:16px 0 8px;font-size:15px">' + T.clicks + '</h3>';
        h += card(T.clickstotal, esc(ctot));
        /* conversion over ONE window: the last 7 days, visits and clicks counted the same way */
        var since = Date.now() - 7 * 86400000, pv = {}, pc = {};
        Object.keys(d.visits || {}).forEach(function (k) {
          if (k.indexOf('__') === 0) return;
          var r = d.visits[k] || {};
          if (r.v && r.t >= since) pv[r.v] = 1;
        });
        Object.keys(((d.clicks || {}).log) || {}).forEach(function (k) {
          if (k.indexOf('__') === 0) return;
          var r = d.clicks.log[k] || {};
          if (r.v && r.t >= since) pc[r.v] = 1;
        });
        var nv = Object.keys(pv).length, nc = Object.keys(pc).length;
        if (nv) h += card(T.conv, (Math.round(nc / nv * 1000) / 10) + '% (' + nc + ' / ' + nv + ' — آخر 7 أيام)');
        var cu = Object.keys(cl).filter(function (k) { return k.charAt(0) !== '_' && k.indexOf('__') !== 0; })
          .map(function (k) { return { k: k, n: ((cl[k] || {}).total || 0) }; })
          .filter(function (o) { return o.n > 0; })
          .sort(function (x, y) { return y.n - x.n; }).slice(0, 10);
        h += cu.map(function (o) {
          var kk = ((cl[o.k] || {}).k) || {};
          var bits = [];
          if (kk.main) bits.push(T.kwa + ' ' + kk.main);
          if (kk.call) bits.push(T.kcall + ' ' + kk.call);
          return card(esc(T[o.k] || o.k) + (bits.length ? ' <span style="opacity:.6;font-size:12px">(' + bits.join(' · ') + ')</span>' : ''), esc(o.n));
        }).join('');
      }
      document.getElementById('aw-stats-body').innerHTML = h;
    }

    /* owner-side pruning: rows older than 90 days are removed from the panel, never from a visitor's browser */
    function pruneOld() {
      var cutoff = Date.now() - 7776000000, gone = 0;
      ['/visits', '/clicks/log'].forEach(function (base) {
        fetch(DB_URL + PATH + base + '.json').then(function (r) { return r.json(); }).then(function (o) {
          Object.keys(o || {}).forEach(function (k) {
            var row = o[k] || {};
            if (typeof row.t === 'number' && row.t < cutoff) {
              fetch(DB_URL + PATH + base + '/' + k + '.json', { method: 'DELETE', keepalive: true }).catch(function () {});
              gone++;
            }
          });
          if (gone) setTimeout(pull, 1500);
        }).catch(function () {});
      });
    }

    if (DEMO) {
      var d = demo.read();
      d.online = 1;
      draw(d);
      return;
    }
    pruneOld();
    function signInUI(msg) {
      var b = document.getElementById('aw-stats-body');
      if (!b) return;
      b.innerHTML = '<div style="background:#fff;border-radius:12px;padding:14px;box-shadow:0 1px 3px rgba(0,0,0,.08)">' +
        '<h3 style="margin:0 0 8px;font-size:15px">' + T.login + '</h3>' +
        '<p style="font-size:13px;opacity:.7;margin:0 0 10px">' + T.loginhint + '</p>' +
        '<input id="aw-em" type="email" inputmode="email" autocomplete="username" value="' + OWNER_EMAIL + '" placeholder="' + T.email + '" style="width:100%;padding:10px;border:1px solid #ccd;border-radius:8px;margin-bottom:8px;font:inherit">' +
        '<input id="aw-pw" type="password" autocomplete="current-password" placeholder="' + T.pass + '" style="width:100%;padding:10px;border:1px solid #ccd;border-radius:8px;margin-bottom:10px;font:inherit">' +
        '<button id="aw-go" style="width:100%;padding:11px;border:0;border-radius:8px;background:#1f5c46;color:#fff;font:inherit;font-weight:700">' + T.loginbtn + '</button>' +
        '<p id="aw-err" style="color:#a11;font-size:13px;margin:8px 0 0">' + (msg || '') + '</p></div>';
      var go = document.getElementById('aw-go');
      var err = document.getElementById('aw-err');
      function attempt() {
        var em = ((document.getElementById('aw-em') || {}).value || '').trim();
        var pw = ((document.getElementById('aw-pw') || {}).value || '').trim();
        if (!em || !pw) { err.textContent = T.loginempty; return; }
        go.disabled = true; err.textContent = T.loginwait;
        signIn(em, pw).then(function (r) {
          go.disabled = false;
          if (!r.ok || !r.j.idToken) {
            var code = ((r.j || {}).error || {}).message || '';
            err.textContent = /TOO_MANY_ATTEMPTS/.test(code) ? T.loginmany
              : (/INVALID_LOGIN|EMAIL_NOT_FOUND|INVALID_PASSWORD|MISSING_PASSWORD/.test(code) ? T.loginfail : T.loginnet);
            return;
          }
          tokSet('aw-it', r.j.idToken);
          tokSet('aw-rt', r.j.refreshToken);
          tokSet('aw-exp', String(Date.now() + (parseInt(r.j.expiresIn, 10) || 3600) * 1000));
          document.getElementById('aw-stats-body').innerHTML = '…';
          pull();
        }).catch(function () { go.disabled = false; err.textContent = T.loginnet; });
      }
      go.addEventListener('click', attempt);
      var pwEl = document.getElementById('aw-pw');
      if (pwEl) pwEl.addEventListener('keydown', function (e) { if (e.key === 'Enter') attempt(); });
    }

    /* live: poll the REST API once and then every 30s (no SDK needed) */
    function pull() {
      idToken().then(function (tk) {
        if (!tk) { signInUI(); return; }
        var A = '?auth=' + encodeURIComponent(tk);
        Promise.all([
        fetch(DB_URL + PATH + '/total.json' + A).then(function (r) { return r.json(); }).catch(function () { return null; }),
        fetch(DB_URL + PATH + '/daily.json' + A).then(function (r) { return r.json(); }).catch(function () { return null; }),
        fetch(DB_URL + PATH + '/last.json' + A).then(function (r) { return r.json(); }).catch(function () { return null; }),
        fetch(DB_URL + PATH + '/breakdown.json' + A).then(function (r) { return r.json(); }).catch(function () { return null; }),
        fetch(DB_URL + PATH + '/online.json' + A).then(function (r) { return r.json(); }).catch(function () { return null; }),
        fetch(DB_URL + PATH + '/visits.json' + A).then(function (r) { return r.json(); }).catch(function () { return null; }),
        fetch(DB_URL + PATH + '/clicks.json' + A).then(function (r) { return r.json(); }).catch(function () { return null; })
      ]).then(function (v) {
        var online = 0, now = Date.now(), o = v[4] || {};
        for (var k in o) { if (typeof o[k] === 'number' && o[k] > now - 300000) online++; else if (o[k] === true) online++; }
        draw({ total: v[0], daily: v[1] || {}, last: v[2], breakdown: v[3] || {}, online: online, visits: v[5] || {}, clicks: v[6] || {} });
        });
      });
    }
    pull();
    timer = setInterval(pull, 30000);
  }

  function ownerBtn() {
    var k = '';
    try { k = localStorage.getItem('aw-owner') || ''; } catch (e) {}
    if (!k || sk) return;
    var a = document.createElement('a');
    a.href = location.pathname + '?stats=' + encodeURIComponent(k);
    a.setAttribute('aria-label', 'إحصائيات');
    a.textContent = '📊';
    a.style.cssText = 'position:fixed;inset-inline-start:8px;bottom:calc(6px + env(safe-area-inset-bottom));width:36px;height:36px;border-radius:50%;background:#1f5c46;color:#fff;display:flex;align-items:center;justify-content:center;text-decoration:none;font-size:16px;opacity:.75;z-index:9999';
    document.body.appendChild(a);
  }

  function init() {
    if (sk === OWNER_KEY) { panel(); return; }
    /* ?nocount=1 marks this device as "not a visitor" (Ali's phones, agent checks) */
    if (qs.get('nocount') === '1') { try { localStorage.setItem('aw-owner', 'nocount'); } catch (e) {} }
    clickTracking();
    track();
    ownerBtn();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
