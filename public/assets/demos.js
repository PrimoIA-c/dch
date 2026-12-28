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
      gate.hidden = age.hidden = true; tools.hidden = false; box.classList.add('on'); doc.documentElement.classList.add('playing'); box.appendChild(f); f.focus();
    };
    box.querySelector('[data-demo-start]').addEventListener('click', function () { if (adult) return load(); gate.hidden = true; age.hidden = false; box.querySelector('[data-demo-yes]').focus(); });
    box.querySelector('[data-demo-yes]').addEventListener('click', function () { adult = true; try { sessionStorage.setItem('dch-18', '1'); } catch (e) { /* see above */ } load(); });
    doc.querySelector('[data-demo-reload]').addEventListener('click', load);
    var full = doc.querySelector('[data-demo-full]');
    if (!box.requestFullscreen) full.hidden = true;   // iPhone: the game has its own button
    full.addEventListener('click', function () { box.requestFullscreen(); });
  }

  // ---- my slots: kept in this browser, and in the account when there is one ----
  var KEPT = 'dc-slots', acc = window.dcAccount;
  function kept() { try { var l = JSON.parse(localStorage.getItem(KEPT) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
  function keep(list) { try { localStorage.setItem(KEPT, JSON.stringify(list)); } catch (e) { /* storage off */ } }

  var act = doc.querySelector('[data-act]');
  if (act) {
    var slug = act.getAttribute('data-act'), heart = act.querySelector('[data-keep]'), vote = act.querySelector('[data-vote]');
    var show = function (name) { [].forEach.call(act.querySelectorAll('[data-say]'), function (p) { p.hidden = p.getAttribute('data-say') !== name; }); };
    var paint = function () { var on = kept().indexOf(slug) >= 0; heart.setAttribute('aria-pressed', on ? 'true' : 'false'); heart.querySelector('.off').hidden = on; heart.querySelector('.on').hidden = !on; };
    act.hidden = false; paint();
    heart.addEventListener('click', function () {
      var list = kept(), on = list.indexOf(slug) >= 0;
      keep(on ? list.filter(function (x) { return x !== slug; }) : [slug].concat(list)); paint();
      if (acc && acc.signedIn()) acc.api('POST', '/favs', on ? { remove: [slug] } : { add: [slug] }).then(function (d) { keep(d.kept); paint(); }, function () { show('error'); });
      else if (acc) act.querySelector('[data-local]').hidden = on;
    });
    if (vote && acc) {
      var draw = function (d, mine) {
        [].forEach.call(vote.querySelectorAll('[data-again]'), function (b) { b.setAttribute('aria-pressed', d.mine !== null && String(d.mine) === b.getAttribute('data-again') ? 'true' : 'false'); });
        if (d.votes) { act.querySelector('[data-pct]').textContent = d.again + '%'; act.querySelector('[data-n]').textContent = d.votes; show('result'); } else show(d.mine === null ? 'first' : 'thanks');
        if (mine && acc.signedIn()) { var list = kept(), here = list.indexOf(slug) >= 0; if (d.kept !== here) { keep(d.kept ? [slug].concat(list) : list.filter(function (x) { return x !== slug; })); paint(); } }
      };
      var mate = vote.querySelector('[data-mood]');
      var send = function (again) { mate.setAttribute('data-mood', again === null ? 'base' : again ? 'win' : 'doubt'); return acc.api('POST', '/votes', { slug: slug, again: again }).then(function (d) { draw(d); }); };
      acc.api('GET', '/votes/' + slug).then(function (d) { vote.hidden = false; draw(d, true); }, function () { /* no server: no vote */ });
      [].forEach.call(vote.querySelectorAll('[data-again]'), function (b) {
        b.addEventListener('click', function () {
          var on = b.getAttribute('aria-pressed') === 'true', again = on ? null : b.getAttribute('data-again') === 'true';
          var ask = function () { acc.signIn(function () { send(again).then(acc.close, function () { acc.close(); show('error'); }); }); };
          if (!acc.signedIn()) ask(); else send(again).catch(function (e) { if (e.status === 401) ask(); else show('error'); });
        });
      });
    }
  }

  // ---- the games added since the last visit: this browser remembers the list it saw. A visit ends after 4 hours away ----
  function newcomers(all) {
    var now = Date.now(), was = null;
    try { was = JSON.parse(localStorage.getItem('dc-seen') || 'null'); } catch (e) { /* storage off */ }
    var ok = was && Array.isArray(was.seen) && Array.isArray(was.before), before = !ok ? all : now - was.at > 144e5 ? was.seen : was.before;
    try { localStorage.setItem('dc-seen', JSON.stringify({ at: now, seen: all, before: before })); } catch (e) { return []; }
    return all.filter(function (x) { return before.indexOf(x) < 0; });
  }

  // ---- the games without a demo: on the day of the release, the page says so by itself ----
  var now = new Date(), today = now.getFullYear() + '-' + ('0' + (now.getMonth() + 1)).slice(-2) + '-' + ('0' + now.getDate()).slice(-2), came = doc.querySelector('[data-came-list]');
  [].forEach.call(doc.querySelectorAll('[data-out]'), function (x) {
    if (x.getAttribute('data-out') > today) return;
    [].forEach.call(x.querySelectorAll('[data-soon]'), function (y) { y.hidden = true; });
    [].forEach.call(x.querySelectorAll('[data-came]'), function (y) { y.hidden = false; });
    var list = x.parentNode;
    if (came && list.hasAttribute('data-soon-list')) { came.insertBefore(x, came.firstChild); came.parentNode.hidden = false; list.parentNode.hidden = !list.children.length; }
  });

  var filter = doc.querySelector('[data-demo-filter]');
  if (filter) {
    var tiles = [].slice.call(doc.querySelectorAll('[data-demo-list] .demo-tile')), chips = [].slice.call(doc.querySelectorAll('[data-demo-studio]')), none = doc.querySelector('[data-demo-none]'), studio = '', thrills = [].slice.call(doc.querySelectorAll('[data-demo-thrill]')), thrill = '', mineBtn = doc.querySelector('[data-demo-mine]'), mine = false, empty = doc.querySelector('[data-demo-empty]'), more = doc.querySelector('[data-demo-more]'), FIRST = 36, open = tiles.length <= FIRST;
    var count = doc.querySelector('[data-demo-count]'), active = doc.querySelector('[data-demo-on]'), fresh = newcomers(tiles.map(function (t) { return t.getAttribute('data-slug'); })), freshBox = doc.querySelector('[data-demo-fresh]'), freshBtn = doc.querySelector('[data-fresh-see]'), onlyFresh = false, clear = doc.querySelector('[data-demo-clear]'), panel = doc.querySelector('#demo-filters'), panelBtn = doc.querySelector('[data-demo-panel]');
    panelBtn.addEventListener('click', function () { panel.hidden = !panel.hidden; panelBtn.setAttribute('aria-expanded', panel.hidden ? 'false' : 'true'); });
    var press = function (list, name, v) { list.forEach(function (x) { x.setAttribute('aria-pressed', x.getAttribute(name) === v ? 'true' : 'false'); }); };
    clear.addEventListener('click', function () { studio = thrill = filter.value = ''; setFresh(false); press(chips, 'data-demo-studio', ''); press(thrills, 'data-demo-thrill', '-'); setMine(false); filter.focus(); });
    var apply = function () {
      var words = window.dcSearch.words(filter.value).filter(function (w) { return !/^(?:machine|sou|demo|gratuit|gratuite|free|game|jeu|jeux)$/.test(w); }), n = 0, mySlots = kept(), cut = !open && !studio && !thrill && !mine && !onlyFresh && !words.length, hits = [];
      tiles.forEach(function (t) {
        var ok = (!onlyFresh || fresh.indexOf(t.getAttribute('data-slug')) >= 0) && (!mine || mySlots.indexOf(t.getAttribute('data-slug')) >= 0) && (!studio || t.getAttribute('data-studio') === studio) && (!thrill || t.getAttribute('data-thrill') === thrill) && words.every(function (w) { return t.getAttribute('data-text').indexOf(w) >= 0; });
        if (ok) { n++; hits.push(t); } t.hidden = !ok || (cut && n > FIRST);
      });
      empty.hidden = !(mine && !mySlots.length); none.hidden = n > 0 || !empty.hidden; more.hidden = !cut;
      var on = (studio ? 1 : 0) + (thrill ? 1 : 0); count.textContent = n; active.textContent = on; active.hidden = !on; clear.hidden = !(on || mine || onlyFresh || filter.value.trim()); return hits;
    };
    more.querySelector('button').addEventListener('click', function () { open = true; apply(); tiles[FIRST].focus(); });
    var setFresh = function (v) { onlyFresh = v; freshBtn.setAttribute('aria-pressed', v ? 'true' : 'false'); };
    if (fresh.length) {
      freshBox.hidden = false; doc.querySelector('[data-fresh-n]').textContent = fresh.length;
      doc.querySelector(fresh.length > 1 ? '[data-fresh-one]' : '[data-fresh-many]').hidden = true;
      freshBtn.addEventListener('click', function () { setFresh(!onlyFresh); apply(); });
    }
    var setMine = function (v) { mine = v; if (!v && location.hash === '#mine') history.replaceState(null, '', location.pathname + location.search); mineBtn.setAttribute('aria-pressed', v ? 'true' : 'false'); apply(); };
    mineBtn.addEventListener('click', function () { setMine(!mine); });
    // a random slot among the ones shown by the filters
    var random = function (replace) { var l = apply(); if (!l.length) return; var url = l[Math.floor(Math.random() * l.length)].href; if (replace) location.replace(url); else location.href = url; };
    doc.querySelector('[data-demo-random]').addEventListener('click', function () { random(false); });
    var follow = function () { if (location.hash === '#random') random(true); else if (location.hash === '#mine') setMine(true); };
    window.addEventListener('hashchange', follow);
    apply(); follow();
    if (acc && acc.signedIn()) acc.api('GET', '/favs').then(function (d) { keep(d.kept); if (mine) apply(); }, function () { /* the list of this browser stays */ });
    filter.addEventListener('input', apply);
    // a second click on the same level shows every game again
    thrills.forEach(function (c) { c.addEventListener('click', function () { var v = c.getAttribute('data-demo-thrill'); thrill = thrill === v ? '' : v; thrills.forEach(function (x) { x.setAttribute('aria-pressed', x.getAttribute('data-demo-thrill') === thrill ? 'true' : 'false'); }); apply(); }); });
    chips.forEach(function (c) { c.addEventListener('click', function () { studio = c.getAttribute('data-demo-studio'); chips.forEach(function (x) { x.setAttribute('aria-pressed', x === c ? 'true' : 'false'); }); apply(); }); });
  }
})();
