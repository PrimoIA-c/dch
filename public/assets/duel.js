/* Which slot keeps more: five duels a day, drawn from the date, so that everyone gets the same. Nothing is sent: the day's answers stay in this browser. */
(function () {
  'use strict';
  // games: [slug, name, studio, rtp]. Two games of a duel are at least GAP apart, and no game comes twice in a day
  var GAP = 0.4, ROUNDS = 5;
  function duels(games, day) {
    var s = (day * 2654435761) >>> 0, pool = games.slice(), out = [];
    function draw(n) { s = (s + 0x6D2B79F5) >>> 0; var t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return Math.floor(((t ^ t >>> 14) >>> 0) / 4294967296 * n); }
    while (out.length < ROUNDS && pool.length > 1) {
      var a = pool.splice(draw(pool.length), 1)[0], far = pool.filter(function (b) { return Math.abs(a[3] - b[3]) >= GAP; });
      if (!far.length) continue;
      var b = far[draw(far.length)]; pool.splice(pool.indexOf(b), 1); out.push(draw(2) ? [a, b] : [b, a]);
    }
    return out;
  }
  if (typeof document === 'undefined' || !document.querySelector) { globalThis.DC_DUELS = duels; return; }   // build.mjs and test.mjs

  var doc = document, box = doc.querySelector('[data-duel]'); if (!box) return;
  var KEY = 'dc-duel', day = Math.floor(Date.now() / 864e5), cards = [].slice.call(box.querySelectorAll('[data-pick]')), verdict = box.querySelector('[data-verdict]'), next = box.querySelector('[data-next-duel]'), count = box.querySelector('[data-round]');
  var board = box.querySelector('[data-board]'), end = box.querySelector('[data-end]'), list = box.querySelector('[data-end-list]'), copy = box.querySelector('[data-copy-duel]'), picks = [], set = null;
  try { var old = JSON.parse(localStorage.getItem(KEY) || 'null'); if (old && old.day === day && Array.isArray(old.picks)) picks = old.picks.slice(0, ROUNDS); } catch (e) { /* storage off: the day starts again on each page */ }
  function say(k, game, n) { return box.querySelector('[data-say="' + k + '"]').textContent.replace('%a', game || '').replace('%n', n || ''); }
  function cut(g) { return Math.round((100 - g[3]) * 100) / 100; }
  function more(d) { return cut(d[0]) > cut(d[1]) ? 0 : 1; }
  function fill(k, g) {
    var c = cards[k], img = c.querySelector('img'), src = box.getAttribute('data-art') + g[0] + '.webp' + box.getAttribute('data-v');
    if (img.getAttribute('src') !== src) img.src = src;
    c.querySelector('b').textContent = g[1]; c.querySelector('small').textContent = g[2]; c.querySelector('[data-cut]').textContent = cut(g).toFixed(2) + '%'; c.style.setProperty('--w', Math.min(100, cut(g) * 9) + '%');
  }
  function ask() {
    var d = set[picks.length]; box.classList.remove('told'); cards.forEach(function (c, k) { c.disabled = false; c.classList.remove('more', 'mine'); fill(k, d[k]); });
    count.textContent = picks.length + 1 + ' / ' + set.length; verdict.textContent = say('ask'); next.hidden = true;
    var soon = set[picks.length + 1]; if (soon) soon.forEach(function (g) { new Image().src = box.getAttribute('data-art') + g[0] + '.webp' + box.getAttribute('data-v'); });
  }
  function tell(k) {
    var d = set[picks.length], m = more(d), gap = Math.abs(cut(d[0]) - cut(d[1])); picks.push(k); try { localStorage.setItem(KEY, JSON.stringify({ day: day, picks: picks })); } catch (e) { /* see above */ }
    cards.forEach(function (c, i) { c.disabled = true; c.classList.toggle('more', i === m); c.classList.toggle('mine', i === k); }); box.classList.add('told');
    verdict.textContent = say(k === m ? 'yes' : 'no', d[m][1], gap.toFixed(2));
    next.textContent = say(picks.length < set.length ? 'next' : 'score'); next.hidden = false; next.focus({ preventScroll: true });
  }
  function score() { return picks.filter(function (k, i) { return k === more(set[i]); }).length; }
  function finish() {
    board.hidden = true; end.hidden = false; var n = score(); end.querySelector('[data-score]').textContent = n + ' / ' + set.length;
    end.querySelector('[data-line]').textContent = say(n === set.length ? 'all' : n > 2 ? 'some' : 'few');
    list.textContent = ''; set.forEach(function (d, i) {
      var li = doc.createElement('li'); li.className = picks[i] === more(d) ? 'ok' : 'ko';
      d.forEach(function (g, k) { var a = doc.createElement('a'), b = doc.createElement('b'); a.href = box.getAttribute('data-demos') + g[0] + '/'; a.textContent = g[1] + ' '; b.textContent = cut(g).toFixed(2) + '%'; if (k === more(d)) a.className = 'more'; a.appendChild(b); li.appendChild(a); });
      list.appendChild(li);
    });
  }
  function start(games) {
    set = duels(games, day); if (set.length < ROUNDS) return; box.classList.add('on');
    cards.forEach(function (c, k) { c.addEventListener('click', function () { tell(k); }); });
    next.addEventListener('click', function () { if (picks.length < set.length) { ask(); cards[0].focus({ preventScroll: true }); } else { finish(); end.querySelector('[data-score]').focus({ preventScroll: true }); } });
    copy.addEventListener('click', function () {
      var text = say('share', '', score() + '/' + set.length) + ' ' + set.map(function (d, i) { return picks[i] === more(d) ? '●' : '○'; }).join('') + ' ' + box.getAttribute('data-link'), was = copy.textContent;
      navigator.clipboard.writeText(text).then(function () { copy.textContent = say('copied'); setTimeout(function () { copy.textContent = was; }, 1800); }).catch(function () { /* no clipboard: the button keeps its name */ });
    });
    if (picks.length >= set.length) finish(); else ask();
  }
  // the list of the games is read when the duel comes near the screen
  function load() { fetch(box.getAttribute('data-duel')).then(function (r) { return r.json(); }).then(start).catch(function () { /* opened as a file, or no line: the two covers stay, with their links */ }); }
  if (typeof IntersectionObserver === 'function') { var io = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { io.disconnect(); load(); } }, { rootMargin: '600px' }); io.observe(box); } else load();
})();
