(function (root) {
  var NUM = /(^|[^\d.,\w])(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?(?!\d|\.\d|,\d{3}(?!\d))/g, THIN = '\u202f';
  function fr(s) {
    return s.replace(NUM, function (m, before, whole, dec) { return before + whole.replace(/,/g, THIN) + (dec ? ',' + dec.slice(1) : ''); })
      .replace(/(\d)[ \u00a0]?%/g, '$1' + THIN + '%')
      .replace(/(\d,\d+(?:\u202f%|x|\u00a0€)?), (?=[+-]?\d)/g, '$1 ; ')
      .replace(/\$(\d[\d\u202f]*(?:,\d+)?) (millions?|milliards?)(?: de dollars)?/g, '$1 $2 de dollars').replace(/\$(\d[\d\u202f]*(?:,\d+)?)(?!\d|,\d|[KMk]\b)/g, '$1\u00a0$');
  }
  root.NOMBRES = { fr: fr };
  var doc = root.document; if (!doc || root.NOMBRES_ON || typeof MutationObserver !== 'function') return;
  root.NOMBRES_ON = true;
  var done = new WeakMap(), SKIP = /^(SCRIPT|STYLE|TEXTAREA|CODE|PRE|OPTION)$/;
  function each(n, f) { if (n.nodeType === 3) { f(n); return; } if (n.nodeType !== 1 || SKIP.test(n.tagName)) return; for (var c = n.firstChild; c; c = c.nextSibling) each(c, f); }
  function put(t) {
    var s = t.data; if (done.get(t) === s || !/\d/.test(s) || (t.parentNode && SKIP.test(t.parentNode.tagName))) return;
    var r = fr(s); done.set(t, r); if (r !== s) t.data = r;
  }
  each(doc.body, function (t) { if (/\d/.test(t.data)) done.set(t, t.data); });   // the page itself is already written in French
  new MutationObserver(function (list) { list.forEach(function (m) { if (m.type === 'characterData') put(m.target); else [].forEach.call(m.addedNodes, function (n) { each(n, put); }); }); })
    .observe(doc.body, { childList: true, characterData: true, subtree: true });
})(typeof window === 'undefined' ? globalThis : window);
/* Degen Clubhouse: site search, calculator filter and reading progress. No dependency. */
(function () {
  'use strict';
  var doc = document, html = doc.documentElement, root = html.getAttribute('data-root') || '/', file = html.hasAttribute('data-preview');
  function href(path) { var parts = path.split('#'), p = parts[0]; return root + p.replace(/^\//, '') + (file && /\/$/.test(p) || file && p === '/' ? 'index.html' : '') + (parts[1] ? '#' + parts[1] : ''); }

  // ---- header: a solid backing once the page scrolls, so text never shows through ----
  var top = doc.querySelector('.top');
  if (top) { var stick = function () { top.classList.toggle('stuck', window.scrollY > 8); }; addEventListener('scroll', stick, { passive: true }); stick();
    var burger = top.querySelector('[data-burger]'), more = top.querySelector('.nav-more');
    var menu = function (on) { top.classList.toggle('menu-on', on); burger.setAttribute('aria-expanded', on ? 'true' : 'false'); };
    // on a phone the rooms stay folded under "Calculators" until asked for
    var foldBtn = top.querySelector('[data-fold]'); foldBtn.addEventListener('click', function () { foldBtn.setAttribute('aria-expanded', more.classList.toggle('unfold') ? 'true' : 'false'); });
    // the seven papers of the menu are fetched when it opens for the first time
    var pics = function () { [].forEach.call(more.querySelectorAll('img[data-src]'), function (i) { i.src = i.getAttribute('data-src'); i.removeAttribute('data-src'); }); };
    ['pointerenter', 'focusin', 'click'].forEach(function (k) { more.addEventListener(k, pics); });
    burger.addEventListener('click', function () { menu(!top.classList.contains('menu-on')); });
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

  // ---- search ----
  // Capitals and accents never matter; a final s, and small words beside others, do not either.
  var SMALL = /^(?:a|au|aux|the|to|of|on|in|my|i|is|how|what|de|du|des|d|l|le|la|les|un|une|et|ou|sur|en|mon|ma|je|comment|quoi|est|slot|slots)$/;
  function fold(t) { t = String(t).toLowerCase(); return t.normalize ? t.normalize('NFD').replace(/[\u0300-\u036f]/g, '') : t; }
  function wordsOf(t) { var all = fold(t).split(/[\s'\u2019]+/).filter(Boolean), big = all.filter(function (w) { return !SMALL.test(w); }); return (big.length ? big : all).map(function (w) { return w.length > 3 ? w.replace(/s$/, '') : w; }); }
  window.dcSearch = { fold: fold, words: wordsOf };
  var dlg = doc.querySelector('[data-search-box]'), input = dlg && dlg.querySelector('input'), list = dlg && dlg.querySelector('[data-search-list]'), idx = null, picked = 0, shown = [];
  function load(done) {
    if (idx) return done();
    if (window.DC_SEARCH) { idx = window.DC_SEARCH; return done(); }
    var s = doc.createElement('script'); s.src = html.lang === 'fr' ? '/assets/search-fr.js' : root + 'assets/search.js'; s.onload = function () { idx = window.DC_SEARCH || []; done(); }; s.onerror = function () { idx = []; done(); }; doc.head.appendChild(s);
  }
  function score(e, words, q) {
    var t = fold(e[0]), known = ' ' + fold(e[6] || ''), all = fold(e[0] + ' ' + e[2] + ' ' + e[3] + ' ' + (e[5] || '')) + known, s = q && ((known + ' ').indexOf(' ' + q + ' ') === 0 || (known + ' ').indexOf('| ' + q + ' ') >= 0) ? (/^\/demo-slots\/./.test(e[1]) && q.indexOf(' ') < 0 ? 1 : 12) : 0;   // the first words of the list in search-words.mjs: this page answers them best. One word is not yet the name of a game: "bonus" is not Bonus Bunnies
    if (q && /^\/demo-slots\/./.test(e[1]) && t.replace(/^demo de | demo$/g, '') === q) s += 8;   // the exact name of a game
    for (var i = 0; i < words.length; i++) { var w = words[i]; if (all.indexOf(w) < 0) return -1; s += t.indexOf(w) === 0 ? 6 : t.indexOf(' ' + w) >= 0 ? 4 : t.indexOf(w) >= 0 ? 3 : known.indexOf(' ' + w) >= 0 ? 4 : 1; }
    return s + (/^\/tools\//.test(e[1]) ? 1.5 : /^\/guides\//.test(e[1]) ? 0.5 : 0);
  }
  function render() {
    var q = fold(input.value.trim()), words = wordsOf(q);
    shown = !words.length ? idx.filter(function (e) { return e[4] === (/\/(?:demo-slots|slot-)/.test(location.pathname) ? 2 : 1); }).slice(0, 8) : idx.map(function (e) { return [score(e, words, q), e]; }).filter(function (x) { return x[0] > 0; }).sort(function (a, b) { return b[0] - a[0]; }).slice(0, 10).map(function (x) { return x[1]; });
    picked = 0; list.textContent = '';
    if (!shown.length) { var p = doc.createElement('p'); p.className = 'search-none'; p.textContent = 'Aucun résultat. Essaie le nom d’un jeu, ou « combiné », « bonus », « RTP ».'; list.appendChild(p); return; }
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
    var floor = doc.querySelector('.floor-open .floor'), rows = [].slice.call(doc.querySelectorAll('.brow')), heads = [].slice.call(doc.querySelectorAll('.broom')), chips = [].slice.call(doc.querySelectorAll('[data-room-chip]')), none = doc.querySelector('[data-filter-none]'), room = '';
    var apply = function () {
      var words = wordsOf(filter.value), seen = {}, n = 0;
      rows.forEach(function (r) {
        var ok = (!room || r.getAttribute('data-room') === room) && words.every(function (w) { return fold(r.getAttribute('data-text')).indexOf(w) >= 0; });
        r.hidden = !ok; if (ok) { seen[r.getAttribute('data-room')] = 1; n++; }
      });
      heads.forEach(function (h) { h.hidden = !seen[h.id]; });
      if (none) none.hidden = n > 0;
      if (floor) floor.hidden = words.length > 0;   // the answers come right under the field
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

  // A link to a folded section opens it
  function unfold() { var h = location.hash.length > 1 && doc.getElementById(decodeURIComponent(location.hash.slice(1))), d = h && h.closest('details'); if (d && !d.open) { d.open = true; h.scrollIntoView(); } }
  addEventListener('hashchange', unfold); unfold();

  // ---- pages of a kit: a tap opens the picture over the page, Escape or the button closes it ----
  document.querySelectorAll('.peek figure > a').forEach(function (a) {
    a.addEventListener('click', function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || !window.HTMLDialogElement) return; e.preventDefault();
      var small = a.querySelector('img'), d = document.createElement('dialog'), b = document.createElement('button'), i = new Image(), p = document.createElement('p');
      d.className = 'look' + (small.height > small.width ? ' tall' : ''); d.setAttribute('aria-label', small.alt); b.type = 'button'; b.textContent = 'Fermer'; i.alt = small.alt; i.src = a.href; p.textContent = small.alt;
      d.append(b, i, p); document.body.append(d);
      b.addEventListener('click', function () { d.close(); }); d.addEventListener('click', function (x) { if (x.target === d) d.close(); }); d.addEventListener('close', function () { d.remove(); a.focus(); });
      d.showModal();
    });
  });
  // ---- copy buttons (embed code) ----
  [].forEach.call(doc.querySelectorAll('[data-copy-from]'), function (b) {
    b.addEventListener('click', function () {
      var el = doc.getElementById(b.getAttribute('data-copy-from')), text = el.value || el.textContent, was = b.textContent;
      var ok = function () { b.textContent = 'Copié'; setTimeout(function () { b.textContent = was; }, 1600); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, function () { el.select && el.select(); }); else { el.select && el.select(); try { doc.execCommand('copy'); ok(); } catch (e) {} }
    });
  });

  // ---- where you left off: the last calculators and demos opened, kept in this browser only, shown on the home page ----
  var BACK = 'dc-back-' + (html.lang || 'en'), here = location.pathname.replace(/^\/fr(?=\/)/, ''), h1 = doc.querySelector('h1');
  function been() { try { var l = JSON.parse(localStorage.getItem(BACK) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
  if (!file && h1 && /^\/(tools|demo-slots)\/[a-z0-9-]+\/$/.test(here)) {
    var room = (doc.querySelector('.open') || h1).className.match(/r-([a-z]+)/), slot = here.split('/')[1] === 'demo-slots';
    try { localStorage.setItem(BACK, JSON.stringify([{ p: here, t: h1.textContent.trim().slice(0, 60), a: slot ? 'demos/' + here.split('/')[2] : 'papers/' + (room ? room[1] : 'casino') + '-1600' }].concat(been().filter(function (x) { return x.p !== here; })).slice(0, 4))); } catch (e) { /* storage off */ }
  }
  var back = doc.querySelector('[data-where]');
  if (back) {
    var shelf = back.querySelector('[data-where-list]');
    been().forEach(function (x) {
      if (!x || !/^\/(tools|demo-slots)\/[a-z0-9-]+\/$/.test(x.p) || !/^(demos|papers)\/[a-z0-9-]+$/.test(x.a)) return;
      var a = doc.createElement('a'), i = doc.createElement('img'), n = doc.createElement('span'), b = doc.createElement('b'); a.className = 'demo-tile'; a.href = href(x.p); i.src = shelf.getAttribute('data-art') + x.a + '.webp'; i.alt = ''; i.width = 640; i.height = 360; i.loading = 'lazy'; i.onerror = function () { a.remove(); };
      n.className = 'demo-name'; b.textContent = x.t; n.appendChild(b); a.appendChild(i); a.appendChild(n); shelf.appendChild(a);
    });
    back.hidden = !shelf.children.length;
    back.querySelector('[data-where-clear]').addEventListener('click', function () { try { localStorage.removeItem(BACK); } catch (e) { /* storage off */ } back.hidden = true; });
  }
})();
