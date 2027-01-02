window.DC_GAME = {"name":"Clubhouse Classic","rows":3,"lines":[[2,2,2,2,2],[1,1,1,1,1],[3,3,3,3,3],[1,2,3,2,1],[3,2,1,2,3],[1,1,2,3,3],[3,3,2,1,1],[2,1,1,1,2],[2,3,3,3,2],[1,2,2,2,1],[3,2,2,2,3],[2,1,2,3,2],[2,3,2,1,2],[1,2,1,2,1],[3,2,3,2,3],[2,2,1,2,2],[2,2,3,2,2],[1,1,3,1,1],[3,3,1,3,3],[1,3,3,3,1]],"wild":"WILD","scatter":"SCAT","pays":{"WH":{"3":100,"4":500,"5":2000},"BU":{"3":50,"4":200,"5":750},"SH":{"3":40,"4":120,"5":400},"BE":{"3":30,"4":80,"5":300},"A":{"3":20,"4":50,"5":200},"K":{"3":15,"4":40,"5":125},"Q":{"3":10,"4":30,"5":100},"J":{"3":10,"4":25,"5":80}},"scatterPays":{"3":2,"4":10,"5":50},"freeSpins":{"3":10,"4":15,"5":25},"freeSpinMultiplier":2,"retrigger":true,"reels":[["SCAT","WH","Q","K","K","K","A","J","SH","Q","Q","K","J","J","Q","BU","SH","BE","SH","BU","BE","A","BU","Q","K","BU","A","A","J","Q","BE","K","BE","J","J","BE"],["BU","SCAT","BU","K","A","Q","J","WH","K","Q","J","A","K","J","J","J","BE","Q","K","SH","Q","SH","BU","A","BE","SH","Q","J","A","SH","SH","K","BE","BU","Q","K","J","BE","WILD"],["J","J","SCAT","SH","WILD","SH","A","K","BU","K","J","BU","J","WH","Q","Q","BU","SH","A","A","SH","SCAT","J","J","K","A","Q","WH","Q","K","A","K","WILD","Q","BE","BE","Q","BE"],["SCAT","A","Q","J","Q","J","Q","Q","BE","K","WILD","A","K","A","SH","A","SH","BE","K","Q","J","J","WH","WH","K","J","WILD","BU","K","BU","J","J","Q","WILD","Q","BE","SH","A","J"],["K","SCAT","SH","A","A","J","A","J","Q","J","K","K","J","BE","Q","A","SH","SH","J","BE","BE","K","BU","Q","Q","BU","SH","J","Q","J","BU","K","WH","K","Q","A","BE","BU"]]};
// Demo of Clubhouse Classic, the example game of the Slot Math Kit. The build puts the game file in DC_GAME above this script.
// Same rules as the kit's simulator: 20 fixed lines read from the left, wild on reels 2 to 4, scatter pays on the total bet
// and awards free spins at a multiplier. Demo credits only.
(function () {
  'use strict';
  var G = window.DC_GAME;
  if (!G) return;
  var ROWS = 3, BET = G.lines.length, START = 1000;
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fmt = function (n) { return Math.round(n).toLocaleString('en-US'); };
  var at = function (r, i) { var strip = G.reels[r]; return strip[((i % strip.length) + strip.length) % strip.length]; };

  function evaluate(stops) {
    var grid = [], scatters = 0, hot = {}, units = 0, r, row;
    for (r = 0; r < 5; r++) { grid[r] = []; for (row = 0; row < ROWS; row++) { grid[r][row] = at(r, stops[r] + row); if (grid[r][row] === G.scatter) scatters++; } }
    G.lines.forEach(function (line) {
      var first = grid[0][line[0] - 1];
      if (first === G.scatter || first === G.wild) return;
      var k = 1;
      while (k < 5 && (grid[k][line[k] - 1] === first || grid[k][line[k] - 1] === G.wild)) k++;
      var pay = k >= 3 ? G.pays[first][k] || 0 : 0;
      if (pay) { units += pay; for (var i = 0; i < k; i++) hot[i + '-' + (line[i] - 1)] = 1; }
    });
    scatters = Math.min(scatters, 5);
    if (scatters >= 3) for (r = 0; r < 5; r++) for (row = 0; row < ROWS; row++) if (grid[r][row] === G.scatter) hot[r + '-' + row] = 1;
    return { win: units + (G.scatterPays[scatters] || 0) * BET, free: G.freeSpins[scatters] || 0, hot: hot };
  }

  window.DC_SLOT = { evaluate: evaluate, bet: BET };

  Array.prototype.forEach.call(document.querySelectorAll('[data-slot]'), function (root) {
    var art = root.getAttribute('data-art'), cell = function (s) { return '<div class="cell"><img src="' + art + s + '.webp" alt="" width="256" height="256" decoding="sync"></div>'; };
    // the ten pictures are fetched when the game comes near the screen, so the first spin never shows a blank
    var fetchArt = function () { Object.keys(G.pays).concat(G.wild, G.scatter).forEach(function (s) { new Image().src = art + s + '.webp'; }); };
    if (window.IntersectionObserver) { var near = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { near.disconnect(); fetchArt(); } }, { rootMargin: '300px' }); near.observe(root); } else fetchArt();
    var reels = root.querySelectorAll('.reel'), btn = root.querySelector('[data-spin]'), mate = root.parentNode.querySelector('[data-mood]');
    function mood(m) { if (mate) mate.setAttribute('data-mood', m); }
    var elBal = root.querySelector('[data-bal]'), elWin = root.querySelector('[data-win]'), elNote = root.querySelector('[data-note]');
    var s = { bal: START, free: 0, stops: JSON.parse(root.getAttribute('data-stops')), busy: false, staked: 0, back: 0 };

    // What the house keeps of everything bet since the page opened, in figures and in chips
    var room = root.closest('[data-spin-room]'), sum = room && room.querySelector('[data-tally]');
    function tally(text) {
      if (!sum) return;
      var kept = 100 - s.back / s.staked * 100, q = function (n) { return sum.querySelector('[data-tally' + n + ']'); };
      var spins = Math.round(s.staked / BET); q('-k').textContent = (spins === 1 ? 'Après un tour, ' : 'Après ' + fmt(spins) + ' tours, ') + (kept >= 0 ? 'elle a gardé' : 'tu es devant de');
      q('-n').textContent = Math.abs(kept).toFixed(1) + '%';
      sum.style.setProperty('--cut', Math.max(0, Math.min(100, kept)).toFixed(1) + '%');
      q('-say').textContent = text || (s.staked < 200 * BET ? 'Quelques tours ne disent encore rien. À long terme, elle garde 3.63%.' : 'Plus tu joues, plus on se rapproche de 3.63%.');
    }
    function many(n) {
      if (s.busy) return;
      var roll = function () { return evaluate(G.reels.map(function (strip) { return Math.floor(Math.random() * strip.length); })); }, back = 0;
      for (var i = 0; i < n; i++) { var a = roll(), free = a.free; back += a.win; while (free > 0) { free--; a = roll(); back += a.win * G.freeSpinMultiplier; if (G.retrigger) free += a.free; } }
      s.staked += n * BET; s.back += back;
      tally(fmt(n * BET) + ' crédits misés, ' + fmt(back) + ' rendus. ' + (back > n * BET ? 'Ça arrive. Appuie encore : ça dure rarement.' : 'Plus tu joues, plus on se rapproche de 3.63%.'));
    }
    if (sum) sum.querySelector('[data-many]').addEventListener('click', function () { many(+this.getAttribute('data-many')); });

    function label() { btn.textContent = s.free > 0 ? 'Tour gratuit (' + s.free + ' restants)' : s.bal < BET ? 'Recharger les crédits de démo' : 'Lancer (' + BET + ' crédits)'; }
    function settle(next, res, won, free) {
      Array.prototype.forEach.call(reels, function (reel, r) {
        var strip = reel.querySelector('.strip');
        strip.style.transition = 'none'; strip.style.transform = 'translateY(0)';
        strip.innerHTML = [0, 1, 2].map(function (row) { return cell(at(r, next[r] + row)); }).join('');
        Array.prototype.forEach.call(strip.children, function (c, row) { if (res.hot[r + '-' + row]) c.className = 'cell win'; });
      });
      root.querySelector('.reels').className = 'reels' + (Object.keys(res.hot).length ? ' has-win' : '');
      s.stops = next; s.bal += won; s.back += won; s.busy = false; btn.disabled = false;
      if (res.free && (!free || G.retrigger)) s.free += res.free;
      elBal.textContent = fmt(s.bal); elWin.textContent = fmt(won);
      mood(won >= BET * 10 || res.free ? 'seven' : won > BET ? 'win' : s.free === 0 && s.bal < BET ? 'rekt' : 'dealer');
      var parts = [];
      if (res.free && (!free || G.retrigger)) parts.push(res.free + ' tours gratuits à x' + G.freeSpinMultiplier + '.');
      else if (won) parts.push((free ? 'Tour gratuit, x' + G.freeSpinMultiplier + ' : gain de ' : 'Gain de ') + fmt(won) + ' crédits.');
      else parts.push('Pas de gain.');
      parts.push('Rendu jusqu’ici : ' + (s.back / s.staked * 100).toFixed(1) + '% de ' + fmt(s.staked) + ' crédits misés. À long terme, c’est 96.37%.');
      elNote.textContent = parts.join(' ');
      if (s.staked) tally();
      label();
    }
    function spin() {
      if (s.busy) return;
      if (s.free === 0 && s.bal < BET) { s.bal = START; elBal.textContent = fmt(s.bal); elNote.textContent = 'Crédits de démo rechargés. Ils sont gratuits et ne valent rien.'; label(); return; }
      var free = s.free > 0;
      if (free) s.free--; else { s.bal -= BET; s.staked += BET; }
      var next = G.reels.map(function (strip) { return Math.floor(Math.random() * strip.length); });
      var res = evaluate(next), won = res.win * (free ? G.freeSpinMultiplier : 1);
      root.querySelector('.reels').className = 'reels';
      s.busy = true; btn.disabled = true; elBal.textContent = fmt(s.bal); elWin.textContent = '0';
      if (still) { settle(next, res, won, free); return; }
      Array.prototype.forEach.call(reels, function (reel, r) {
        var strip = reel.querySelector('.strip'), n = 18 + r * 5, html = '', i;
        for (i = 0; i < n - 3; i++) html += cell(at(r, next[r] + i));
        for (i = 0; i < 3; i++) html += cell(at(r, s.stops[r] + i));
        strip.style.transition = 'none';
        strip.innerHTML = html;
        strip.style.transform = 'translateY(-' + ((n - 3) / n * 100) + '%)';
        void strip.offsetHeight;
        strip.style.transition = 'transform ' + (0.75 + r * 0.2) + 's cubic-bezier(.2,.75,.25,1)';
        strip.style.transform = 'translateY(0)';
      });
      setTimeout(function () { settle(next, res, won, free); }, 750 + 4 * 200 + 60);
    }
    btn.addEventListener('click', spin);
    label();
  });
})();
