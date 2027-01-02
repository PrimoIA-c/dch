/* Degen Clubhouse: site search, calculator filter and reading progress. No dependency. */
(function () {
  'use strict';
  var doc = document, html = doc.documentElement, root = html.getAttribute('data-root') || '/', file = html.hasAttribute('data-preview');
  function href(path) { var parts = path.split('#'), p = parts[0]; return root + p.replace(/^\//, '') + (file && /\/$/.test(p) || file && p === '/' ? 'index.html' : '') + (parts[1] ? '#' + parts[1] : ''); }

  // ---- header: a solid backing once the page scrolls, so text never shows through ----
  var top = doc.querySelector('.top');
  if (top) { var stick = function () { top.classList.toggle('stuck', window.scrollY > 8); }; addEventListener('scroll', stick, { passive: true }); stick();
    var burger = top.querySelector('[data-burger]'), more = top.querySelector('.nav-more');
    var menu = function (on) { top.classList.toggle('open', on); burger.setAttribute('aria-expanded', on ? 'true' : 'false'); };
    // on a phone the rooms stay folded under "Calculators" until asked for
    var foldBtn = top.querySelector('[data-fold]'); foldBtn.addEventListener('click', function () { foldBtn.setAttribute('aria-expanded', more.classList.toggle('unfold') ? 'true' : 'false'); });
    burger.addEventListener('click', function () { menu(!top.classList.contains('open')); });
    top.querySelector('.nav').addEventListener('click', function (e) { if (e.target.closest('a')) { menu(false); if (doc.activeElement) doc.activeElement.blur(); } });
    // Escape closes the panel; it opens again once the pointer or the focus has left it
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') { menu(false); more.classList.add('shut'); } });
    ['mouseleave', 'focusout'].forEach(function (k) { more.addEventListener(k, function () { more.classList.remove('shut'); }); }); }

  // ---- language menu: closes with Escape or a click elsewhere ----
  var langs = doc.querySelector('.langs');
  if (langs) { doc.addEventListener('click', function (e) { if (!langs.contains(e.target)) langs.open = false; });
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape' && langs.open) { var back = langs.contains(doc.activeElement); langs.open = false; if (back) langs.querySelector('summary').focus(); } }); }

  // ---- the club of the logo falls asleep after 40 seconds without a move, and wakes at the first one ----
  if (top) { var REST = 40000, last = Date.now(), wake = function () { last = Date.now(); if (html.classList.contains('idle')) { html.classList.remove('idle'); doze(REST); } };
    var doze = function (ms) { setTimeout(function () { var left = REST - (Date.now() - last); if (left > 0) doze(left); else html.classList.add('idle'); }, ms); };
    ['pointermove', 'pointerdown', 'keydown', 'scroll', 'touchstart'].forEach(function (k) { addEventListener(k, wake, { passive: true }); }); doze(REST); }

  // ---- the demos that have no page of their own (docs/49): read once, when the list, the search or a game asks for them ----
  var demos = null, asking = null;
  window.dcCatalog = function (done) {
    if (demos) return done(demos); if (asking) return asking.push(done); asking = [done];
    var end = function (l) { var all = asking; demos = l; asking = null; all.forEach(function (f) { f(l); }); }, home = html.lang === 'fr' ? '/' : root;
    fetch(home + 'assets/catalog.json').then(function (r) { if (!r.ok) throw r; return r.json(); }).then(function (d) {
      return d.games.map(function (g) { return { slug: g[0], name: g[1], studio: d.studios[g[2]], thrill: g[3], rtp: g[4], vol: g[5], max: g[6], date: g[7], img: home + 'assets/catalog/' + g[0] + '.webp' + d.art, href: href('/demo-slots/play/#' + g[0]) }; });
    }).then(end, function () { end([]); });
  };

  // ---- search ----
  // Capitals and accents never matter; a final s, and small words beside others, do not either.
  var SMALL = /^(?:a|au|aux|the|to|of|on|in|my|i|is|how|what|de|du|des|d|l|le|la|les|un|une|et|ou|sur|en|mon|ma|je|comment|quoi|est|slot|slots)$/;
  function fold(t) { t = String(t).toLowerCase(); return t.normalize ? t.normalize('NFD').replace(/[\u0300-\u036f]/g, '') : t; }
  function wordsOf(t) { var all = fold(t).split(/[\s'\u2019]+/).filter(Boolean), big = all.filter(function (w) { return !SMALL.test(w); }); return (big.length ? big : all).map(function (w) { return w.length > 3 ? w.replace(/s$/, '') : w; }); }
  window.dcSearch = { fold: fold, words: wordsOf };
  var dlg = doc.querySelector('[data-search-box]'), input = dlg && dlg.querySelector('input'), list = dlg && dlg.querySelector('[data-search-list]'), idx = null, picked = 0, shown = [];
  // the pages first, then the demos of the catalogue, under the same word as the other demos
  function ready(l, done) {
    idx = l; done(); var one = l.filter(function (e) { return /^\/demo-slots\/./.test(e[1]); })[0]; if (!one) return;
    window.dcCatalog(function (games) { idx = l.concat(games.map(function (g) { return [g.name, '/demo-slots/play/#' + g.slug, one[2], g.studio + ' · RTP ' + g.rtp + '%', 0, '', '']; })); if (input.value.trim()) done(); });
  }
  function load(done) {
    if (idx) return done();
    if (window.DC_SEARCH) return ready(window.DC_SEARCH, done);
    var s = doc.createElement('script'); s.src = html.lang === 'fr' ? '/assets/search-fr.js' : root + 'assets/search.js'; s.onload = function () { ready(window.DC_SEARCH || [], done); }; s.onerror = function () { idx = []; done(); }; doc.head.appendChild(s);
  }
  function score(e, words, q) {
    var t = fold(e[0]), known = ' ' + fold(e[6] || ''), all = fold(e[0] + ' ' + e[2] + ' ' + e[3] + ' ' + (e[5] || '')) + known, s = q && ((known + ' ').indexOf(' ' + q + ' ') === 0 || (known + ' ').indexOf('| ' + q + ' ') >= 0) ? 12 : 0;   // the first words of the list in search-words.mjs: this page answers them best
    for (var i = 0; i < words.length; i++) { var w = words[i]; if (all.indexOf(w) < 0) return -1; s += t.indexOf(w) === 0 ? 6 : t.indexOf(' ' + w) >= 0 ? 4 : t.indexOf(w) >= 0 ? 3 : known.indexOf(' ' + w) >= 0 ? 4 : 1; }
    return s + (/^\/tools\//.test(e[1]) ? 1.5 : /^\/guides\//.test(e[1]) ? 0.5 : 0);
  }
  function render() {
    var q = fold(input.value.trim()), words = wordsOf(q);
    shown = !words.length ? idx.filter(function (e) { return e[4]; }).slice(0, 8) : idx.map(function (e) { return [score(e, words, q), e]; }).filter(function (x) { return x[0] > 0; }).sort(function (a, b) { return b[0] - a[0]; }).slice(0, 10).map(function (x) { return x[1]; });
    picked = 0; list.textContent = '';
    if (!shown.length) { var p = doc.createElement('p'); p.className = 'search-none'; p.textContent = 'Aucun résultat. Essaie « combiné », « bonus », « RTP » ou « levier ».'; list.appendChild(p); return; }
    shown.forEach(function (e, i) {
      var a = doc.createElement('a'), k = doc.createElement('small'), b = doc.createElement('b'), d = doc.createElement('span');
      a.href = href(e[1]); a.className = 'search-hit' + (i === 0 ? ' on' : ''); k.textContent = e[2]; b.textContent = e[0]; d.textContent = e[3];
      a.appendChild(k); a.appendChild(b); a.appendChild(d); list.appendChild(a);
    });
  }
  function move(step) { var hits = list.querySelectorAll('.search-hit'); if (!hits.length) return; hits[picked].classList.remove('on'); picked = (picked + step + hits.length) % hits.length; hits[picked].classList.add('on'); hits[picked].scrollIntoView({ block: 'nearest' }); }
  function open() { if (!dlg || dlg.open) return; if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', ''); input.value = ''; load(render); input.focus(); }
  if (dlg) {
    [].forEach.call(doc.querySelectorAll('[data-search]'), function (b) { b.addEventListener('click', open); });
    input.addEventListener('input', function () { load(render); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); move(1); } else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
      else if (e.key === 'Enter') { var hit = list.querySelectorAll('.search-hit')[picked]; if (hit) { e.preventDefault(); location.href = hit.href; } }
    });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
    doc.addEventListener('keydown', function (e) {
      var t = e.target, typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
      if ((e.key === '/' && !typing) || (e.key === 'k' && (e.metaKey || e.ctrlKey))) { e.preventDefault(); open(); }
    });
  }

  // ---- calculator filter on the tools index ----
  var filter = doc.querySelector('[data-filter]');
  if (filter) {
    var rows = [].slice.call(doc.querySelectorAll('.brow')), heads = [].slice.call(doc.querySelectorAll('.broom')), chips = [].slice.call(doc.querySelectorAll('[data-room-chip]')), none = doc.querySelector('[data-filter-none]'), room = '';
    var apply = function () {
      var words = wordsOf(filter.value), seen = {}, n = 0;
      rows.forEach(function (r) {
        var ok = (!room || r.getAttribute('data-room') === room) && words.every(function (w) { return fold(r.getAttribute('data-text')).indexOf(w) >= 0; });
        r.hidden = !ok; if (ok) { seen[r.getAttribute('data-room')] = 1; n++; }
      });
      heads.forEach(function (h) { h.hidden = !seen[h.id]; });
      if (none) none.hidden = n > 0;
    };
    filter.addEventListener('input', apply);
    chips.forEach(function (c) { c.addEventListener('click', function () { room = c.getAttribute('data-room-chip'); chips.forEach(function (x) { x.setAttribute('aria-pressed', x === c ? 'true' : 'false'); }); apply(); }); });
    if (location.hash && doc.getElementById(location.hash.slice(1))) { /* a room link: leave the full list and let the browser scroll */ }
  }

  // ---- reading progress on guides ----
  var bar = doc.querySelector('[data-progress]'), art = doc.querySelector('article.prose');
  var toc = doc.querySelector('.toc');
  if (toc || (bar && art)) {
    var links = [].slice.call(doc.querySelectorAll('.toc a')), secs = links.map(function (a) { return doc.getElementById(a.getAttribute('href').slice(1)); });
    var tick = false, paint = function () {
      tick = false;
      if (bar && art) { var r = art.getBoundingClientRect(), total = r.height - innerHeight * 0.6, done = Math.min(1, Math.max(0, -r.top / (total > 0 ? total : 1)));
      bar.style.transform = 'scaleX(' + done.toFixed(4) + ')'; }
      // the section being read, in the table of contents: the last heading above a third of the window
      var at = -1; secs.forEach(function (s, i) { if (s && s.getBoundingClientRect().top < innerHeight * 0.34) at = i; });
      links.forEach(function (a, k) { a.classList.toggle('here', k === at); });
    };
    addEventListener('scroll', function () { if (!tick) { tick = true; requestAnimationFrame(paint); } }, { passive: true }); paint();
  }

  // ---- copy buttons (embed code) ----
  [].forEach.call(doc.querySelectorAll('[data-copy-from]'), function (b) {
    b.addEventListener('click', function () {
      var el = doc.getElementById(b.getAttribute('data-copy-from')), text = el.value || el.textContent, was = b.textContent;
      var ok = function () { b.textContent = 'Copié'; setTimeout(function () { b.textContent = was; }, 1600); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, function () { el.select && el.select(); }); else { el.select && el.select(); try { doc.execCommand('copy'); ok(); } catch (e) {} }
    });
  });

  // ---- light on the cards, depth on the 3D pieces, embers in the sky. All off when the visitor asks for less motion. ----
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches, fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (fine) {
    [].forEach.call(doc.querySelectorAll('.mini-t, .brow, .card, .rel, .kit, .promo, .door, .plain li, .points > div, .who > div, .steps li, .glance div, .terms > div'), function (el) { el.classList.add('lit'); });
    doc.addEventListener('pointermove', function (e) {
      var c = e.target.closest && e.target.closest('.lit'); if (!c) return;
      var r = c.getBoundingClientRect(); c.style.setProperty('--mx', (e.clientX - r.left) + 'px'); c.style.setProperty('--my', (e.clientY - r.top) + 'px');
    }, { passive: true });
    // depth: each layer drifts with the pointer at its own strength, eased on every frame
    var layers = [].map.call(doc.querySelectorAll('[data-depth]'), function (el) { return [el, parseFloat(el.getAttribute('data-depth'))]; });
    if (!calm && layers.length && innerWidth >= 1000) {
      var tx = 0, ty = 0, x = 0, y = 0, lastT = 0, moving = false;
      var ease = function (t) {
        var k = 1 - Math.exp(-Math.min(0.05, (t - lastT) / 1000) * 6); lastT = t; x += (tx - x) * k; y += (ty - y) * k;
        layers.forEach(function (l) { l[0].style.transform = 'translate3d(' + (x * l[1]).toFixed(2) + 'px,' + (y * l[1]).toFixed(2) + 'px,0)'; });
        if (Math.abs(tx - x) + Math.abs(ty - y) > 0.02) requestAnimationFrame(ease); else moving = false;
      };
      addEventListener('pointermove', function (e) { tx = (e.clientX / innerWidth - 0.5) * 16; ty = (e.clientY / innerHeight - 0.5) * 16; if (!moving) { moving = true; lastT = performance.now(); requestAnimationFrame(ease); } }, { passive: true });
    }
  }
  var cv = doc.querySelector('[data-embers]');
  if (cv && !calm && innerWidth > 700) {
    var g = cv.getContext('2d'), W, H, dots = [], last = 0, on = true;
    var size = function () { W = cv.width = innerWidth; H = cv.height = innerHeight; };
    var born = function (d, any) { d.x = Math.random() * W; d.y = any ? Math.random() * H : H + 8; d.r = 0.6 + Math.random() * 1.7; d.v = 8 + Math.random() * 20; d.p = Math.random() * 6.28; d.h = Math.random() < 0.3 ? '255,122,60' : '241,202,75'; d.a = 0.16 + Math.random() * 0.45; return d; };
    size(); addEventListener('resize', size);
    for (var n = Math.min(56, Math.round(innerWidth / 32)); n--;) dots.push(born({}, true));
    var draw = function (t) {
      if (!on) return; requestAnimationFrame(draw);
      var dt = Math.min(0.1, (t - last) / 1000); last = t; g.clearRect(0, 0, W, H);
      dots.forEach(function (d) {
        d.y -= d.v * dt; d.p += dt * 1.3; var x = d.x + Math.sin(d.p) * 9, a = d.a * (0.65 + 0.35 * Math.sin(d.p * 2.1)) * Math.min(1, d.y / (H * 0.22));
        if (d.y < -4) born(d);
        g.fillStyle = 'rgba(' + d.h + ',' + Math.max(0, a * 0.22) + ')'; g.beginPath(); g.arc(x, d.y, d.r * 3.2, 0, 6.29); g.fill();
        g.fillStyle = 'rgba(' + d.h + ',' + Math.max(0, a) + ')'; g.beginPath(); g.arc(x, d.y, d.r, 0, 6.29); g.fill();
      });
    };
    requestAnimationFrame(draw);
    doc.addEventListener('visibilitychange', function () { var was = on; on = !doc.hidden; if (on && !was) { last = performance.now(); requestAnimationFrame(draw); } });
  }
})();
