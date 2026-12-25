/* Degen Clubhouse: the demo slots. Nothing is asked from demoslot.com before the visitor presses Play and says they are 18. */
(function () {
  'use strict';
  var doc = document;

  var box = doc.querySelector('[data-demo]');
  if (box) {
    var gate = box.querySelector('[data-gate]'), age = box.querySelector('[data-age]'), tools = doc.querySelector('[data-demo-tools]'), adult = false;
    try { adult = sessionStorage.getItem('dch-18') === '1'; } catch (e) { /* storage off: the question comes back on each page */ }
    var load = function () {
      var old = box.querySelector('iframe'), f = doc.createElement('iframe');
      f.title = doc.querySelector('h1').textContent;
      f.setAttribute('allow', 'fullscreen; autoplay'); f.setAttribute('allowfullscreen', '');
      f.setAttribute('referrerpolicy', 'no-referrer-when-downgrade');   // the player checks the site it runs on
      f.src = box.getAttribute('data-src');
      if (old) old.remove();
      gate.hidden = age.hidden = true; tools.hidden = false; box.classList.add('on'); box.appendChild(f); f.focus();
    };
    box.querySelector('[data-demo-start]').addEventListener('click', function () { if (adult) return load(); gate.hidden = true; age.hidden = false; box.querySelector('[data-demo-yes]').focus(); });
    box.querySelector('[data-demo-yes]').addEventListener('click', function () { adult = true; try { sessionStorage.setItem('dch-18', '1'); } catch (e) { /* see above */ } load(); });
    doc.querySelector('[data-demo-reload]').addEventListener('click', load);
    var full = doc.querySelector('[data-demo-full]');
    if (!box.requestFullscreen) full.hidden = true;   // iPhone: the game has its own button
    full.addEventListener('click', function () { box.requestFullscreen(); });
  }

  var filter = doc.querySelector('[data-demo-filter]');
  if (filter) {
    var tiles = [].slice.call(doc.querySelectorAll('.demo-tile')), chips = [].slice.call(doc.querySelectorAll('[data-demo-studio]')), none = doc.querySelector('[data-demo-none]'), studio = '', thrills = [].slice.call(doc.querySelectorAll('[data-demo-thrill]')), thrill = '', more = doc.querySelector('[data-demo-more]'), FIRST = 36, open = tiles.length <= FIRST;
    var apply = function () {
      var words = filter.value.trim().toLowerCase().split(/\s+/).filter(Boolean), n = 0, cut = !open && !studio && !thrill && !words.length;
      tiles.forEach(function (t) {
        var ok = (!studio || t.getAttribute('data-studio') === studio) && (!thrill || t.getAttribute('data-thrill') === thrill) && words.every(function (w) { return t.getAttribute('data-text').indexOf(w) >= 0; });
        if (ok) n++; t.hidden = !ok || (cut && n > FIRST);
      });
      none.hidden = n > 0; more.hidden = !cut;
    };
    more.querySelector('button').addEventListener('click', function () { open = true; apply(); tiles[FIRST].focus(); });
    apply();
    filter.addEventListener('input', apply);
    // a second click on the same level shows every game again
    thrills.forEach(function (c) { c.addEventListener('click', function () { var v = c.getAttribute('data-demo-thrill'); thrill = thrill === v ? '' : v; thrills.forEach(function (x) { x.setAttribute('aria-pressed', x.getAttribute('data-demo-thrill') === thrill ? 'true' : 'false'); }); apply(); }); });
    chips.forEach(function (c) { c.addEventListener('click', function () { studio = c.getAttribute('data-demo-studio'); chips.forEach(function (x) { x.setAttribute('aria-pressed', x === c ? 'true' : 'false'); }); apply(); }); });
  }
})();
