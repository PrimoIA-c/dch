/* Degen Clubhouse: site search, calculator filter and reading progress. No dependency. */
(function () {
  'use strict';
  var doc = document, html = doc.documentElement, root = html.getAttribute('data-root') || '/', file = html.hasAttribute('data-preview');
  function href(path) { var parts = path.split('#'), p = parts[0]; return root + p.replace(/^\//, '') + (file && /\/$/.test(p) || file && p === '/' ? 'index.html' : '') + (parts[1] ? '#' + parts[1] : ''); }

  // ---- search ----
  var dlg = doc.querySelector('[data-search-box]'), input = dlg && dlg.querySelector('input'), list = dlg && dlg.querySelector('[data-search-list]'), idx = null, picked = 0, shown = [];
  function load(done) {
    if (idx) return done();
    if (window.DC_SEARCH) { idx = window.DC_SEARCH; return done(); }
    var s = doc.createElement('script'); s.src = root + 'assets/search.js'; s.onload = function () { idx = window.DC_SEARCH || []; done(); }; s.onerror = function () { idx = []; done(); }; doc.head.appendChild(s);
  }
  function score(e, words) {
    var t = e[0].toLowerCase(), all = (e[0] + ' ' + e[2] + ' ' + e[3]).toLowerCase(), s = 0;
    for (var i = 0; i < words.length; i++) { var w = words[i]; if (all.indexOf(w) < 0) return -1; s += t.indexOf(w) === 0 ? 6 : t.indexOf(' ' + w) >= 0 ? 4 : t.indexOf(w) >= 0 ? 3 : 1; }
    return s + (e[2] === 'Calculator' ? 1.5 : e[2] === 'Guide' ? 0.5 : 0);
  }
  function render() {
    var q = input.value.trim().toLowerCase(), words = q.split(/\s+/).filter(Boolean);
    shown = !words.length ? idx.filter(function (e) { return e[4]; }).slice(0, 8) : idx.map(function (e) { return [score(e, words), e]; }).filter(function (x) { return x[0] > 0; }).sort(function (a, b) { return b[0] - a[0]; }).slice(0, 10).map(function (x) { return x[1]; });
    picked = 0; list.textContent = '';
    if (!shown.length) { var p = doc.createElement('p'); p.className = 'search-none'; p.textContent = 'Nothing matches. Try “parlay”, “bonus”, “RTP” or “leverage”.'; list.appendChild(p); return; }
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
      var words = filter.value.trim().toLowerCase().split(/\s+/).filter(Boolean), seen = {}, n = 0;
      rows.forEach(function (r) {
        var ok = (!room || r.getAttribute('data-room') === room) && words.every(function (w) { return r.getAttribute('data-text').indexOf(w) >= 0; });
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
  if (bar && art) {
    var links = [].slice.call(doc.querySelectorAll('.toc a')), secs = links.map(function (a) { return doc.getElementById(a.getAttribute('href').slice(1)); });
    var tick = false, paint = function () {
      tick = false;
      var r = art.getBoundingClientRect(), total = r.height - innerHeight * 0.6, done = Math.min(1, Math.max(0, -r.top / (total > 0 ? total : 1)));
      bar.style.transform = 'scaleX(' + done.toFixed(4) + ')';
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
      var ok = function () { b.textContent = 'Copied'; setTimeout(function () { b.textContent = was; }, 1600); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, function () { el.select && el.select(); }); else { el.select && el.select(); try { doc.execCommand('copy'); ok(); } catch (e) {} }
    });
  });
})();
