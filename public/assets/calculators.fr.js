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
/* Degen Clubhouse calculators.
   One plain script, no dependency. `core` holds the arithmetic (also used by test.mjs),
   `views` turns results into text, and the last part wires the forms. */
(function (root) {
  'use strict';

  // ---------- odds ----------
  function amToDec(a) { return a > 0 ? 1 + a / 100 : 1 + 100 / -a; }
  function decToAm(d) { return d >= 2 ? (d - 1) * 100 : -100 / (d - 1); }
  function decToFrac(d) {
    var x = d - 1, best = null, bestErr = Infinity;
    for (var den = 1; den <= 100; den++) {
      var num = Math.round(x * den);
      if (num < 1) continue;
      var err = Math.abs(num / den - x) / x;
      if (err < 0.002) return num + '/' + den;
      if (err < bestErr) { bestErr = err; best = num + '/' + den; }
    }
    return best || '0/1';
  }
  function parseOdds(str, fmt) {
    var s = String(str == null ? '' : str).trim().replace(',', '.').replace('\u2212', '-');
    if (!s) return NaN;
    if (fmt === 'american') {
      if (!/^[+-]?\d+(\.\d+)?$/.test(s)) return NaN;
      var a = parseFloat(s);
      return Math.abs(a) >= 100 ? amToDec(a) : NaN;
    }
    if (fmt === 'fractional') {
      var m = s.match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/);
      if (m) { var den = parseFloat(m[2]); return den > 0 && parseFloat(m[1]) > 0 ? 1 + parseFloat(m[1]) / den : NaN; }
      if (/^\d+(\.\d+)?$/.test(s) && parseFloat(s) > 0) return 1 + parseFloat(s);
      return NaN;
    }
    if (!/^\d+(\.\d+)?$/.test(s)) return NaN;
    var d = parseFloat(s);
    return d > 1 ? d : NaN;
  }
  function showOdds(d, fmt) {
    if (!(d > 1) || !isFinite(d)) return '\u2014';
    if (fmt === 'american') { var a = Math.round(decToAm(d)); return (a > 0 ? '+' : '') + a; }
    if (fmt === 'fractional') return decToFrac(d);
    return d >= 10 ? d.toFixed(2) : d.toFixed(3).replace(/0$/, '');
  }

  // ---------- arithmetic ----------
  // Bets in 30 days of the live games of Engine: [share of the games above, bets]. From engine-insights.mjs, same figures as src/content/engine-insights.json
  var ENGINE_Q = [[0.5, 7550562], [1, 3888538], [2, 1628186], [3, 971614], [5, 460557], [7.5, 225510], [10, 128119], [15, 51117], [20, 27878], [25, 18369], [30, 12875], [40, 7044], [50, 4025], [60, 2072], [70, 931], [80, 331], [90, 83]];
  var core = {
    amToDec: amToDec, decToAm: decToAm, decToFrac: decToFrac, parseOdds: parseOdds, showOdds: showOdds,

    // `res`, when given, holds one result per leg: won, void (pushed or cancelled: the leg leaves the ticket) or lost.
    parlay: function (stake, legs, marginPct, res) {
      var live = legs.filter(function (d, i) { return !res || res[i] !== 'void'; }), lost = !!res && res.indexOf('lost') >= 0;
      var D = live.reduce(function (p, d) { return p * d; }, 1), pay = lost ? 0 : stake * D;
      var kept = Math.pow(1 - marginPct / 100, live.length);
      return { dec: D, payout: pay, profit: pay - stake, chance: 1 / D, fair: stake * D / kept, keeps: 1 - kept, live: live.length, lost: lost };
    },
    // A teaser: every line moves by `points` in your favour and the ticket pays one price. Lines are typed as "-8.5, +2.5, o47.5".
    teaser: function (text, points) {
      var legs = [], bad = '';
      String(text == null ? '' : text).replace(/\u2212/g, '-').split(/[,;\n]+/).forEach(function (s) {
        s = s.trim(); if (!s) return;
        var t = /^(over|under|o|u)\s*(\d+(?:\.\d+)?)$/i.exec(s), k = /^(pk|pick|0|[+-]\s*\d+(?:\.\d+)?)$/i.exec(s);
        if (t) { var o = t[1].charAt(0).toLowerCase(), n = parseFloat(t[2]); legs.push({ type: o, from: n, to: o === 'o' ? n - points : n + points, both: false }); return; }
        if (!k) { bad = bad || s; return; }
        var L = /^p/i.test(s) ? 0 : parseFloat(s.replace(/\s+/g, '')), T = L + points;
        legs.push({ type: 's', from: L, to: T, both: (L < -7 && T > -3) || (L < 3 && T > 7) });
      });
      return bad ? { error: 'Impossible de lire « ' + bad.slice(0, 20) + ' ». Écris un handicap avec son signe, comme -8.5 ou +2.5, et un total sous la forme o47.5 ou u47.5.' } : { legs: legs };
    },
    novig: function (prices) {
      var q = prices.map(function (d) { return 1 / d; });
      var total = q.reduce(function (s, x) { return s + x; }, 0);
      return { implied: q, total: total, fair: q.map(function (x) { return x / total; }), hold: 1 - 1 / total };
    },
    ev: function (d, p, stake) {
      var ev = p * (d - 1) * stake - (1 - p) * stake;
      return { ev: ev, evPct: stake ? ev / stake : 0, breakeven: 1 / d, edge: p - 1 / d };
    },
    kelly: function (d, p, bankroll, fraction) {
      var b = d - 1, f = (b * p - (1 - p)) / b;
      return { full: f, stake: bankroll * Math.max(f, 0) * fraction, evPct: p * b - (1 - p) };
    },
    // Free bet: what the ticket pays, its average value once the margin is taken out of both prices, and the bet that covers the other side.
    freeBet: function (amount, d1, d2, stakeBack) {
      var win = amount * (stakeBack ? d1 : d1 - 1), p = (1 / d1) / (1 / d1 + 1 / d2), h = win / d2;
      return { win: win, p: p, avg: win * p, share: win * p / amount, hedgeStake: h, locked: win - h };
    },
    hedge: function (stake, d1, d2) {
      var pay = stake * d1, h = pay / d2, locked = pay - stake - h, ride = stake * (d1 - 1);
      return { hedgeStake: h, locked: locked, ride: ride, giveUp: ride - locked };
    },
    arbitrage: function (a, b, total) {
      var inv = 1 / a + 1 / b;
      return { inv: inv, isArb: inv < 1, stakeA: total * (1 / a) / inv, stakeB: total * (1 / b) / inv, payout: total / inv, profit: total / inv - total, keeps: 1 - 1 / inv };
    },
    wagering: function (deposit, bonus, mult, base, rtp, contrib) {
      var amount = base === 'both' ? deposit + bonus : bonus;
      var wager = mult * amount / (contrib / 100);
      var loss = wager * (1 - rtp / 100);
      return { wager: wager, loss: loss, value: bonus - loss };
    },
    // Multiple bets. Each selection has decimal odds `d` and a result: won, placed, lost or void.
    // `sizes` lists the fold sizes covered (a Lucky 15 covers 1, 2, 3 and 4). Each-way doubles the stake: one win bet and one place bet per line.
    BETS: { single: { n: 1, sizes: [1], name: 'single' }, double: { n: 2, sizes: [2], name: 'double' }, treble: { n: 3, sizes: [3], name: 'treble' }, acca: { n: 0, sizes: null, name: 'accumulator' },
      trixie: { n: 3, sizes: [2, 3], name: 'Trixie' }, patent: { n: 3, sizes: [1, 2, 3], name: 'Patent' }, yankee: { n: 4, sizes: [2, 3, 4], name: 'Yankee' }, lucky15: { n: 4, sizes: [1, 2, 3, 4], name: 'Lucky 15' },
      canadian: { n: 5, sizes: [2, 3, 4, 5], name: 'Canadian' }, lucky31: { n: 5, sizes: [1, 2, 3, 4, 5], name: 'Lucky 31' }, heinz: { n: 6, sizes: [2, 3, 4, 5, 6], name: 'Heinz' }, lucky63: { n: 6, sizes: [1, 2, 3, 4, 5, 6], name: 'Lucky 63' },
      superheinz: { n: 7, sizes: [2, 3, 4, 5, 6, 7], name: 'Super Heinz' }, goliath: { n: 8, sizes: [2, 3, 4, 5, 6, 7, 8], name: 'Goliath' } },
    multi: function (sel, sizes, unit, eachWay, frac) {
      var n = sel.length;
      function sym(f) { var e = [1]; for (var k = 1; k <= n; k++) e.push(0); f.forEach(function (x) { for (var k = n; k >= 1; k--) e[k] += e[k - 1] * x; }); return e; }
      var win = sym(sel.map(function (s) { return s.res === 'won' ? s.d : s.res === 'void' ? 1 : 0; }));
      var place = sym(sel.map(function (s) { return s.res === 'won' || s.res === 'placed' ? 1 + (s.d - 1) * frac : s.res === 'void' ? 1 : 0; }));
      function choose(a, b) { var c = 1; for (var i = 1; i <= b; i++) c = c * (a - b + i) / i; return Math.round(c); }
      var bets = 0, back = 0, lines = [];
      sizes.forEach(function (k) { if (k < 1 || k > n) return; var c = choose(n, k), r = unit * (win[k] + (eachWay ? place[k] : 0)); bets += c; back += r; lines.push({ size: k, bets: c, returns: r }); });
      var stake = bets * unit * (eachWay ? 2 : 1);
      return { bets: bets * (eachWay ? 2 : 1), lines: lines, stake: stake, returns: back, profit: back - stake };
    },
    // ---- games of chance, as their published models describe them ----
    choose: function (n, k) { if (k < 0 || k > n) return 0; var c = 1; for (var i = 1; i <= k; i++) c = c * (n - k + i) / i; return Math.round(c); },
    // Crash: the round ends at a random multiplier. With house edge e, the chance it reaches x (x > 1) is (1 - e) / x.
    crash: function (target, edge) { return target <= 1 ? 1 : (1 - edge) / target; },
    // Mines: `tiles` squares, `mines` of them lose. Chance that `picks` reveals are all safe, and the multipliers that follow.
    mines: function (tiles, mines, picks, edge) {
      var p = core.choose(tiles - mines, picks) / core.choose(tiles, picks);
      return { p: p, fair: 1 / p, paid: (1 - edge) / p, next: picks < tiles - mines ? (tiles - mines - picks) / (tiles - picks) : 0 };
    },
    // Roulette bets: numbers covered, payout to 1. The top line (0, 00, 1, 2, 3) exists on the double-zero wheel only.
    ROULETTE: { straight: [1, 35, 'Plein, un numéro'], split: [2, 17, 'Cheval, deux numéros'], street: [3, 11, 'Transversale, trois numéros'], corner: [4, 8, 'Carré, quatre numéros'],
      topline: [5, 6, 'Top line, cinq numéros (double zéro seulement)'], sixline: [6, 5, 'Sixain, six numéros'], dozen: [12, 2, 'Douzaine ou colonne, douze numéros'], even: [18, 1, 'Rouge, noir, impair, pair, manque ou passe'] },
    roulette: function (bet, pockets) {
      var b = core.ROULETTE[bet]; if (!b || (bet === 'topline' && pockets !== 38)) return null;
      var p = b[0] / pockets, ev = p * (b[1] + 1) - 1;
      return { covered: b[0], payout: b[1], p: p, ev: ev, edge: -ev };
    },
    // Martingale at decimal odds d, starting from a first stake `base`: after each loss the next stake recovers every loss so far and wins what the first bet would have won.
    // Returns how many bets in a row the bankroll (and the table limit, if any) can cover.
    martingale: function (base, bankroll, p, d, cap) {
      var q = 1 - p, lost = 0, n = 0, stakes = [], target = base * (d - 1);
      for (;;) { var stake = (lost + target) / (d - 1); if (lost + stake > bankroll + 1e-9 || (cap > 0 && stake > cap + 1e-9) || n >= 60) break; stakes.push(stake); lost += stake; n++; }
      var bust = Math.pow(q, n);
      return { steps: n, stakes: stakes, risk: lost, bust: n ? bust : 1, target: target, evCycle: n ? target * (1 - bust) - lost * bust : 0 };
    },
    // Lottery: pick k of n, plus one bonus ball from `bonus` (0 for none). Odds of the jackpot and of matching exactly m main numbers.
    lottery: function (n, k, bonus, m) {
      var all = core.choose(n, k);
      return { jackpot: all * (bonus > 0 ? bonus : 1), match: core.choose(k, m) * core.choose(n - k, k - m) / all };
    },
    // Football scores as two independent Poisson counts with means lh and la.
    poisson: function (lh, la, max) {
      max = max || 10;
      function pm(l) { var a = [Math.exp(-l)]; for (var i = 1; i <= max; i++) a[i] = a[i - 1] * l / i; return a; }
      var H = pm(lh), A = pm(la), home = 0, draw = 0, away = 0, over = 0, btts = 0, top = [0, 0, 0], grid = [], i, j;
      for (i = 0; i <= max; i++) { grid[i] = []; for (j = 0; j <= max; j++) { var x = H[i] * A[j]; grid[i][j] = x; if (i > j) home += x; else if (i === j) draw += x; else away += x; if (i + j > 2.5) over += x; if (i && j) btts += x; if (x > top[2]) top = [i, j, x]; } }
      var tot = home + draw + away;
      return { home: home / tot, draw: draw / tot, away: away / tot, over25: over / tot, btts: btts / tot, top: top, grid: grid };
    },
    // Spot trade with a fee taken on each side. Amounts in quote currency.
    spot: function (buy, sell, amount, fee) {
      var coins = amount * (1 - fee) / buy, out = coins * sell * (1 - fee);
      return { coins: coins, proceeds: out, profit: out - amount, roi: out / amount - 1, even: buy / ((1 - fee) * (1 - fee)), fees: amount * fee + coins * sell * fee };
    },
    // Leveraged position: fees are charged on the notional at entry and at exit.
    futures: function (long, entry, exit, margin, lev, fee) {
      var size = margin * lev, qty = size / entry, gross = qty * (exit - entry) * (long ? 1 : -1), fees = size * fee + qty * exit * fee;
      return { size: size, qty: qty, gross: gross, fees: fees, net: gross - fees, roe: (gross - fees) / margin, move: exit / entry - 1, even: long ? entry * (1 + fee) / (1 - fee) : entry * (1 - fee) / (1 + fee) };
    },
    // Slot sessions on a parsed game (see slotParse): each session spins until `spins` are played or the balance cannot cover a bet.
    // `scale` multiplies every win, to move the game's return without touching how often it pays.
    slotSessions: function (m, o) {
      var seed = o.seed == null ? (Math.random() * 4294967296) >>> 0 : o.seed >>> 0;
      function rnd() { seed = (seed + 0x6D2B79F5) >>> 0; var t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
      var sim = core.slotSimulator(m, rnd), sims = o.sims, finals = [], bust = 0, ahead = 0, paths = [], every = Math.max(1, Math.floor(o.spins / 40)), before = 0, total = 0;
      for (var s = 0; s < sims; s++) {
        var bal = o.bankroll, keep = s < 24, pts = keep ? [[0, bal]] : null, dead = false, i;
        for (i = 1; i <= o.spins; i++) {
          if (bal < o.bet - 1e-9) { dead = true; break; }
          sim.step(1); var w = (sim.sum - before) * o.scale; before = sim.sum; bal += o.bet * (w - 1); total += o.bet;
          if (keep && (i % every === 0 || i === o.spins)) pts.push([i, bal]);
        }
        if (dead) { bust++; if (keep) pts.push([i - 1, bal]); }
        if (bal > o.bankroll) ahead++;
        finals.push(bal); if (keep) paths.push({ pts: pts, bust: dead });
      }
      finals.sort(function (a, b) { return a - b; });
      function q(x) { return finals[Math.min(sims - 1, Math.floor(x * sims))]; }
      return { ruin: bust / sims, ahead: ahead / sims, median: q(0.5), low: q(0.05), high: q(0.95), mean: finals.reduce(function (a, b) { return a + b; }, 0) / sims, staked: total / sims, paths: paths };
    },
    // Lookup table of the Engine platform (formerly Stake Engine): one row per round, "simulation number, weight, payout",
    // three whole numbers, the payout in hundredths of the base bet. lutNew/lutFeed group the rows by payout so that a file of any size fits.
    lutNew: function () { return { by: new Map(), rows: 0, bad: 0, firstBad: 0 }; },
    lutFeed: function (agg, text) {
      var lines = text.split('\n');
      for (var i = 0; i < lines.length; i++) {
        var l = lines[i].trim(); if (!l) continue;
        agg.rows++;
        var c = l.split(',');
        if (c.length !== 3 || !/^\d+$/.test(c[0]) || !/^\d+$/.test(c[1]) || !/^\d+$/.test(c[2])) { agg.bad++; if (!agg.firstBad) agg.firstBad = agg.rows; continue; }
        var w = +c[1], pay = +c[2];
        if (w > 0) agg.by.set(pay, (agg.by.get(pay) || 0) + w);
      }
      return agg;
    },
    // Statistics of one mode. Multipliers are in base bets; `cost` is the mode's cost multiplier.
    lutStats: function (agg, cost) {
      var e = []; agg.by.forEach(function (w, pay) { e.push([pay / 100, w]); });
      e.sort(function (a, b) { return a[0] - b[0]; });
      var W = 0, s1 = 0, s2 = 0, hitW = 0, i;
      for (i = 0; i < e.length; i++) { W += e[i][1]; s1 += e[i][0] * e[i][1]; s2 += e[i][0] * e[i][0] * e[i][1]; if (e[i][0] > 0) hitW += e[i][1]; }
      if (!(W > 0) || !(cost >= 1)) return null;
      var mean = s1 / W, sd = Math.sqrt(Math.max(0, s2 / W - mean * mean)), top = e[e.length - 1];
      function tail(t) { var a = 0; for (var k = e.length - 1; k >= 0 && e[k][0] >= t; k--) a += e[k][1]; return a / W; }
      function above(t) { var a = 0; for (var k = e.length - 1; k >= 0 && e[k][0] > t; k--) a += e[k][0] * e[k][1]; return a / W; }
      var need = W * 0.001, left = need, worst = 0;
      for (i = e.length - 1; i >= 0 && left > 0; i--) { var take = Math.min(left, e[i][1]); worst += take * e[i][0]; left -= take; }
      var a40 = above(40 * cost), a10k = above(10000 * cost);
      // Where the return comes from: the chance and the share of the RTP of each size of win, and the widest empty space above 1x
      var spread = core.BANDS.map(function () { return { p: 0, rtp: 0 }; }), jump = null;
      e.forEach(function (x, k) {
        var b = 0; while (b < core.BANDS.length - 1 && x[0] > core.BANDS[b]) b++;
        spread[b].p += x[1] / W; spread[b].rtp += x[0] * x[1] / W / cost;
        if (k && e[k - 1][0] >= 1 && (!jump || x[0] / e[k - 1][0] > jump.to / jump.from)) jump = { from: e[k - 1][0], to: x[0] };
      });
      return { spread: spread, jump: jump, rows: agg.rows, bad: agg.bad, firstBad: agg.firstBad, distinct: e.length, weight: W, cost: cost, mean: mean, rtp: mean / cost, sd: sd, sdPer: sd / cost,
        hit: hitW / W, max: top[0], pMax: top[1] / W, tails: [5000, 10000, 25000, 50000, 100000].map(tail),
        cvarAbs: worst / need, cvarPer: worst / need / cost, etl40: a40 / cost, etl10k: a10k / cost, etlSum: (a40 + a10k) / cost, etlAbs: a40 + a10k };
    },
    BANDS: [0, 1, 5, 20, 100, 1000, Infinity],
    spreadHtml: function (modes) {
      var names = ['Rien', 'Jusqu’à 1x', '1x à 5x', '5x à 20x', '20x à 100x', '100x à 1,000x', 'Plus de 1,000x'];
      return modes.map(function (m, i) {
        var top = Math.max.apply(null, m.spread.map(function (b) { return b.rtp; })) || 1;
        var rows = '<div class="sp-row sp-head"><span>Taille du gain</span><span>Fréquence</span><span>Points de RTP</span></div>' + m.spread.map(function (b, k) {
          return '<div class="sp-row"><span>' + names[k] + '</span><span>' + (b.p > 0 && b.p < 0.00005 ? '&lt;0.01%' : pct(b.p, 2)) + '</span><span>' + (b.rtp * 100).toFixed(2) + '</span><i style="transform:scaleX(' + (b.rtp / top).toFixed(3) + ')"></i></div>';
        }).join('');
        return modes.length > 1 ? '<details' + (i ? '' : ' open') + '><summary><samp>' + safe(m.name || String(i + 1)) + '</samp></summary>' + rows + '</details>' : rows;
      }).join('');
    },
    // index.json, as the documentation of 1 January 2027 describes it.
    indexCheck: function (list) {
      var out = [], seen = {}, low = Infinity;
      if (!Array.isArray(list) || !list.length) return ['index.json ne liste aucun mode'];
      list.forEach(function (m, i) {
        var name = String(m && m.name != null ? m.name : ''), key = name.toLowerCase(), who = (name || 'mode ' + (i + 1)) + ': ', file = String(m && m.weights || '').split('/').pop();
        if (!/^[A-Za-z0-9_-]{1,32}$/.test(name)) out.push(who + 'le nom doit avoir 1 à 32 lettres, chiffres, tirets ou tirets bas');
        if (seen['$' + key]) out.push(who + 'ce nom est utilisé deux fois'); seen['$' + key] = 1;
        if (!(m && m.cost >= 1)) out.push(who + 'le coût doit être de 1 ou plus'); else low = Math.min(low, +m.cost);
        if (!/\.jsonl(\.zst|\.zstd)?$/.test(String(m && m.events || ''))) out.push(who + 'le fichier events doit finir en .jsonl.zst');
        if (!file) out.push(who + 'pas de fichier weights');
      });
      if (low !== 1 && low < Infinity) out.push('le mode le moins cher doit coûter exactement 1');
      return out;
    },
    // Social mode: the terms that the documentation restricts, with the wording it suggests (read on 1 January 2027).
    SOCIAL: 'at the cost of>for|be awarded to player\u2019s accounts>appear in player\u2019s accounts|betting>play / playing|bet>play|bonus buy>bonus / feature|bought>instantly triggered|buy bonus>get bonus|buy>play|cash>coins|cost of>can be played for|credit>balance|currency>token|deposit>get coins|fund>balance|gamble>play|money>coins|paid out>win|paid>won|pay out>win / won|payer>winner|pays out>won|pays>wins|pay>win|place your bets>come and play / join in the game|purchase>play|rebet>respin|stake>play amount|total bet>total play|wager>play|withdraw>redeem|win feature>play feature',
    social: function (text, modes) {
      var map = {}, found = [], near = {}, count = 0;
      var keys = core.SOCIAL.split('|').map(function (x) { var p = x.split('>'); map[p[0]] = p[1]; return p[0]; }).sort(function (a, b) { return b.length - a.length; });
      var listed = new RegExp('(^|[^A-Za-z0-9_])(' + keys.map(function (k) { return k.replace('\u2019s', '[\u2019\']?s?[\u2019\']?').replace('currency', 'currenc(?:y|ies)').replace(/ /g, '[\\s-]+') + '(?:s(?![A-Za-z]))?'; }).join('|') + ')(?![A-Za-z0-9_])', 'gi');
      var close = /(^|[^A-Za-z0-9_])(pay[\s-]?tables?|pay[\s-]?lines?|payouts?|payments?|payable|paying|buying|purchas(?:ed|ing)|stak(?:ed|ing)|wager(?:ed|ing)|gambl(?:ed|er|ers|ing)|deposit(?:ed|ing)|withdraw(?:n|al|als|ing)|credited|funded|dollars?|euros?|USD|EUR|[$\u20ac\u00a3])(?![A-Za-z_])/gi;
      var units = [], data = null, lines = 0;
      try { data = JSON.parse(text); } catch (e) {}
      if (data && typeof data === 'object') (function walk(o, path) { Object.keys(o).forEach(function (k) { var p = path ? path + '.' + k : k; if (o[k] && typeof o[k] === 'object') walk(o[k], p); else if (typeof o[k] === 'string') units.push([p, o[k]]); }); })(data, '');
      else String(text || '').split('\n').forEach(function (l, i) { if (l.trim()) units.push([String(i + 1), l]); });
      units.forEach(function (u) {
        var s = u[1].replace(/\{[^}]*\}|<[^>]*>/g, function (x) { return x.replace(/[^\n]/g, ' '); }); lines++;
        s = s.replace(listed, function (all, before, hit) {
          var k = hit.toLowerCase().replace(/[\s-]+/g, ' ').replace('currencies', 'currency'); if (/^be awarded/.test(k)) k = 'be awarded to player\u2019s accounts'; if (!map[k]) k = k.replace(/s$/, '');
          count++; found.push({ at: u[0], word: hit, to: map[k] }); return before + hit.replace(/./g, ' ');
        });
        s.replace(close, function (all, before, hit) { near[hit.toLowerCase()] = 1; return all; });
      });
      var names = String(modes || '').split(/[\s,;]+/).filter(Boolean), bad = [];
      names.forEach(function (x) { var m = /buy|bet|pay|wager|stake|cash|gamble|purchase|money/i.exec(x); if (m) bad.push([x, m[0].toLowerCase()]); });
      return { found: found, count: count, near: Object.keys(near), lines: lines, json: !!(data && typeof data === 'object'), names: names, bad: bad };
    },
    foundHtml: function (list) {
      if (!list.length) return '';
      return '<div class="fw-row fw-head"><span>Où</span><span>Trouvé</span><span>À écrire</span></div>' + list.slice(0, 80).map(function (x) {
        return '<div class="fw-row"><samp>' + safe(x.at) + '</samp><samp class="bad">' + safe(x.word) + '</samp><samp>' + safe(x.to) + '</samp></div>';
      }).join('') + (list.length > 80 ? '<p class="lut-note">Les 80 premiers sont affichés.</p>' : '');
    },
    // The platform's checks, as its documentation stood on 24 December 2026. `modes` is a list of lutStats results.
    ENGINE: { rtpMin: 0.96, rtpMax: 0.967, sdMin: 0.6, maxWin: 1000000, maxCost: 50000, softWin: 100000, softCost: 5000, softSd: 60, cvarPer: 700, cvarAbs: 50000,
      tails: [0.05, 0.01, 0.005, 0.001, 0.0005], etl40: 0.9, etl10k: 0.8, etlSum: 1.5, etlAbs: 10000, maxModes: 20, maxRows: 10000000,
      caps: [[50000000, 500000], [25000000, 500000], [15000000, 250000], [10000000, 100000], [5000000, 50000], [1000000, 10000], [500000, 10000]] },
    engineCheck: function (modes) {
      var E = core.ENGINE, block = [], cls = {}, maxWin = 0, maxCost = 0, minCost = Infinity, eps = 1e-12;
      if (modes.length > E.maxModes) block.push('Plus de ' + E.maxModes + ' modes');
      modes.forEach(function (m) {
        var n = m.name ? m.name + ': ' : '';
        maxWin = Math.max(maxWin, m.max); maxCost = Math.max(maxCost, m.cost); minCost = Math.min(minCost, m.cost);
        if (m.rtp < E.rtpMin - eps || m.rtp > E.rtpMax + eps) block.push(n + 'RTP ' + (m.rtp * 100).toFixed(2) + '% hors de la bande 96.0% à 96.7%');
        if (m.cost === 1 && m.sd < E.sdMin) block.push(n + 'écart-type de ' + m.sd.toFixed(2) + ', sous le minimum de 0.6');
        if (m.max > E.maxWin) block.push(n + 'gain maximum au-dessus de 1,000,000x');
        if (m.cost > E.maxCost) block.push(n + 'coût au-dessus de 50,000x');
        if (m.rows > E.maxRows) block.push(n + 'plus de 10,000,000 manches');
        if (m.max <= 0) block.push(n + 'toutes les manches paient 0');
        if (m.max > E.softWin) cls.payout = 1;
        if (m.cost > E.softCost) cls.cost = 1;
        if (m.sdPer > E.softSd) cls.sd = 1;
        if (m.cvarPer > E.cvarPer || m.cvarAbs > E.cvarAbs) cls.cvar = 1;
        if (m.etl40 > E.etl40 || m.etl10k > E.etl10k || m.etlSum > E.etlSum || m.etlAbs > E.etlAbs) cls.etl = 1;
        if (m.tails.some(function (t, i) { return t > E.tails[i]; })) cls.tail = 1;
      });
      var failed = Object.keys(cls), caps = E.caps[failed.length];
      return { block: block, classes: failed, exposure: caps[0], betCost: caps[1], maxWin: maxWin, maxCost: maxCost, minCost: minCost, maxBet: Math.min(caps[0] / maxWin, caps[1] / maxCost) };
    },
    // A bonus hunt. `text` holds one bonus per line: "slot name; bet; payout" (no payout while the bonus is unopened).
    hunt: function (start, kept, text) {
      var rows = [], bad = null;
      String(text == null ? '' : text).split(/\n/).forEach(function (line, i) {
        line = line.trim(); if (!line) return;
        var p = line.split(/\s*[;\t]\s*/);
        var name = p[0], bet = parseFloat(String(p[1] == null ? '' : p[1]).replace(',', '.')), ps = String(p[2] == null ? '' : p[2]).trim(), pay = ps === '' ? null : parseFloat(ps.replace(',', '.'));
        if (!name || !(bet > 0) || (pay !== null && !(pay >= 0))) { if (bad === null) bad = i + 1; return; }
        rows.push({ name: name, bet: bet, pay: pay, x: pay === null ? null : pay / bet });
      });
      if (bad !== null) return { error: 'Bonus ' + bad + ' : il faut un nom de slot, une mise au-dessus de 0 et, une fois ouvert, un gain de 0 ou plus.' };
      if (!rows.length) return { error: 'Ajoute au moins un bonus.' };
      if (!(start > 0) || !(kept >= 0) || kept >= start) return { error: 'Indique ton solde de départ, et un solde restant avant l’ouverture qui soit plus petit.' };
      var cost = start - kept, totalBet = 0, betOpen = 0, won = 0, opened = 0, best = null, worst = null;
      rows.forEach(function (r) { totalBet += r.bet; if (r.pay !== null) { opened++; betOpen += r.bet; won += r.pay; if (!best || r.x > best.x) best = r; if (!worst || r.x < worst.x) worst = r; } });
      var betLeft = totalBet - betOpen;
      return { rows: rows, n: rows.length, opened: opened, done: opened === rows.length, cost: cost, totalBet: totalBet, betOpen: betOpen, betLeft: betLeft, won: won,
        need: cost / totalBet, avg: opened ? won / betOpen : null, left: betLeft > 0 ? Math.max(0, cost - won) / betLeft : null, balance: kept + won, pnl: kept + won - start, best: best, worst: worst };
    },
    // The hunt in chips: one pile per bonus, ten chips high when it pays the break-even multiplier. Null while unopened.
    pilesOf: function (h, need) {
      var top = 0; h.rows.forEach(function (r) { if (r.x > top) top = r.x; });
      var per = Math.max(need > 0 ? need / 10 : 0, top / 26) || 1;
      return { line: need > 0 ? need / per : 0, piles: h.rows.map(function (r) { return r.x === null ? null : r.x > 0 ? Math.max(1, Math.round(r.x / per)) : 0; }) };
    },
    // One bonus buy: its price, what it returns on average and what it costs.
    bonusBuy: function (bet, costX, rtp, buys) {
      var price = bet * costX, back = price * rtp / 100;
      return { price: price, back: back, loss: price - back, avgX: costX * rtp / 100, total: (price - back) * buys, spent: price * buys };
    },
    // A finished slot session against what the stated RTP predicts.
    session: function (spins, bet, returned, rtp) {
      var wagered = spins * bet, expected = wagered * rtp / 100;
      return { wagered: wagered, rtp: returned / wagered, net: returned - wagered, expectedNet: expected - wagered, diff: returned - expected };
    },
    houseEdge: function (edgePct, bet, pace, hours) {
      var wagered = bet * pace * hours, loss = wagered * edgePct / 100;
      return { wagered: wagered, loss: loss, perHour: hours > 0 ? loss / hours : 0 };
    },
    liquidation: function (side, entry, lev, margin, mmrPct) {
      var cushion = 1 / lev - mmrPct / 100;
      var liq = side === 'short' ? entry * (1 + cushion) : entry * (1 - cushion);
      return { liq: liq, cushion: cushion, size: margin * lev, onePct: margin * lev * 0.01 };
    },
    positionSize: function (account, riskPct, entry, stop) {
      var risk = account * riskPct / 100, per = Math.abs(entry - stop), qty = risk / per;
      return { risk: risk, qty: qty, notional: qty * entry, leverage: qty * entry / account };
    },
    impermanentLoss: function (changePct, deposit) {
      var r = 1 + changePct / 100;
      var il = 2 * Math.sqrt(r) / (1 + r) - 1;
      return { il: il, hold: deposit * (1 + r) / 2, pool: deposit * Math.sqrt(r), diff: deposit * Math.sqrt(r) - deposit * (1 + r) / 2 };
    },
    recovery: function (start, lossPct) {
      var l = lossPct / 100;
      return { left: start * (1 - l), missing: start * l, gain: 1 / (1 - l) - 1 };
    },
    // Published trading fees, read on 25 December 2026: rate x contracts x price x (1 - price), with the price in dollars.
    // Kalshi: kalshi.com/fee-schedule. Polymarket: docs.polymarket.com/trading/fees. Polymarket US: docs.polymarket.us/fees.
    PM_FEES: { 'kalshi': [0.07, 'up'], 'kalshi-mlb': [0.035, 'up'], 'kalshi-rest': [0.0175, 'up'], 'pm-5': [0.05, 'five'], 'pm-1': [0.01, 'five'],
      'us-1': [0.11, 'even'], 'us-2': [0.10, 'even'], 'us-3': [0.09, 'even'], 'us-4': [0.0695, 'even'], 'none': [0, 'up'] },
    pmFee: function (venue, contracts, price) {
      var f = core.PM_FEES[venue]; if (!f) return NaN;
      var raw = f[0] * contracts * price * (1 - price), cents = raw * 100;
      if (f[1] === 'up') return Math.ceil(cents - 1e-7) / 100;                       // to the next cent
      if (f[1] === 'five') return Math.round(raw * 1e5) / 1e5;                        // to 0.00001
      var low = Math.floor(cents), rest = cents - low;                               // to the nearest cent, a half goes to the even one
      return (Math.abs(rest - 0.5) < 1e-7 ? low + (low % 2) : Math.round(cents)) / 100;
    },
    prediction: function (priceCents, stake, p, fees) {
      var c = priceCents / 100, n = stake / c, all = n > 0 ? (stake + fees) / n : c;   // `all`: what one contract costs with its fee
      return { contracts: n, payout: n, profit: n - stake - fees, implied: c, even: all, ev: p * n - stake - fees, kelly: all < 1 ? (p - all) / (1 - all) : 0, lose: stake + fees };
    },
    // ---- slot maths: 5 reels, 3 rows, fixed lines from the left, wild on reels 2 to 5, scatter anywhere ----
    SLOT_LINES: [[2,2,2,2,2],[1,1,1,1,1],[3,3,3,3,3],[1,2,3,2,1],[3,2,1,2,3],[1,1,2,3,3],[3,3,2,1,1],[2,1,1,1,2],[2,3,3,3,2],[1,2,2,2,1],[3,2,2,2,3],[2,1,2,3,2],[2,3,2,1,2],[1,2,1,2,1],[3,2,3,2,3],[2,2,1,2,2],[2,2,3,2,2],[1,1,3,1,1],[3,3,1,3,3],[1,3,3,3,1]],
    // Turns the text of the form into a model, or returns { error }.
    slotParse: function (reelsText, paysText, nLines, scatText, freeText, mult, retrigger) {
      var words = function (t) { return String(t).trim().split(/[\s,;]+/).filter(Boolean); };
      var reels = String(reelsText).split(/\n/).map(words).filter(function (r) { return r.length; });
      if (reels.length !== 5) return { error: 'Indique exactement cinq rouleaux, un par ligne. Trouvé : ' + reels.length + '.' };
      var pays = {}, bad = '';
      String(paysText).split(/\n/).map(words).filter(function (r) { return r.length; }).forEach(function (r) {
        var v = r.slice(1).map(Number);
        if (r.length !== 4 || v.some(function (x) { return !isFinite(x) || x < 0; })) bad = bad || 'Table des gains, ligne « ' + r.join(' ') + ' » : il faut un symbole et trois gains.';
        pays[r[0]] = [0, 0, 0, v[0], v[1], v[2]];
      });
      if (bad) return { error: bad };
      if (pays.WILD || pays.SCAT) return { error: 'WILD et SCAT sont des noms réservés. Ne les mets pas dans la table des gains.' };
      var sp = words(scatText).map(Number), fs = words(freeText).map(Number);
      if (sp.length !== 3 || fs.length !== 3 || sp.concat(fs).some(function (x) { return !isFinite(x) || x < 0; })) return { error: 'Les gains de scatter et les tours gratuits demandent chacun trois nombres : pour 3, 4 et 5 scatters.' };
      if (!(nLines >= 1 && nLines <= 20) || nLines !== Math.floor(nLines)) return { error: 'Le nombre de lignes doit être un entier de 1 à 20.' };
      if (!(mult >= 0)) return { error: 'Le multiplicateur des tours gratuits doit être de zéro ou plus.' };
      for (var r = 0; r < 5; r++) {
        if (reels[r].length < 3) return { error: 'Rouleau ' + (r + 1) + ' : il faut au moins trois arrêts.' };
        for (var i = 0; i < reels[r].length; i++) {
          var x = reels[r][i], n = reels[r].length;
          if (x !== 'WILD' && x !== 'SCAT' && !pays[x]) return { error: 'Rouleau ' + (r + 1) + ', arrêt ' + (i + 1) + ': "' + x + '" n’est pas dans la table des gains.' };
          if (x === 'WILD' && r === 0) return { error: 'Le rouleau 1 contient un WILD. Ce modèle n’en met pas sur le premier rouleau.' };
          if (x === 'SCAT' && n > 3 && (reels[r][(i + 1) % n] === 'SCAT' || reels[r][(i + 2) % n] === 'SCAT')) return { error: 'Rouleau ' + (r + 1) + ' : deux SCAT à moins de trois arrêts. Laisse au moins trois arrêts entre eux.' };
        }
      }
      return { reels: reels, pays: pays, lines: core.SLOT_LINES.slice(0, nLines), scatterPays: [0, 0, 0, sp[0], sp[1], sp[2]], freeSpins: [0, 0, 0, fs[0], fs[1], fs[2]], mult: mult, retrigger: retrigger };
    },
    // Exact return from the reel counts: the formula of the Slot Math Kit workbook.
    slotExact: function (m) {
      var N = m.reels.map(function (r) { return r.length; }), line = 0;
      Object.keys(m.pays).forEach(function (sym) {
        var q = m.reels.map(function (strip, r) { return strip.filter(function (x) { return x === sym || (r > 0 && x === 'WILD'); }).length / N[r]; });
        var p3 = q[0] * q[1] * q[2] * (1 - q[3]), p4 = q[0] * q[1] * q[2] * q[3] * (1 - q[4]), p5 = q[0] * q[1] * q[2] * q[3] * q[4];
        line += p3 * m.pays[sym][3] + p4 * m.pays[sym][4] + p5 * m.pays[sym][5];
      });
      var sc = core.scatter(N, m.reels.map(function (strip) { return strip.filter(function (x) { return x === 'SCAT'; }).length; }), 3);
      var scat = 0, A = 0;
      for (var k = 3; k <= 5; k++) { scat += sc.dist[k] * m.scatterPays[k]; A += sc.dist[k] * m.freeSpins[k]; }
      var F = m.retrigger ? (A < 1 ? A / (1 - A) : Infinity) : A, base = line + scat, free = base * F * m.mult;
      return { line: line, scatter: scat, free: free, total: base + free, trigger: sc.three, freePerSpin: F };
    },
    // A simulator you advance in steps. Returns of one paid spin include the free spins it wins, in total bets.
    slotSimulator: function (m, rnd) {
      var ids = {}, list = Object.keys(m.pays).concat(['WILD', 'SCAT']); list.forEach(function (s, i) { ids[s] = i; });
      var W = ids.WILD, S = ids.SCAT, strips = m.reels.map(function (r) { return r.map(function (s) { return ids[s]; }); });
      var pay = list.map(function (s) { return m.pays[s] || null; }), L = m.lines.length, rows = m.lines.map(function (l) { return l.map(function (x) { return x - 1; }); });
      var win = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]];
      var st = { spins: 0, sum: 0, sumSq: 0, hits: 0, max: 0, triggers: 0 };
      function one() {
        var sc = 0, r, row, units = 0;
        for (r = 0; r < 5; r++) { var strip = strips[r], n = strip.length, stop = (rnd() * n) | 0; for (row = 0; row < 3; row++) { var x = strip[(stop + row) % n]; win[r][row] = x; if (x === S) sc++; } }
        for (var l = 0; l < L; l++) {
          var rw = rows[l], first = win[0][rw[0]];
          if (first === S || first === W) continue;
          var k = 1; while (k < 5 && (win[k][rw[k]] === first || win[k][rw[k]] === W)) k++;
          if (k >= 3) units += pay[first][k];
        }
        return { w: units / L + m.scatterPays[sc], sc: sc };
      }
      st.step = function (n) {
        for (var i = 0; i < n; i++) {
          var b = one(), total = b.w, left = m.freeSpins[b.sc];
          if (b.w > 0) st.hits++;
          if (left) st.triggers++;
          while (left > 0) { left--; var f = one(); total += f.w * m.mult; if (m.retrigger) left += m.freeSpins[f.sc]; if (left > 5000) break; }
          st.spins++; st.sum += total; st.sumSq += total * total; if (total > st.max) st.max = total;
        }
        return st;
      };
      return st;
    },
    // Spins needed so that a measured RTP sits within +/- tolPct points of the true one, at the z of the confidence level.
    sampleSize: function (sd, tolPct, z) {
      var n = Math.pow(z * sd / (tolPct / 100), 2);
      return { spins: Math.ceil(n), hours: Math.ceil(n) / 600 };
    },
    // Scatter count on a 5-reel window. A reel shows `rows` stops; with scatters spaced apart, it shows one with chance rows*count/length.
    scatter: function (lengths, counts, rows) {
      var dist = [1];
      for (var r = 0; r < lengths.length; r++) {
        var q = Math.min(1, rows * counts[r] / lengths[r]), next = [];
        for (var k = 0; k <= dist.length; k++) next[k] = (dist[k] || 0) * (1 - q) + (k > 0 ? dist[k - 1] * q : 0);
        dist = next;
      }
      var three = 0; for (var i = 3; i < dist.length; i++) three += dist[i];
      return { dist: dist, three: three };
    },
    ways: function (rows) { return rows.filter(function (x) { return x > 0; }).reduce(function (p, x) { return p * x; }, 1); },
    // The board of a mines game: what each number of safe picks pays, the ones around the current one, and the tiles
    gameX: function (m) { return (m < 100 ? m.toFixed(2) : m < 1e4 ? num(m, 0) : m < 1e6 ? num(m / 1e3, 0) + 'K' : num(m / 1e6, 0) + 'M') + 'x'; },
    gameStrip: function (g) {
      var h = '', k, from = Math.max(1, Math.min(g.picks - 1, g.pays.length - 4));
      for (k = from; k < from + 5 && k <= g.pays.length; k++) h += '<span' + (k === g.picks ? ' class="on"' : k < g.picks ? ' class="was"' : '') + '><small>' + k + '</small><b>' + core.gameX(g.pays[k - 1]) + '</b></span>';
      return h;
    },
    gameTiles: function (g, open) { var h = '', i; for (i = 0; i < g.tiles; i++) h += '<button type="button" class="gt' + (open.indexOf(i) >= 0 ? ' gem' : '') + '" data-i="' + i + '" aria-label="Tile ' + (i + 1) + '"></button>'; return h; },
    // Normal distribution, below x (Abramowitz and Stegun 26.2.17, error under 1e-7)
    phi: function (x) {
      var t = 1 / (1 + 0.2316419 * Math.abs(x)), d = Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI);
      var q = d * t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
      return x > 0 ? 1 - q : q;
    },
    // Balance that lasts n bets in `sure` of the cases, for a mean `mu` (negative) and a deviation `sd` per bet: a random walk that must not touch zero.
    lasts: function (n, mu, sd, sure) {
      var s = sd * Math.sqrt(n), broke = function (b) {   // both parts share one exponential, so a long series cannot overflow
        var z = (b - mu * n) / s, t = 1 / (1 + 0.2316419 * z), tail = t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429)))) / Math.sqrt(2 * Math.PI);
        return core.phi((-b - mu * n) / s) + Math.exp(-(b + mu * n) * (b + mu * n) / (2 * s * s)) * tail;
      };
      var lo = 0, hi = -mu * n + 8 * s, i, m;
      for (i = 0; i < 80; i++) { m = (lo + hi) / 2; if (broke(m) > 1 - sure) lo = m; else hi = m; }
      return hi;
    },
    // Share of the live games of Engine with more bets than `bets` in 30 days, in %, read between the known points on a logarithmic scale
    place: function (bets) {
      var q = ENGINE_Q, i, a, b, k;
      if (bets >= q[0][1]) return q[0][0];
      for (i = 1; i < q.length; i++) if (bets >= q[i][1]) { a = q[i - 1]; b = q[i]; k = Math.log(a[1] / bets) / Math.log(a[1] / b[1]); return a[0] + k * (b[0] - a[0]); }
      return q[q.length - 1][0];
    },
    // Chance of at least one run of k straight losses in n bets, each won with probability p.
    streak: function (p, n, k) {
      var q = 1 - p, s = [], hit = 0, i, j;
      for (j = 0; j < k; j++) s[j] = 0;
      s[0] = 1;
      for (i = 0; i < n; i++) {
        var ns = []; for (j = 0; j < k; j++) ns[j] = 0;
        for (j = 0; j < k; j++) { ns[0] += s[j] * p; if (j + 1 === k) hit += s[j] * q; else ns[j + 1] += s[j] * q; }
        s = ns;
      }
      return { prob: hit, single: Math.pow(q, k) };
    },
    dutch: function (prices, total) {
      var inv = prices.map(function (d) { return 1 / d; }), sum = inv.reduce(function (a, b) { return a + b; }, 0);
      return { stakes: inv.map(function (x) { return total * x / sum; }), payout: total / sum, profit: total / sum - total, book: sum };
    },
    // pot = what is in the middle including the bet you face; call = what it costs to continue.
    potOdds: function (pot, call, outs, street) {
      var need = call / (pot + call);
      var eq = street === 'flop' ? 1 - ((47 - outs) / 47) * ((46 - outs) / 46) : outs / 46;
      return { need: need, equity: eq, ev: eq * pot - (1 - eq) * call, ratio: pot / call };
    },
    // Monte Carlo: flat one-unit stakes, a run stops when it cannot cover a unit.
    // Face of the mascot next to a result: lost (cannot be calculated), rekt (more likely broke than not, or liquidated), tilt (chasing losses), smirk (the house keeps a tenth or more), doubt (the rest)
    mood: function (slug, out) {
      var big = 0; if (out.error) return 'lost';
      for (var k in out) if (out[k] && out[k].cut > big) big = out[k].cut;
      return out._broke >= 0.5 ? 'rekt' : slug === 'martingale-calculator' ? 'tilt' : big >= 0.1 ? 'smirk' : 'doubt';
    },
    ruin: function (o) {
      var seed = o.seed == null ? (Math.random() * 4294967296) >>> 0 : o.seed >>> 0;
      function rnd() { seed = (seed + 0x6D2B79F5) >>> 0; var t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
      var sims = o.sims || 2000, win = o.d - 1, finals = [], ruined = 0, paths = [];
      var step = Math.max(1, Math.ceil(o.bets / 150));
      for (var s = 0; s < sims; s++) {
        var b = o.units, keep = s < 24, path = keep ? [[0, b]] : null;
        for (var i = 1; i <= o.bets; i++) {
          if (b < 1) break;
          b += rnd() < o.p ? win : -1;
          if (keep && (i % step === 0 || i === o.bets || b < 1)) path.push([i, b]);
        }
        if (b < 1) ruined++;
        finals.push(b);
        if (keep) paths.push({ pts: path, bust: b < 1 });
      }
      finals.sort(function (x, y) { return x - y; });
      function q(f) { return finals[Math.min(finals.length - 1, Math.floor(f * finals.length))]; }
      return { ruin: ruined / sims, median: q(0.5), low: q(0.05), high: q(0.95), evPerBet: o.p * win - (1 - o.p), paths: paths, step: step };
    },
  };

  // ---------- formatting ----------
  var usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
  function money(x) { return isFinite(x) ? usd.format(Math.abs(x) < 0.005 ? 0 : x) : '\u2014'; }
  function signed(x) { return (x > 0.004 ? '+' : '') + money(x); }
  function pct(x, dp) { return isFinite(x) ? (x * 100).toFixed(dp == null ? 1 : dp) + '%' : '\u2014'; }
  function num(x, dp) { return isFinite(x) ? x.toLocaleString('en-US', { maximumFractionDigits: dp == null ? 2 : dp, minimumFractionDigits: 0 }) : '\u2014'; }
  function units(x) { return num(x, 1) + (Math.abs(x) === 1 ? ' unité' : ' unités'); }
  var ok = function () { for (var i = 0; i < arguments.length; i++) if (!isFinite(arguments[i])) return false; return true; };
  var BAD = { error: 'Vérifie les champs en surbrillance. Chacun demande un nombre valide.' };

  // ---------- views: values in, text out ----------
  var FOLD = ['', 'simples', 'doubles', 'triples', 'quadruples', 'quintuples', 'sextuples', 'septuples', 'octuples'];
  function betView(v, type, eachWay) {
    var legs = v.legs || [], res = v.res || [], n = legs.length;
    if (!ok(v.stake) || v.stake <= 0 || legs.some(function (d) { return !isFinite(d); })) return BAD;
    var spec = core.BETS[type], sizes, name;
    if (type === 'rr') {
      sizes = v.by === 'all' ? [] : String(v.by).split('+').map(Number);
      if (v.by === 'all') for (var k = 2; k <= n; k++) sizes.push(k);
      if (n < 3) return { error: 'Un round robin demande au moins trois sélections.' };
      if (sizes.some(function (k) { return k > n; })) return { error: 'Ajoute des sélections : ce round robin en demande au moins ' + Math.max.apply(null, sizes) + '.' };
      name = 'round robin';
    } else {
      if (!spec) return BAD;
      if (spec.n && n !== spec.n) return { error: 'Un ' + spec.name + ' demande ' + spec.n + ' sélection' + (spec.n > 1 ? 's' : '') + '. Tu en as ' + n + '.' };
      if (!spec.n && n < 2) return { error: 'Un combiné demande au moins deux sélections.' };
      sizes = spec.sizes || [n]; name = spec.name;
    }
    var frac = eachWay ? 1 / (parseFloat(v.terms) || 4) : 0;
    var r = core.multi(legs.map(function (d, i) { return { d: d, res: res[i] || 'won' }; }), sizes, v.stake, eachWay, frac);
    var parts = r.lines.map(function (l) { return type === 'rr' ? l.bets + (l.bets === 1 ? ' combiné de ' : ' combinés de ') + l.size : l.bets + ' ' + (l.size <= 8 ? FOLD[l.size] : (l.bets === 1 ? 'combiné de ' : 'combinés de ') + l.size).replace(/s$/, l.bets === 1 ? '' : 's'); }).join(', ');
    return { bets: r.bets + (eachWay ? ' (' + r.bets / 2 + ' gagnant, ' + r.bets / 2 + ' placé)' : '') + (r.lines.length > 1 || type === 'rr' ? ': ' + parts : ''), outlay: money(r.stake), returns: money(r.returns),
      profit: { v: signed(r.profit), tone: r.profit < 0 ? 'red' : '' } };
  }
  var CLASS = { payout: 'gain maximum', cost: 'multiplicateur de coût', sd: 'volatilité', cvar: 'CVaR', etl: 'expected tail liability', tail: 'probabilité de queue' };
  function safe(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function oneIn(p) { return p > 0 ? '1 manche sur ' + num(1 / p, 0) : 'jamais'; }
  // modes: [{name, cost, agg}] -> the rows of the checker. With several modes, RTP and the other per-mode rows show the worst case.
  function engineView(modes, wrong) {
    var stats = [], bad = 0, firstBad = 0, i;
    for (i = 0; i < modes.length; i++) {
      var st = core.lutStats(modes[i].agg, modes[i].cost);
      if (!st) return { error: modes[i].agg.rows ? 'Aucune ligne valide. Chaque ligne demande trois entiers : numéro de simulation, poids, gain. Le multiplicateur de coût doit être de 1 ou plus.' : 'Charge une lookup table ou colles-en une.' };
      st.name = modes[i].name || ''; stats.push(st); bad += st.bad; if (!firstBad && st.firstBad) firstBad = st.firstBad;
    }
    var g = core.engineCheck(stats), many = stats.length > 1, gap = null;
    g.block = g.block.concat(wrong || []);
    stats.forEach(function (m) { if (m.jump && (!gap || m.jump.to / m.jump.from > gap.jump.to / gap.jump.from)) gap = m; });
    function worst(f) { return stats.slice().sort(function (a, b) { return f(b) - f(a); })[0]; }
    var off = worst(function (m) { return Math.max(core.ENGINE.rtpMin - m.rtp, m.rtp - core.ENGINE.rtpMax); }), base = stats.filter(function (m) { return m.cost === 1; });
    var quiet = base.length ? base.slice().sort(function (a, b) { return a.sd - b.sd; })[0] : null, big = worst(function (m) { return m.max; }), rare = worst(function (m) { return -m.hit; });
    var cv = worst(function (m) { return m.cvarPer; }), et = worst(function (m) { return m.etl40; });
    var tails = [5000, 10000, 25000, 50000, 100000].map(function (t, k) { var p = Math.max.apply(null, stats.map(function (m) { return m.tails[k]; })); return { t: t, p: p, over: p > core.ENGINE.tails[k] }; });
    var seen = tails.filter(function (x) { return x.p > 0; }), tag = function (m) { return many && m.name ? ' (' + m.name + ')' : ''; };
    var rows = stats.reduce(function (a, m) { return a + m.rows; }, 0);
    return {
      verdict: g.block.length ? { v: 'Bloqué : ' + g.block[0] + (g.block.length > 1 ? ', et ' + (g.block.length - 1) + ' de plus' : ''), tone: 'red' } : 'Conforme',
      rtp: { v: pct(off.rtp, 2) + tag(off) + ', bande 96.0% à 96.7%', tone: off.rtp < core.ENGINE.rtpMin - 1e-12 || off.rtp > core.ENGINE.rtpMax + 1e-12 ? 'red' : '' },
      sd: quiet ? { v: num(quiet.sd, 2) + tag(quiet) + ', minimum 0.6 pour un mode 1x', tone: quiet.sd < 0.6 ? 'red' : '' } : { v: 'Aucun mode 1x chargé. Le mode le moins cher doit coûter 1x.', tone: many ? 'red' : '' },
      maxwin: { v: num(big.max, 2) + 'x' + tag(big) + ', ' + oneIn(big.pMax), tone: big.max > core.ENGINE.maxWin ? 'red' : '' },
      hit: num(rare.hit * 100, 2) + '% des manches paient' + tag(rare) + (rare.hit < 0.02 ? ', plus rare que le repère de 1 sur 50' : ''),
      size: num(rows, 0) + ' ligne' + (rows === 1 ? '' : 's') + (many ? ' dans ' + stats.length + ' modes' : ', ' + num(stats[0].distinct, 0) + ' gains différents') + (bad ? '. ' + num(bad, 0) + ' illisibles, la première à la ligne ' + num(firstBad, 0) : ''),
      tails: seen.length ? { v: seen.map(function (x) { return num(x.t, 0) + 'x ou plus : ' + oneIn(x.p) + (x.over ? ' (au-dessus de la limite)' : ''); }).join('. '), tone: g.classes.indexOf('tail') >= 0 ? 'red' : '' } : 'Aucune manche ne paie 5,000x ou plus',
      cvar: { v: num(cv.cvarPer, 1) + 'x par mise' + tag(cv) + ', limite 700', tone: g.classes.indexOf('cvar') >= 0 ? 'red' : '' },
      etl: { v: num(et.etl40, 3) + ' au-dessus de 40x' + tag(et) + ', limite 0.9', tone: g.classes.indexOf('etl') >= 0 ? 'red' : '' },
      classes: { v: g.classes.length ? g.classes.length + ' sur 6 en échec : ' + g.classes.map(function (k) { return CLASS[k]; }).join(', ') : 'Aucune des 6 en échec', tone: g.classes.length ? 'red' : '' },
      caps: money(g.exposure).replace('.00', '') + ' d’exposition, ' + money(g.betCost).replace('.00', '') + ' de coût de mise',
      maxbet: g.maxBet >= 1000 ? 'Le plus grand modèle, $1,000 par mise, passe' : g.maxBet >= 1 ? 'Jusqu’à ' + money(g.maxBet) + ' par mise, les plafonds sont respectés' : { v: money(g.maxBet) + ' : sous le $1 du plus petit modèle', tone: 'red' },
      gap: gap ? 'Rien ne paie entre ' + num(gap.jump.from, 2) + 'x et ' + num(gap.jump.to, 2) + 'x' + tag(gap) : 'Aucun gain au-dessus de 1x',
      _modes: stats, _spread: stats
    };
  }
  function roundsRow(p, n, k) { return n >= k ? pct(core.streak(p, Math.floor(n), k).prob, 1) : '\u2014'; }
  var views = {
    'parlay-calculator': function (v) {
      if (!ok(v.stake, v.margin) || v.legs.some(function (d) { return !isFinite(d); })) return BAD;
      var r = core.parlay(v.stake, v.legs, v.margin, v.res), out = v.legs.length - r.live;
      return {
        payout: money(r.payout), profit: r.lost ? { v: signed(r.profit), tone: 'red' } : money(r.profit),
        counted: { v: r.lost ? 'Une sélection perdue, donc le ticket perd' : !r.live ? 'Aucune. La mise est rendue' : r.live + ' sur ' + v.legs.length + (r.live === 1 ? ', payé comme un pari simple' : ''), hide: !r.lost && !out },
        odds: showOdds(r.dec, v.fmt) + (v.fmt === 'decimal' || !r.live ? '' : ' (' + showOdds(r.dec, 'decimal') + ' en décimal)'),
        chance: { v: pct(r.chance, r.chance < 0.01 ? 2 : 1), hide: r.lost || !r.live }, fair: { v: money(r.fair), hide: r.lost || !r.live },
        keeps: { v: pct(r.keeps) + ' de ta mise', cut: r.keeps },
      };
    },
    'teaser-calculator': function (v) {
      if (!ok(v.stake, v.price, v.points, v.p) || v.stake <= 0 || v.points <= 0 || v.p < 0 || v.p > 100) return BAD;
      var t = core.teaser(v.lines, v.points); if (t.error) return t;
      var n = t.legs.length; if (n < 2) return { error: 'Un teaser demande au moins deux lignes, séparées par des virgules.' };
      var line = function (l) { var x = num(Math.abs(l.to), l.to % 1 ? (l.to * 2 % 1 ? 2 : 1) : 0); return l.type === 's' ? (l.to > 0 ? '+' : l.to < 0 ? '-' : '') + (l.to === 0 ? 'PK' : x) : (l.type === 'o' ? 'plus de ' : 'moins de ') + (l.to < 0 ? '-' : '') + x; };
      var need = Math.pow(1 / v.price, 1 / n), hit = Math.pow(v.p / 100, n), e = core.ev(v.price, hit, v.stake), both = t.legs.filter(function (l) { return l.both; }).length, sp = t.legs.filter(function (l) { return l.type === 's'; }).length;
      return {
        payout: money(v.stake * v.price), profit: money(v.stake * (v.price - 1)), lines: t.legs.map(line).join(', '),
        need: pct(need, 2) + ' par sélection', each: showOdds(1 / need, v.fmt),
        keys: { v: both + ' sur ' + sp, hide: !sp }, chance: pct(hit, 1),
        ev: { v: signed(e.ev), tone: e.ev < -0.004 ? 'red' : '' },
      };
    },
    'no-vig-calculator': function (v) {
      if (!ok(v.a, v.b)) return BAD;
      var three = isFinite(v.c), r = core.novig(three ? [v.a, v.b, v.c] : [v.a, v.b]);
      return {
        fairA: pct(r.fair[0], 2), fairB: pct(r.fair[1], 2), fairC: three ? pct(r.fair[2], 2) : { v: '', hide: true },
        oddsA: showOdds(1 / r.fair[0], v.fmt), oddsB: showOdds(1 / r.fair[1], v.fmt),
        total: pct(r.total, 2), hold: pct(r.hold, 2) + ' de l’argent misé',
      };
    },
    'expected-value-calculator': function (v) {
      if (!ok(v.odds, v.p, v.stake)) return BAD;
      var r = core.ev(v.odds, v.p / 100, v.stake);
      return {
        ev: { v: signed(r.ev), tone: r.ev < -0.004 ? 'red' : 'mark' }, evpct: (r.evPct > 0 ? '+' : '') + pct(r.evPct),
        breakeven: pct(r.breakeven), edge: (r.edge > 0 ? '+' : '') + (r.edge * 100).toFixed(1) + ' points',
      };
    },
    'kelly-criterion-calculator': function (v) {
      if (!ok(v.odds, v.p, v.bankroll)) return BAD;
      var r = core.kelly(v.odds, v.p / 100, v.bankroll, parseFloat(v.fraction));
      return {
        stake: r.full > 0 ? money(r.stake) : '$0.00, aucun avantage à cette cote',
        full: pct(Math.max(r.full, 0), 2), edge: (r.evPct > 0 ? '+' : '') + pct(r.evPct) + ' de la mise',
        lose: pct(1 - v.p / 100) + ' du temps',
      };
    },
    'hedge-calculator': function (v) {
      if (!ok(v.stake, v.odds, v.hedge)) return BAD;
      var r = core.hedge(v.stake, v.odds, v.hedge);
      return {
        hstake: money(r.hedgeStake), locked: { v: signed(r.locked), tone: r.locked < 0 ? 'red' : '' },
        nohedge: signed(r.ride), giveup: money(r.giveUp),
      };
    },
    'free-bet-calculator': function (v) {
      if (!ok(v.amount, v.odds, v.other) || v.amount <= 0) return BAD;
      var r = core.freeBet(v.amount, v.odds, v.other, v.back === 'yes');
      return { avg: money(r.avg), share: pct(r.share, 1), win: money(r.win), chance: pct(r.p, 1), hstake: money(r.hedgeStake), locked: { v: signed(r.locked), tone: r.locked < 0 ? 'red' : '' } };
    },
    'arbitrage-calculator': function (v) {
      if (!ok(v.a, v.b, v.total)) return BAD;
      var r = core.arbitrage(v.a, v.b, v.total);
      if (!r.isArb) return {
        verdict: { v: 'Pas d’arbitrage. Le marché garde ' + pct(r.keeps, 2), tone: 'red' },
        stakeA: '\u2014', stakeB: '\u2014', payout: '\u2014', profit: '\u2014',
      };
      return {
        verdict: { v: 'Arbitrage : ' + pct(r.profit / v.total, 2) + ' de rendement', tone: 'mark' },
        stakeA: money(r.stakeA), stakeB: money(r.stakeB), payout: money(r.payout), profit: signed(r.profit),
      };
    },
    'wagering-requirement-calculator': function (v) {
      if (!ok(v.deposit, v.bonus, v.mult, v.rtp, v.contrib) || v.contrib <= 0) return BAD;
      var r = core.wagering(v.deposit, v.bonus, v.mult, v.base, v.rtp, v.contrib);
      return {
        wager: money(r.wager), loss: money(r.loss),
        value: { v: signed(r.value), tone: r.value < 0 ? 'red' : '' },
        verdict: r.value > 0 ? 'Intéressant en moyenne, si tu peux respecter les autres conditions.' : 'En moyenne, débloquer ce bonus coûte plus que le bonus.',
      };
    },
    'bet-calculator': function (v) { return betView(v, v.type, v.ew === 'ew'); },
    'lucky-15-calculator': function (v) { return betView(v, v.type, v.ew === 'ew'); },
    'accumulator-calculator': function (v) { return betView(v, 'acca', v.ew === 'ew'); },
    'each-way-calculator': function (v) { return betView(v, 'single', true); },
    'round-robin-calculator': function (v) { return betView(v, 'rr', false); },
    'crash-game-calculator': function (v) {
      if (!ok(v.target, v.edge, v.bet, v.rounds) || v.target <= 1 || v.edge < 0 || v.edge >= 100 || v.bet <= 0 || v.rounds < 1) return BAD;
      var e = v.edge / 100, p = core.crash(v.target, e), n = Math.floor(v.rounds), pts = [], top = Math.max(10, v.target * 2), x;
      for (x = 1; x <= top + 1e-9; x += top / 60) pts.push([x, x <= 1 ? 1 : core.crash(x, e) * 100]);
      pts[0] = [1, (1 - e) * 100];
      return { reach: pct(p, 2), miss: pct(1 - p, 2), win: money(v.bet * (v.target - 1)), ev: { v: signed(v.bet * (p * v.target - 1)), tone: 'red' }, cost: { v: money(v.bet * n * e) + ' sur ' + num(n, 0) + ' manches', tone: 'red' },
        streak: roundsRow(p, n, 10), rtp: pct(1 - e, 2) + ' quel que soit l’objectif',
        _plot: { type: 'line', pts: pts, mark: [v.target, p * 100], x0: '1x', x1: num(top, 0) + 'x', y1: '100%' } };
    },
    'dice-game-calculator': function (v) {
      if (!ok(v.chance, v.edge, v.bet, v.rolls) || v.chance <= 0 || v.chance >= 100 || v.edge < 0 || v.edge >= 100 || v.bet <= 0 || v.rolls < 1) return BAD;
      var p = v.chance / 100, e = v.edge / 100, mult = (1 - e) / p, n = Math.floor(v.rolls);
      if (mult <= 1) return { error: 'À cette probabilité, le retour ne dépasse pas la mise. Baisse la probabilité de gain.' };
      return { mult: mult.toFixed(4) + 'x', fair: (1 / p).toFixed(4) + 'x', win: money(v.bet * (mult - 1)), ev: { v: signed(-v.bet * e), tone: 'red' }, cost: { v: money(v.bet * n * e) + ' sur ' + num(n, 0) + ' lancers', tone: 'red' }, streak: roundsRow(p, n, 10), _game: { over: +(100 - v.chance).toFixed(2), mult: mult, win: v.bet * (mult - 1), bet: v.bet } };
    },
    'mines-calculator': function (v) {
      var T = Math.floor(v.tiles), M = Math.floor(v.mines), K = Math.floor(v.picks);
      if (!ok(v.tiles, v.mines, v.picks, v.edge, v.bet) || T < 2 || T > 100 || M < 1 || M >= T || K < 0 || v.edge < 0 || v.edge >= 100 || v.bet <= 0) return BAD;
      if (K > T - M) return { error: 'Il n’y a que ' + (T - M) + ' cases sûres. Baisse le nombre de cases à ouvrir.' };
      var e = v.edge / 100, r = core.mines(T, M, K, e), bars = [], k;
      for (k = 1; k <= Math.min(T - M, 12); k++) bars.push([String(k), core.mines(T, M, k, e).p * 100, k === K ? 'hot' : '']);
      if (!K) r = { p: 1, paid: 1, fair: 1, next: (T - M) / T };   // nothing opened yet: the bet itself
      var pays = []; for (k = 1; k <= T - M; k++) pays.push(core.mines(T, M, k, e).paid);
      return { _game: { tiles: T, mines: M, picks: K, pays: pays, bet: v.bet }, win: money(v.bet * (r.paid - 1)), safe: pct(r.p, r.p < 0.01 ? 3 : 2), odds: '1 sur ' + num(1 / r.p, 2), paid: r.paid.toFixed(2) + 'x', fair: r.fair.toFixed(2) + 'x', cash: money(v.bet * r.paid), next: K < T - M ? pct(r.next, 1) : 'Plus aucune case sûre',
        ev: { v: signed(K ? -v.bet * e : 0), tone: 'red' }, _plot: { type: 'bars', bars: bars, unit: '%', x0: 'Cases' } };
    },
    'rank-wager-calculator': function (v) {
      if (!ok(v.left, v.edge, v.chance, v.bet, v.counts, v.reward) || v.left <= 0 || v.edge <= 0 || v.edge >= 50 || v.chance < 1 || v.chance > 98 || v.bet <= 0 || v.counts <= 0 || v.counts > 100 || v.reward < 0) return BAD;
      var e = v.edge / 100, p = v.chance / 100, mult = (1 - e) / p, total = v.left / (v.counts / 100), n = Math.ceil(total / v.bet), cost = total * e;
      if (mult <= 1) return { error: 'À cette probabilité, le retour ne dépasse pas la mise. Baisse la probabilité de gain.' };
      if (n > 1e7) return { error: 'Cela fait plus de 10 millions de paris. Augmente la mise.' };
      var need = v.bet + core.lasts(n, -v.bet * e, v.bet * mult * Math.sqrt(p * (1 - p)), 0.95), net = v.reward - cost;
      return { cost: { v: money(cost), tone: 'red' }, need: money(Math.min(need, total)), total: money(total), rolls: num(n, 0), mult: mult.toFixed(4) + 'x', net: { v: signed(net), tone: net < 0 ? 'red' : '' },
        _plot: { type: 'bars', bars: [['1%', 1], ['2.7%', 2.7], ['3.5%', 3.5], ['4%', 4], ['6%', 6]].map(function (x) { return [x[0], total * x[1] / 100, Math.abs(x[1] - v.edge) < 0.001 ? 'hot' : '']; }), unit: '$', x0: 'Avantage de la maison' } };
    },
    'roulette-payout-calculator': function (v) {
      if (!ok(v.stake) || v.stake <= 0) return BAD;
      var pockets = v.wheel === 'american' ? 38 : 37, r = core.roulette(v.bet, pockets);
      if (!r) return { error: 'La top line n’existe que sur la roulette à double zéro.' };
      return { payout: r.payout + ' contre 1', win: money(v.stake * r.payout), ret: money(v.stake * (r.payout + 1)), chance: pct(r.p, 2) + ', ' + r.covered + ' sur ' + pockets + ' cases', fair: num(1 / r.p - 1, 2) + ' contre 1',
        edge: { v: pct(r.edge, 2), tone: 'red' }, loss: { v: money(v.stake * r.edge) + ' par tour, ' + money(v.stake * r.edge * 100) + ' pour 100 tours', tone: 'red' } };
    },
    'martingale-calculator': function (v) {
      if (!ok(v.base, v.bankroll, v.p, v.odds, v.rounds) || v.base <= 0 || v.bankroll <= 0 || v.p <= 0 || v.p >= 100 || v.rounds < 1 || v.rounds > 100000) return BAD;
      var p = v.p / 100, cap = isFinite(v.cap) && v.cap > 0 ? v.cap : 0, r = core.martingale(v.base, v.bankroll, p, v.odds, cap);
      if (!r.steps) return { error: 'La bankroll ne couvre pas la première mise.' };
      var n = Math.floor(v.rounds), hit = n >= r.steps ? core.streak(p, n, r.steps).prob : 0, edge = 1 - p * v.odds;
      return { steps: r.steps + ' d’affilée', last: money(r.stakes[r.steps - 1]) + ' pour gagner ' + money(r.target), risk: { v: money(r.risk), tone: 'red' }, once: '1 sur ' + num(1 / r.bust, r.bust > 0.1 ? 1 : 0),
        hit: { v: pct(hit, 1) + ' sur ' + num(n, 0) + ' paris', tone: 'red' }, cycle: { v: signed(r.evCycle), tone: r.evCycle < 0 ? 'red' : '' }, edge: pct(edge, 2) + ' de chaque mise',
        _plot: { type: 'bars', bars: r.stakes.slice(0, 14).map(function (s, i) { return [String(i + 1), s, i === Math.min(r.steps, 14) - 1 ? 'hot' : '']; }), unit: '$', x0: 'Mise dans la série' } };
    },
    'lottery-odds-calculator': function (v) {
      var n = Math.floor(v.n), k = Math.floor(v.k), b = Math.floor(v.bonus) || 0, m = Math.floor(v.match), t = Math.floor(v.tickets);
      if (!ok(v.n, v.k, v.match, v.tickets) || n < 2 || n > 99 || k < 1 || k >= n || b < 0 || b > 99 || t < 1) return BAD;
      if (m > k || m < 0) return { error: 'Tu ne peux pas trouver plus de numéros que tu n’en choisis.' };
      var r = core.lottery(n, k, b, m), years = r.jackpot / (t * 52);
      return { jackpot: '1 sur ' + num(r.jackpot, 0), pct: (100 / r.jackpot).toExponential(2).replace('e-', ' × 10^-') + '%', combos: num(core.choose(n, k), 0) + (b ? ' × ' + b + ' boules bonus' : ''),
        match: r.match > 0 ? '1 sur ' + num(1 / r.match, r.match > 0.01 ? 1 : 0) : 'Impossible', wait: num(years, 0) + ' ans à ' + num(t, 0) + ' par semaine', half: num(Math.log(2) * r.jackpot / (t * 52), 0) + ' ans pour 50% de chances' };
    },
    'poisson-calculator': function (v) {
      if (!ok(v.home, v.away) || v.home < 0 || v.away < 0 || v.home > 8 || v.away > 8) return BAD;
      var r = core.poisson(v.home, v.away, 12), f = function (p) { return pct(p, 1) + ', cote juste ' + (p > 0 ? num(1 / p, 2) : '\u2014'); };
      return { home: f(r.home), draw: f(r.draw), away: f(r.away), over: f(r.over25), under: f(1 - r.over25), btts: f(r.btts), top: r.top[0] + '-' + r.top[1] + ', ' + pct(r.top[2], 1),
        _plot: { type: 'grid', cells: r.grid.slice(0, 6).map(function (row) { return row.slice(0, 6).map(function (x) { return x * 100; }); }), x0: 'Buts extérieur', y0: 'Buts domicile' } };
    },
    'crypto-profit-calculator': function (v) {
      if (!ok(v.buy, v.sell, v.amount, v.fee) || v.buy <= 0 || v.sell < 0 || v.amount <= 0 || v.fee < 0 || v.fee >= 50) return BAD;
      var r = core.spot(v.buy, v.sell, v.amount, v.fee / 100);
      return { profit: { v: signed(r.profit), tone: r.profit < 0 ? 'red' : '' }, roi: (r.roi > 0 ? '+' : '') + pct(r.roi, 2), proceeds: money(r.proceeds), coins: num(r.coins, 6), fees: money(r.fees), even: money(r.even) };
    },
    'futures-pnl-calculator': function (v) {
      if (!ok(v.entry, v.exit, v.margin, v.lev, v.fee) || v.entry <= 0 || v.exit <= 0 || v.margin <= 0 || v.lev < 1 || v.lev > 1000 || v.fee < 0 || v.fee >= 10) return BAD;
      var r = core.futures(v.side !== 'short', v.entry, v.exit, v.margin, v.lev, v.fee / 100);
      return { net: { v: signed(r.net), tone: r.net < 0 ? 'red' : '' }, roe: { v: (r.roe > 0 ? '+' : '') + pct(r.roe, 2) + ' de la marge', tone: r.roe < 0 ? 'red' : '' }, gross: signed(r.gross), fees: money(r.fees), size: money(r.size),
        move: (r.move > 0 ? '+' : '') + pct(r.move, 2), even: money(r.even), _broke: r.roe <= -1 ? 1 : 0, wipe: r.roe <= -1 ? 'Ce mouvement dépasse la marge : la position serait liquidée avant' : pct(1 / v.lev, 2) + ' contre toi, avant frais et marge de maintien' };
    },
    'slot-bankroll-simulator': function (v) {
      if (!ok(v.bankroll, v.bet, v.spins, v.rtp) || v.bankroll <= 0 || v.bet <= 0 || v.spins < 1 || v.rtp <= 0 || v.rtp > 100 || v.bet > v.bankroll) return BAD;
      var m = core.slotParse(v.reels, v.vol === 'high' ? v.paysHigh : v.paysLow, 20, '2 10 50', '10 15 25', 2, true);
      if (m.error) return { error: m.error };
      var spins = Math.min(5000, Math.floor(v.spins)), base = core.slotExact(m).total, sims = Math.max(200, Math.min(2000, Math.floor(1500000 / spins)));
      var r = core.slotSessions(m, { bankroll: v.bankroll, bet: v.bet, spins: spins, scale: v.rtp / 100 / base, sims: sims, seed: v.seed });
      return { _broke: r.ruin, ruin: { v: pct(r.ruin, 1), tone: 'red' }, median: money(r.median), range: money(r.low) + ' à ' + money(r.high), ahead: pct(r.ahead, 1), mean: money(r.mean), cost: { v: money(r.staked * (1 - v.rtp / 100)) + ' sur ' + money(r.staked) + ' misés', tone: 'red' }, runs: num(sims, 0) + ' sessions d’au plus ' + num(spins, 0) + ' tours',
        _chart: { r: r, units: v.bankroll, bets: spins, word: 'Tour' } };
    },
    'stake-engine-math-checker': function (v) {
      if (!ok(v.cost) || v.cost < 1) return { error: 'Le multiplicateur de coût doit être de 1 ou plus.' };
      return engineView([{ name: '', cost: v.cost, agg: core.lutFeed(core.lutNew(), v.rows || '') }]);
    },
    'social-mode-word-checker': function (v) {
      if (!String(v.text || '').trim()) return { error: 'Colle les textes de ton jeu.' };
      var r = core.social(v.text, v.modes);
      return { _found: r.found,
        verdict: r.count ? { v: num(r.count, 0) + (r.count === 1 ? ' mot à remplacer' : ' mots à remplacer'), tone: 'red' } : 'Aucun mot de la liste',
        near: r.near.length ? r.near.join(', ') : 'Aucun',
        names: !r.names.length ? 'Aucun indiqué' : r.bad.length ? { v: r.bad.map(function (b) { return b[0] + ' contient ' + b[1]; }).join(', '), tone: 'red' } : 'Aucun mot interdit',
        size: num(r.lines, 0) + (r.json ? (r.lines === 1 ? ' texte dans le fichier' : ' textes dans le fichier') : (r.lines === 1 ? ' ligne' : ' lignes')) };
    },
    'stake-engine-payout-calculator': function (v) {
      if (!ok(v.bets, v.rtp, v.actual) || v.bets <= 0 || v.rtp <= 0 || v.rtp >= 100 || v.actual < 0) return BAD;
      var net = v.dist === 'network', expected = v.bets * (1 - v.rtp / 100), real = v.bets * (1 - v.actual / 100);
      var ps = real * (net ? 0.05 : 0.1), gu = expected * (net ? 0.0375 : 0.075);
      return { expected: money(expected), real: { v: money(real), tone: real < 0 ? 'red' : '' },
        share: { v: ps < 0 ? money(ps) + ', reporté en dette' : money(ps), tone: ps < 0 ? 'red' : '' }, guaranteed: money(gu),
        gap: Math.abs(ps - gu) < 0.005 ? 'Les deux modèles paient autant' : ps > gu ? 'Profit Share paie ' + money(ps - gu) + ' de plus' : 'Guaranteed paie ' + money(gu - ps) + ' de plus',
        even: 'Un retour aux joueurs de ' + num(100 - 0.75 * (100 - v.rtp), 3) + '% ou plus' };
    },
    'slot-revenue-calculator': function (v) {
      var MODEL = { stake: 0.1, sure: 0.075, network: 0.05, networksure: 0.0375 }, rate = MODEL[v.model];
      if (!ok(v.bets, v.rtp, v.months, v.spent) || !rate || v.bets <= 0 || v.rtp <= 0 || v.rtp >= 100 || v.months < 1 || v.months > 120 || v.spent < 0) return BAD;
      var each = (1 - v.rtp / 100) * rate, month = v.bets * each, all = month * v.months, net = all - v.spent, top = core.place(v.bets), end = ENGINE_Q[ENGINE_Q.length - 1];
      return { month: money(month), all: money(all), net: { v: signed(net), tone: net < 0 ? 'red' : '' }, even: v.spent ? money(v.spent / each / v.months) : money(0),
        place: v.bets >= ENGINE_Q[0][1] ? 'Dans le top 0.5% des jeux' : v.bets < end[1] ? 'Parmi les 10% les plus bas' : 'Dans le top ' + num(top, top < 10 ? 1 : 0) + '% des jeux' };
    },
    'bonus-hunt-tracker': function (v) {
      if (!ok(v.start, v.kept)) return BAD;
      var r = core.hunt(v.start, v.kept, v.rows);
      if (r.error) return { error: r.error };
      var x = function (n) { return n == null ? '\u2014' : num(n, 1) + 'x'; };
      return {
        need: x(r.need), bonuses: r.opened + ' sur ' + r.n + ' ouverts', bets: money(r.totalBet), won: money(r.won), avg: x(r.avg),
        left: { v: r.done ? 'tous ouverts' : x(r.left), hide: r.done },
        balance: money(r.balance),
        pnl: { v: signed(r.pnl) + (r.done ? '' : ' pour l’instant'), tone: r.pnl < 0 ? 'red' : '' },
        best: r.best ? r.best.name + ', ' + x(r.best.x) : '\u2014', worst: r.worst && r.opened > 1 ? r.worst.name + ', ' + x(r.worst.x) : '\u2014',
      };
    },
    'bonus-buy-calculator': function (v) {
      if (!ok(v.bet, v.cost, v.rtp, v.buys) || v.bet <= 0 || v.cost <= 0 || v.buys < 1) return BAD;
      var r = core.bonusBuy(v.bet, v.cost, v.rtp, v.buys);
      return { price: money(r.price), back: money(r.back) + ' (' + num(r.avgX, 1) + 'x)', loss: money(r.loss), even: num(v.cost, 1) + 'x ta mise', total: money(r.total) + ' sur ' + money(r.spent) + ' dépensés' };
    },
    'slot-session-calculator': function (v) {
      if (!ok(v.spins, v.bet, v.returned, v.rtp) || v.spins <= 0 || v.bet <= 0 || v.returned < 0) return BAD;
      var r = core.session(v.spins, v.bet, v.returned, v.rtp);
      return { wagered: money(r.wagered), rtp: pct(r.rtp, 1), net: { v: signed(r.net), tone: r.net < 0 ? 'red' : '' }, expected: signed(r.expectedNet),
        diff: Math.abs(r.diff) < 0.005 ? 'exactement la moyenne' : money(Math.abs(r.diff)) + (r.diff > 0 ? ' de mieux que la moyenne' : ' de moins que la moyenne') };
    },
    'house-edge-calculator': function (v) {
      if (!ok(v.edge, v.bet, v.pace, v.hours)) return BAD;
      var r = core.houseEdge(v.edge, v.bet, v.pace, v.hours);
      return { wagered: money(r.wagered), perhour: money(r.perHour), loss: money(r.loss) };
    },
    'liquidation-price-calculator': function (v) {
      if (!ok(v.entry, v.lev, v.margin, v.mmr) || v.lev < 1) return BAD;
      var r = core.liquidation(v.side, v.entry, v.lev, v.margin, v.mmr);
      if (r.cushion <= 0) return { error: 'À ce levier, la marge de maintien est aussi grande que ta marge. Baisse le levier ou le taux.' };
      return {
        liq: money(r.liq), size: money(r.size), pnl1: money(r.onePct) + ' (' + pct(0.01 * v.lev, 0) + ')',
        dist: pct(r.cushion, 2) + (v.side === 'short' ? ' à la hausse' : ' à la baisse'),
      };
    },
    'position-size-calculator': function (v) {
      if (!ok(v.account, v.risk, v.entry, v.stop) || v.account <= 0) return BAD;
      if (v.entry === v.stop) return { error: 'L’entrée et le stop sont au même prix. Place le stop là où ton idée de trade est fausse.' };
      var r = core.positionSize(v.account, v.risk, v.entry, v.stop);
      return {
        notional: money(r.notional), qty: num(r.qty, 6),
        lev: r.leverage <= 1 ? num(r.leverage, 2) + 'x, aucun levier nécessaire' : num(r.leverage, 2) + 'x',
        loss: money(r.risk),
      };
    },
    'impermanent-loss-calculator': function (v) {
      if (!ok(v.change, v.deposit) || v.change <= -100) return BAD;
      var r = core.impermanentLoss(v.change, v.deposit);
      return { hold: money(r.hold), pool: money(r.pool), diff: signed(r.diff), il: pct(r.il, 2) };
    },
    'slot-rtp-calculator': function (v) {
      if (!ok(v.lines, v.mult)) return BAD;
      var m = core.slotParse(v.reels, v.pays, v.lines, v.scat, v.frees, v.mult, v.retrigger === 'yes');
      if (m.error) return { error: m.error };
      var r = core.slotExact(m);
      if (!isFinite(r.total)) return { error: 'Les tours gratuits se redéclenchent plus d’une fois par tour en moyenne : le bonus ne finit jamais. Baisse les tours gratuits ou les scatters.' };
      var over = r.total > 1;
      return {
        total: pct(r.total, 2), line: pct(r.line, 2), scat: pct(r.scatter, 2), free: pct(r.free, 2),
        trigger: r.trigger > 0 ? '1 tour sur ' + num(1 / r.trigger, 1) : 'jamais',
        house: over ? { v: 'rien : le jeu rend ' + pct(r.total - 1, 2) + ' de plus qu’il ne prend', cut: 0 } : { v: pct(1 - r.total, 2) + ' de chaque mise', cut: 1 - r.total },
      };
    },
    'rtp-sample-size-calculator': function (v) {
      if (!ok(v.sd, v.tol) || v.tol <= 0 || v.sd <= 0) return BAD;
      var z = { '90': 1.645, '95': 1.96, '99': 2.576 }[v.conf] || 1.96, r = core.sampleSize(v.sd, v.tol, z);
      return { spins: num(r.spins, 0) + ' tours', hours: num(r.hours, r.hours < 10 ? 1 : 0) + ' heures de jeu', ten: '\u00b1' + (z * v.sd / Math.sqrt(10000) * 100).toFixed(1) + ' points', million: '\u00b1' + (z * v.sd / Math.sqrt(1000000) * 100).toFixed(2) + ' points' };
    },
    'scatter-probability-calculator': function (v) {
      var L = [v.n1, v.n2, v.n3, v.n4, v.n5], C = [v.c1, v.c2, v.c3, v.c4, v.c5];
      if (!ok.apply(null, L.concat(C)) || L.some(function (x) { return x < 3; })) return BAD;
      if (C.some(function (c, i) { return c * 3 > L[i]; })) return { error: 'Un rouleau ne peut pas contenir plus de scatters qu’un tiers de ses arrêts si on les garde à trois arrêts d’écart.' };
      var r = core.scatter(L, C, 3);
      return { trigger: r.three > 0 ? '1 tour sur ' + num(1 / r.three, 1) : 'jamais', three: pct(r.dist[3], 3), four: pct(r.dist[4], 4), five: pct(r.dist[5], 5), none: pct(r.dist[0], 1) };
    },
    'ways-to-win-calculator': function (v) {
      var rows = [v.r1, v.r2, v.r3, v.r4, v.r5, v.r6];
      if (!ok(v.r1, v.r2, v.r3, v.r4, v.r5, v.r6) || rows.some(function (x) { return x !== Math.floor(x) || x > 12; })) return BAD;
      var used = rows.filter(function (x) { return x > 0; });
      if (used.length < 3) return { error: 'Utilise au moins trois rouleaux.' };
      var w = core.ways(rows), cells = used.reduce(function (a, b) { return a + b; }, 0);
      return { ways: num(w, 0) + ' façons', reels: used.length + ' rouleaux, ' + cells + ' symboles à l’écran', lines: num(w / 20, 1) + ' fois un jeu à 20 lignes' };
    },
    'losing-streak-calculator': function (v) {
      if (!ok(v.p, v.n, v.k) || v.p <= 0 || v.p >= 100 || v.k < 1 || v.n < v.k || v.n > 100000) return BAD;
      var r = core.streak(v.p / 100, Math.floor(v.n), Math.floor(v.k));
      return { prob: pct(r.prob, r.prob < 0.01 ? 2 : 1), single: '1 sur ' + num(1 / r.single, 0), next: pct(1 - v.p / 100, 1) };
    },
    'dutching-calculator': function (v) {
      if (!ok(v.total, v.a, v.b)) return BAD;
      var prices = [v.a, v.b]; if (isFinite(v.c)) prices.push(v.c); if (isFinite(v.d)) prices.push(v.d);
      var r = core.dutch(prices, v.total), win = r.profit > 0.004;
      return {
        profit: { v: signed(r.profit), tone: win ? 'mark' : 'red' }, payout: money(r.payout),
        stakeA: money(r.stakes[0]), stakeB: money(r.stakes[1]),
        stakeC: prices.length > 2 ? money(r.stakes[2]) : { v: '', hide: true }, stakeD: prices.length > 3 ? money(r.stakes[3]) : { v: '', hide: true },
        cover: pct(r.book, 1) + ' des issues, d’après les cotes',
      };
    },
    'pot-odds-calculator': function (v) {
      if (!ok(v.pot, v.call, v.outs) || v.call <= 0 || v.outs > 21 || v.outs !== Math.floor(v.outs)) return BAD;
      var r = core.potOdds(v.pot, v.call, v.outs, v.street), good = r.ev > 0.004;
      return { verdict: { v: good ? 'Suivre : ' + signed(r.ev) + ' en moyenne' : 'Se coucher : ' + signed(r.ev) + ' en moyenne', tone: good ? 'mark' : 'red' }, need: pct(r.need, 1), equity: pct(r.equity, 1), ratio: num(r.ratio, 1) + ' contre 1' };
    },
    'loss-recovery-calculator': function (v) {
      if (!ok(v.start, v.loss) || v.loss >= 100 || v.loss < 0) return BAD;
      var r = core.recovery(v.start, v.loss);
      return { left: money(r.left), missing: money(r.missing), gain: '+' + pct(r.gain) };
    },
    'prediction-market-calculator': function (v) {
      if (!ok(v.price, v.stake, v.p) || v.price <= 0 || v.price >= 100 || v.stake < 0) return BAD;
      var own = !core.PM_FEES[v.venue], fee = own ? v.fees : core.pmFee(v.venue, v.stake / (v.price / 100), v.price / 100);
      if (!ok(fee) || fee < 0) return BAD;
      var r = core.prediction(v.price, v.stake, v.p / 100, fee);
      return {
        contracts: num(r.contracts, 2), payout: money(r.payout), profit: signed(r.profit), fee: money(fee), implied: pct(r.implied, v.price % 1 ? 1 : 0), even: pct(r.even, 2),
        ev: { v: signed(r.ev), tone: r.ev < -0.004 ? 'red' : '' },
        kelly: r.kelly > 0 ? pct(r.kelly) : '0%, aucun avantage à ce prix', lose: money(r.lose),
      };
    },
    'risk-of-ruin-calculator': function (v) {
      if (!ok(v.units, v.odds, v.p, v.bets) || v.units < 1 || v.bets < 1) return BAD;
      var bets = Math.min(10000, Math.round(v.bets));
      var r = core.ruin({ units: v.units, d: v.odds, p: v.p / 100, bets: bets, sims: 2000 });
      return {
        median: units(r.median), range: num(r.low, 1) + ' et ' + units(r.high),
        evu: (r.evPerBet > 0 ? '+' : '') + num(r.evPerBet, 3) + ' unités', _broke: r.ruin, ruin: pct(r.ruin),
        _chart: { r: r, units: v.units, bets: bets },
      };
    },
  };

  root.DC = { core: core, views: views };
  if (typeof document === 'undefined') return;

  // ---------- forms ----------
  var KEY = 'dc-odds-format';
  // First visit: fractions in the UK and Ireland, American odds in the US, decimal odds elsewhere
  function home(lang) { return /^en-(?:GB|IE)$/i.test(lang || '') ? 'fractional' : !lang || /^en(?:-US)?$/i.test(lang) ? '' : 'decimal'; }
  function store(k, val) { try { if (val === undefined) return localStorage.getItem(k); localStorage.setItem(k, val); } catch (e) { return null; } }

  function setup(box) {
    var slug = box.getAttribute('data-calc'), custom = box.getAttribute('data-custom');
    var fmtSel = box.querySelector('[data-field="fmt"]'), fmt = fmtSel ? fmtSel.value : 'american';
    var msg = box.querySelector('[data-msg]');
    function oddsInputs() { return [].slice.call(box.querySelectorAll('[data-kind="odds"], [data-leg]')); }

    function read() {
      var v = { fmt: fmt, legs: [] };
      [].forEach.call(box.querySelectorAll('[data-field]'), function (el) {
        var id = el.getAttribute('data-field'), kind = el.getAttribute('data-kind'), bad = false;
        if (kind === 'num') { v[id] = el.value.trim() === '' ? NaN : parseFloat(el.value.replace(',', '.')); if (el.min !== '' && v[id] < parseFloat(el.min)) v[id] = NaN; bad = !isFinite(v[id]) && !(el.hasAttribute('data-optional') && el.value.trim() === ''); }
        else if (kind === 'odds') { v[id] = oddsOf(el); bad = !isFinite(v[id]) && !(el.hasAttribute('data-optional') && el.value.trim() === ''); }
        else v[id] = el.value;
        el.setAttribute('aria-invalid', bad ? 'true' : 'false');
      });
      v.res = [].map.call(box.querySelectorAll('[data-res]'), function (el) { return el.value; });
      [].forEach.call(box.querySelectorAll('[data-leg]'), function (el) {
        var d = oddsOf(el); v.legs.push(d);
        el.setAttribute('aria-invalid', isFinite(d) ? 'false' : 'true');
      });
      return v;
    }
    // A changed figure is right at once: it never passes through a number that is not the answer.
    var calm = typeof matchMedia !== 'function' || matchMedia('(prefers-reduced-motion: reduce)').matches;
    function setText(cell, to) {
      var from = cell.getAttribute('data-to') || cell.textContent; cell.setAttribute('data-to', to); if (from === to) return;
      cell.textContent = to; if (calm) return;
      cell.classList.add('flash'); clearTimeout(cell._fl); cell._fl = setTimeout(function () { cell.classList.remove('flash'); }, 60);
    }
    // The figures of the opening are an example: the note goes at the first change
    var eg = box.querySelector('[data-eg]'); if (eg) box.addEventListener('input', function () { if (box.querySelector('.ticket-head b')) eg.hidden = true; else eg.textContent = 'Tes chiffres'; });
    // On a phone the answer sits under the fields: its first line stays in sight, at the foot of the screen, and below the header while somebody types (the keyboard covers the lower half).
    var now = function () {};
    (function () {
      var rows = [].slice.call(box.querySelectorAll('.outputs > [data-r]')), ins = box.querySelector('.inputs');
      if (!rows.length || !ins || typeof IntersectionObserver !== 'function' || document.body.classList.contains('bare') || box.hasAttribute('data-game')) return;
      var bar = document.createElement('p'), seen = false, shown = false, near = false, used = false, k = document.createElement('span'), v = document.createElement('b'); bar.className = 'calc-now'; bar.setAttribute('aria-hidden', 'true'); bar.appendChild(k); bar.appendChild(v); document.body.appendChild(bar);
      now = function () {
        var on = rows.filter(function (r) { return !r.hidden; }), row = on.filter(function (r) { return r.getAttribute('data-tone') === 'mark'; })[0] || on[0]; if (!row) return;
        k.textContent = row.querySelector('.k').textContent; v.textContent = row.querySelector('.v').textContent; bar.classList.toggle('up', used); bar.classList.toggle('on', near && !(used ? seen : shown));
      };
      new IntersectionObserver(function (e) { seen = e[e.length - 1].isIntersecting; now(); }, { rootMargin: '-64px 0px -45% 0px' }).observe(rows[0]);
      new IntersectionObserver(function (e) { shown = e[e.length - 1].isIntersecting; now(); }, { rootMargin: '-64px 0px -24px 0px', threshold: 1 }).observe(rows[0]);
      bar.addEventListener('click', function () { rows[0].parentNode.scrollIntoView({ block: 'center' }); });
      new IntersectionObserver(function (e) { near = e[e.length - 1].isIntersecting; now(); }).observe(ins);
      ins.addEventListener('input', function () { used = true; now(); });
      ins.addEventListener('focusout', function () { setTimeout(function () { if (!ins.contains(document.activeElement)) { used = false; now(); } }, 0); });
    })();
    var cur = box.getAttribute('data-cur');
    function priced(s) { return !cur ? s : cur === '€' ? s.replace(/\$([\d,]*\d(?:\.\d+)?)/g, '$1\u00a0€') : s.replace(/\$/g, cur); }   // the euro stands after the amount, as in the French pages
    // The mascot on the edge of the card: its face follows the result
    var mate = box.parentNode && box.parentNode.querySelector('[data-mood]');
    function mood(m) { if (mate && mate.querySelector('[data-face="' + m + '"]')) mate.setAttribute('data-mood', m); }
    function paint(out) {
      mood(core.mood(slug, out));
      var err = out.error || '';
      if (msg) { msg.textContent = err; msg.hidden = !err; }
      [].forEach.call(box.querySelectorAll('[data-r]'), function (row) {
        var id = row.getAttribute('data-r'), cell = row.querySelector('.v'), val = err ? '\u2014' : out[id];
        var obj = val && typeof val === 'object' ? val : { v: val };
        setText(cell, priced(String(obj.v == null ? '\u2014' : obj.v)));
        row.hidden = !!obj.hide;
        row.style.setProperty('--len', Math.max(4, String(obj.v == null ? 1 : obj.v).length));   // the size of the big figure
        var twin = document.querySelector('[data-mirror="' + id + '"]');   // the chip next to the 3D piece
        if (twin) { twin.textContent = priced(String(obj.v == null ? '\u2014' : obj.v)); twin.parentNode.hidden = !!obj.hide || twin.textContent.length > 16; }
        row.setAttribute('data-tone', obj.tone != null ? obj.tone : row.getAttribute('data-tone0') || '');
        if (obj.cut != null) box.style.setProperty('--cut', Math.max(0, Math.min(1, obj.cut)) * 100 + '%');
      });
      if (out._game && !err && play) play(out._game);
      var sp = box.querySelector('[data-spread]'), fw = box.querySelector('[data-found]');
      if (sp) sp.innerHTML = out._spread ? core.spreadHtml(out._spread) : '';
      if (fw) fw.innerHTML = out._found ? core.foundHtml(out._found) : '';
      if (out._chart) drawRuin(box.querySelector('[data-chart]'), out._chart);
      if (out._plot) drawPlot(box.querySelector('[data-plot]'), out._plot, cur);
      now();
    }
    var host = box.querySelector('[data-game]'), play = host ? (host.getAttribute('data-game') === 'mines' ? minesGame : diceGame)(host, box, run, priced, mood) : null;
    // A field that only matters for one choice of a list shows up with that choice.
    function fit() { [].forEach.call(box.querySelectorAll('[data-when]'), function (el) { var w = el.getAttribute('data-when').split('='), by = box.querySelector('[data-field="' + w[0] + '"]'); el.hidden = !!by && by.value !== w[1]; }); }
    function run() { fit(); paint(views[slug](read())); peek(); }
    // A folded setting that is wrong, or that a shared link has changed, is shown
    function peek(all) { [].forEach.call(box.querySelectorAll('.more-set:not([open])'), function (d) { if (d.querySelector('[aria-invalid="true"]') || (all && [].some.call(d.querySelectorAll('[data-field]'), function (el) { return el.getAttribute('data-field') !== 'fmt' && (el.tagName === 'SELECT' ? el.selectedIndex >= 0 && !el.options[el.selectedIndex].defaultSelected && [].some.call(el.options, function (o) { return o.defaultSelected; }) : el.value !== el.defaultValue); }))) d.open = true; }); }

    // odds format
    // An odds field keeps the exact price behind the rounded one it shows ("1.909|1.9090909"), until somebody types in it.
    function oddsOf(el) { var x = (el.getAttribute('data-exact') || '').split('|'); return x[1] && x[0] === el.value ? +x[1] : parseOdds(el.value, fmt); }
    function setOdds(el, d, f) { el.value = showOdds(d, f).replace('.', ','); el.setAttribute('data-exact', el.value + '|' + d); }
    function convertAll(to) {
      oddsInputs().forEach(function (el) { var d = oddsOf(el); if (isFinite(d)) setOdds(el, d, to); });
      fmt = to;
    }
    if (fmtSel) {
      var saved = store(KEY) || (fmt === 'american' && /^en/.test(document.documentElement.lang) ? home(navigator.language) : '');
      if (saved && saved !== fmt && fmtSel.querySelector('option[value="' + saved + '"]')) { convertAll(saved); fmtSel.value = saved; }
      fmtSel.addEventListener('change', function () { convertAll(fmtSel.value); store(KEY, fmt); run(); });
    }

    // odds rows (parlay legs, selections of a multiple bet)
    var legsBox = box.querySelector('[data-legs]'), legApi = null;
    if (legsBox) {
      var min = +legsBox.getAttribute('data-min'), max = +legsBox.getAttribute('data-max'), word = legsBox.getAttribute('data-word') || 'Sélection', withRes = legsBox.hasAttribute('data-results');
      var add = box.querySelector('[data-add-leg]'), rem = box.querySelector('[data-remove-leg]'), typeSel = box.querySelector('[data-field="type"]');
      var count = function () { return legsBox.querySelectorAll('[data-leg]').length; };
      var sync = function () { var n = count(); add.disabled = n >= max; rem.disabled = n <= min; };
      var addLeg = function () {
        var n = count() + 1, row = document.createElement(withRes ? 'div' : 'label');
        row.className = withRes ? 'leg pick' : 'leg';
        row.innerHTML = withRes ? '<label><span>' + word + ' ' + n + '</span><input type="text" inputmode="text" autocomplete="off" data-leg id="f-leg' + n + '"></label><select data-res aria-label="Résultat : ' + word.toLowerCase() + ' ' + n + '">' + (legsBox.getAttribute('data-results') || '').split(',').map(function (o) { o = o.split(':'); return '<option value="' + o[0] + '">' + o[1] + '</option>'; }).join('') + '</select>'
          : '<span>' + word + ' ' + n + '</span><input type="text" inputmode="text" autocomplete="off" data-leg id="f-leg' + n + '">';
        setOdds(row.querySelector('input'), /placed:/.test(legsBox.getAttribute('data-results')) ? 3 : amToDec(-110), fmt);
        legsBox.appendChild(row);
      };
      var dropLeg = function () { var rows = legsBox.querySelectorAll('.leg'); legsBox.removeChild(rows[rows.length - 1]); };
      add.addEventListener('click', function () { if (count() < max) { addLeg(); sync(); run(); } });
      rem.addEventListener('click', function () { if (count() > min) { dropLeg(); sync(); run(); } });
      if (typeSel && core.BETS[typeSel.value]) {
        var fit = function () {
          var need = core.BETS[typeSel.value].n, bar = add.parentNode;
          if (need) { while (count() < need) addLeg(); while (count() > need) dropLeg(); }
          bar.hidden = !!need; sync();
        };
        typeSel.addEventListener('change', function () { fit(); run(); }); fit();
      }
      box.addEventListener('change', function (e) { if (e.target.hasAttribute && e.target.hasAttribute('data-res')) run(); });
      sync();
      legApi = { add: addLeg, drop: dropLeg, count: count, sync: sync, min: min, max: max };
    }
    // house edge presets
    var game = box.querySelector('[data-field="game"]'), edge = box.querySelector('[data-field="edge"]');
    if (game && edge) {
      game.addEventListener('change', function () { if (game.value !== 'custom') edge.value = game.value; });
      edge.addEventListener('input', function () { if (edge.value !== game.value) game.value = 'custom'; });
    }

    if (custom === 'converter') return converter(box, paint);

    var timer;
    box.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(run, custom === 'ruin' ? 250 : 0); });
    box.addEventListener('change', run);
    var again = box.querySelector('[data-again]');
    if (again) again.addEventListener('click', run);
    if (custom === 'bench') bench(box, read);
    if (custom === 'hunt') hunt(box, run);
    if (custom === 'engine') engine(box, run, paint);
    // A calculation can be shared as a link: the inputs travel in the address after "#c=".
    function state() {
      var parts = [];
      [].forEach.call(box.querySelectorAll('[data-field]'), function (el) { if (el.tagName !== 'TEXTAREA' && el.type !== 'hidden') parts.push(encodeURIComponent(el.getAttribute('data-field')) + '=' + encodeURIComponent(el.value)); });
      var legs = [].map.call(box.querySelectorAll('[data-leg]'), function (el) { return encodeURIComponent(el.value); }), res = [].map.call(box.querySelectorAll('[data-res]'), function (el) { return el.value; });
      if (legs.length) parts.push('legs=' + legs.join(',')); if (res.length) parts.push('res=' + res.join(','));
      return parts.join('&');
    }
    function restore(q) {
      var legs = null, res = null;
      q.split('&').forEach(function (kv) {
        var i = kv.indexOf('='); if (i < 0) return; var k = decodeURIComponent(kv.slice(0, i)), val = kv.slice(i + 1);
        if (k === 'legs') { legs = val.split(',').map(decodeURIComponent); return; } if (k === 'res') { res = val.split(','); return; }
        var el = box.querySelector('[data-field="' + k.replace(/[^a-zA-Z0-9_-]/g, '') + '"]'); if (!el || el.tagName === 'TEXTAREA') return;
        val = decodeURIComponent(val).slice(0, 160);
        if (el.tagName === 'SELECT') { if ([].some.call(el.options, function (o) { return o.value === val; })) { el.value = val; if (k === 'fmt') fmt = val; if (k === 'type') el.dispatchEvent(new Event('change')); } } else el.value = val;
      });
      // Links made before the fee schedules were built in carry a typed fee and no platform.
      var venue = box.querySelector('[data-field="venue"]'); if (venue && /(^|&)fees=/.test(q) && !/(^|&)venue=/.test(q)) venue.value = 'own';
      if (legs && legApi) { while (legApi.count() < Math.min(legs.length, legApi.max)) legApi.add(); while (legApi.count() > Math.max(legs.length, legApi.min)) legApi.drop(); legApi.sync(); [].forEach.call(box.querySelectorAll('[data-leg]'), function (el, i) { if (legs[i] != null) el.value = legs[i].slice(0, 16); }); }
      if (res) [].forEach.call(box.querySelectorAll('[data-res]'), function (el, i) { if (res[i] && [].some.call(el.options, function (o) { return o.value === res[i]; })) el.value = res[i]; });
    }
    box.dcState = state;   // read by account.js when a calculation is saved
    if (location.hash.indexOf('#c=') === 0 && box === document.querySelector('[data-calc]')) { try { restore(location.hash.slice(3)); peek(true); } catch (e) {} }
    var share = box.querySelector('[data-share]'), copyRes = box.querySelector('[data-copy-result]');
    function say(btn, text) { var was = btn.getAttribute('data-label') || btn.textContent; btn.setAttribute('data-label', was); btn.textContent = text; setTimeout(function () { btn.textContent = was; }, 1600); }
    function copy(text, btn) { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { say(btn, 'Copié'); }, function () { say(btn, 'Copie impossible'); }); else say(btn, 'Copie indisponible'); }
    function link() { return location.href.split('#')[0] + '#c=' + state(); }
    if (share) share.addEventListener('click', function () { try { history.replaceState(null, '', '#c=' + state()); } catch (e) {} copy(link(), share); });
    if (copyRes) copyRes.addEventListener('click', function () {
      var head = box.querySelector('.ticket-head b') || document.querySelector('h1'), lines = [head ? head.textContent : ''];
      [].forEach.call(box.querySelectorAll('[data-r]'), function (row) { if (!row.hidden) lines.push(row.querySelector('.k').textContent + ': ' + (row.querySelector('.v').getAttribute('data-to') || row.querySelector('.v').textContent)); });
      lines.push(link()); copy(lines.join('\n'), copyRes);
    });
    run();
  }

  function fair(n) { var a; if (window.crypto && crypto.getRandomValues) { a = new Uint32Array(1); crypto.getRandomValues(a); return Math.floor(a[0] / 4294967296 * n); } return Math.floor(Math.random() * n); }
  // Mines, on the page. Planning: the tiles you tap are taken as safe. A free round: the mines are really hidden.
  function minesGame(host, box, run, priced, mood) {
    var grid = host.querySelector('[data-grid]'), strip = host.querySelector('[data-strip]'), say = host.querySelector('[data-game-say]'), main = host.querySelector('[data-play]'), any = host.querySelector('[data-any]'), wipe = host.querySelector('[data-wipe]');
    var field = box.querySelector('[data-field="picks"]'), open = [12, 6, 18], hidden = null, over = false, g = null, key = '', hello = say.textContent, label = main.textContent;
    function free() { var l = [], i; for (i = 0; i < g.tiles; i++) if (open.indexOf(i) < 0) l.push(i); return l; }
    function set(n) { field.value = n; run(); }
    function plan(text) { hidden = null; over = false; say.textContent = text || hello; }
    function draw(boom) {
      [].forEach.call(grid.children, function (b, i) {
        var gem = open.indexOf(i) >= 0, mine = over && hidden.indexOf(i) >= 0;
        b.className = 'gt' + (gem ? ' gem' : '') + (mine ? ' mine' : '') + (i === boom ? ' boom' : '') + (over && !gem && !mine ? ' off' : '');
        b.setAttribute('aria-pressed', gem ? 'true' : 'false');
      });
      strip.innerHTML = core.gameStrip(g); field.readOnly = !!hidden && !over;
      main.textContent = !hidden ? label : over ? 'Nouvelle partie' : open.length ? priced('Encaisser ' + money(g.bet * g.pays[open.length - 1])) : 'Choisis une case';
      main.disabled = !!hidden && !over && !open.length; any.disabled = over || (!hidden && open.length >= g.pays.length); wipe.textContent = hidden ? 'Quitter la partie' : 'Effacer';
    }
    function start() { over = false; open = []; hidden = []; while (hidden.length < g.mines) { var i = fair(g.tiles); if (hidden.indexOf(i) < 0) hidden.push(i); } say.textContent = 'Les mines sont cachées. Choisis une case.'; set(0); }
    function cash() { over = true; say.textContent = priced('Tu t’arrêtes avec ' + open.length + (open.length === 1 ? ' choix : ' : ' choix : ') + signed(g.bet * (g.pays[open.length - 1] - 1)) + '. Aucun argent réel.'); mood('win'); draw(); }
    function tap(i) {
      if (over) return;
      var at = open.indexOf(i);
      if (!hidden) { if (at >= 0) open.splice(at, 1); else if (open.length < g.pays.length) open.push(i); else return; say.textContent = hello; return set(open.length); }
      if (at >= 0) return;
      if (hidden.indexOf(i) >= 0) { over = true; say.textContent = priced('Mine au choix n° ' + (open.length + 1) + ' : la mise de ' + money(g.bet) + ' est perdue. Aucun argent réel.'); mood('rekt'); return draw(i); }
      open.push(i); say.textContent = 'Case sûre. Encaisse ou choisis une autre case.'; set(open.length); if (open.length === g.pays.length) cash();
    }
    grid.addEventListener('click', function (e) { var b = e.target.closest('[data-i]'); if (b) tap(+b.getAttribute('data-i')); });
    any.addEventListener('click', function () { var l = free(); if (l.length) tap(l[fair(l.length)]); });
    wipe.addEventListener('click', function () { if (!hidden) open = []; else open = [12, 6, 18].slice(0, g.pays.length); plan(); set(open.length); });
    main.addEventListener('click', function () { if (hidden && !over) cash(); else start(); });
    field.addEventListener('input', function () { if (hidden) plan(); });
    return function (next) {
      var k = next.tiles + '/' + next.mines;
      if (key && k !== key && hidden) plan();
      g = next; host.classList.toggle('big', g.tiles > 49);
      if (grid.children.length !== g.tiles) grid.innerHTML = core.gameTiles(g, open);
      grid.style.setProperty('--n', Math.ceil(Math.sqrt(g.tiles))); key = k;
      open = open.filter(function (i) { return i < g.tiles; });
      if (!hidden) { while (open.length > g.picks) open.pop(); for (var i = 0, order = [12, 6, 18, 8, 16]; open.length < g.picks; i++) { var t = i < 5 ? order[i] : i - 5; if (t < g.tiles && open.indexOf(t) < 0) open.push(t); } }
      if (!over) draw();
    };
  }
  // Dice, on the page: the handle is the win chance, and a free roll shows where the dice falls.
  function diceGame(host, box, run, priced, mood) {
    var track = host.querySelector('.gm-track'), bar = host.querySelector('[data-over]'), text = host.querySelector('[data-over-text]'), hit = host.querySelector('[data-hit]'), rolls = host.querySelector('[data-rolls]'), say = host.querySelector('[data-game-say]'), field = box.querySelector('[data-field="chance"]'), g = null, hello = say.innerHTML;
    bar.addEventListener('input', function (e) { e.stopPropagation(); field.value = +(100 - bar.value).toFixed(2); run(); });
    host.querySelector('[data-play]').addEventListener('click', function () {
      if (!g) return;
      var x = fair(10000) / 100, won = x >= g.over, chip = document.createElement('span');
      hit.hidden = false; hit.textContent = x.toFixed(2); hit.className = 'gm-hit ' + (won ? 'won' : 'lost'); hit.style.setProperty('--x', x);
      chip.className = won ? 'won' : 'lost'; chip.textContent = x.toFixed(2); rolls.appendChild(chip); while (rolls.children.length > 7) rolls.removeChild(rolls.firstChild);
      say.textContent = priced(x.toFixed(2) + ': ' + signed(won ? g.win : -g.bet) + '. Aucun argent réel.'); mood(won ? 'win' : 'rekt');
    });
    return function (next) {
      if (g && next.over !== g.over) { hit.hidden = true; say.innerHTML = hello; text = host.querySelector('[data-over-text]'); }
      g = next; if (text) text.textContent = g.over; if (+bar.value !== g.over) bar.value = g.over; track.style.setProperty('--at', g.over + '%');
    };
  }

  // Slot RTP calculator: a simulation the visitor starts, drawn as the measured return closing in on the exact one.
  // The piles of a hunt (core.pilesOf). Chips already on the table stay: only the new ones drop.
  function piles(host, h, need, from, most) {
    var p = core.pilesOf(h, need), list = host.querySelector('ol'), line = host.querySelector('p');
    if (!list) { host.innerHTML = '<div class="piles-in"><p><span></span></p><ol></ol></div>'; list = host.querySelector('ol'); line = host.querySelector('p'); }
    from = from || 0; var rows = h.rows.slice(from, from + (most || h.rows.length));
    host.style.setProperty('--cols', rows.length); host.style.setProperty('--line', p.line);
    line.hidden = !p.line; line.firstChild.textContent = p.line ? 'Équilibre ' + num(need, 1) + 'x' : '';
    while (list.children.length > rows.length) list.removeChild(list.lastChild);
    rows.forEach(function (r, k) {
      var li = list.children[k], n = p.piles[from + k];
      if (!li) { li = document.createElement('li'); li.innerHTML = '<div></div><b></b><small></small>'; list.appendChild(li); }
      var pile = li.firstChild, had = pile.children.length, i;
      li.className = n === null ? 'shut' : p.line && r.x >= need ? 'up' : '';
      for (i = had; i > (n || 0); i--) pile.removeChild(pile.lastChild);
      for (i = had; i < (n || 0); i++) { var c = document.createElement('i'); c.style.setProperty('--n', i); c.style.setProperty('--k', i - had); pile.appendChild(c); }
      li.children[1].textContent = n === null ? '' : num(r.x, r.x >= 100 ? 0 : 1) + 'x'; li.children[2].textContent = r.name;
    });
  }
  root.DC.piles = piles;   // for the overlay
  // Bonus hunt: a row editor on top of the text field the calculator reads. Saved in this browser only.
  // Stake Engine math checker: reads lookup tables (and an optional index.json) chosen from the visitor's disk, in the browser. Nothing is uploaded.
  function engine(box, run, paint) {
    var area = box.querySelector('[data-field="rows"]'), costEl = box.querySelector('[data-field="cost"]');
    if (!area || !window.FileReader) return;
    var host = document.createElement('div'); host.className = 'hunt lut';
    host.innerHTML = '<label class="lut-pick"><span>Tes lookup tables (.csv), avec index.json si tu l’as</span><input type="file" multiple accept=".csv,.json,text/csv,application/json"></label><p class="lut-note" data-lut-note>Les fichiers sont lus dans ce navigateur. Rien n’est envoyé.</p><div class="lut-modes" data-lut-modes hidden></div>';
    area.closest('.field').parentNode.insertBefore(host, area.closest('.field'));
    var input = host.querySelector('input'), note = host.querySelector('[data-lut-note]'), table = host.querySelector('[data-lut-modes]'), loaded = null, usedIndex = false, wrong = [];
    function show(out) {
      paint(out);
      var m = out._modes || [];
      table.hidden = m.length < 2;
      if (m.length < 2) table.innerHTML = '';
      if (m.length > 1) table.innerHTML = '<div class="lut-row lut-head"><span>Mode</span><span>Coût</span><span>RTP</span><span>Écart-type</span><span>Gain max</span></div>' + m.map(function (x) {
        var bad = x.rtp < core.ENGINE.rtpMin - 1e-12 || x.rtp > core.ENGINE.rtpMax + 1e-12;
        return '<div class="lut-row"><span></span><span>' + num(x.cost, 2) + 'x</span><span' + (bad ? ' class="bad"' : '') + '>' + pct(x.rtp, 2) + '</span><span>' + num(x.sdPer, 2) + '</span><span>' + num(x.max, 2) + 'x</span></div>';
      }).join('');
      [].forEach.call(table.querySelectorAll('.lut-row:not(.lut-head) span:first-child'), function (el, i) { el.textContent = m[i].name || 'mode ' + (i + 1); });
    }
    function readText(file, each, done) {
      if (file.stream && window.TextDecoder) {
        var reader = file.stream().getReader(), dec = new TextDecoder(), tail = '', got = 0;
        (function pump() {
          reader.read().then(function (r) {
            if (r.done) { each(tail); return done(); }
            got += r.value.length; var text = tail + dec.decode(r.value, { stream: true }), cut = text.lastIndexOf('\n');
            tail = text.slice(cut + 1); if (cut >= 0) each(text.slice(0, cut));
            note.textContent = 'Lecture de ' + file.name + ': ' + Math.round(got / file.size * 100) + '%';
            pump();
          }).catch(function () { note.textContent = 'Impossible de lire ' + file.name + '.'; });
        })();
      } else { var fr = new FileReader(); fr.onload = function () { each(String(fr.result)); done(); }; fr.onerror = function () { note.textContent = 'Impossible de lire ' + file.name + '.'; }; fr.readAsText(file); }
    }
    input.addEventListener('change', function () {
      var files = [].slice.call(input.files), index = files.filter(function (f) { return /index\.json$/i.test(f.name); })[0], tables = files.filter(function (f) { return /\.csv$/i.test(f.name); });
      if (!tables.length) { note.textContent = 'Choisis au moins une lookup table (.csv).'; return; }
      var cfg = {}, modes = []; wrong = [];
      function go() {
        var i = 0;
        (function next() {
          if (i >= tables.length) {
            modes.sort(function (a, b) { return a.cost - b.cost; }); loaded = modes; usedIndex = !!index && Object.keys(cfg).length > 0;
            note.textContent = tables.length + ' fichier' + (tables.length > 1 ? 's' : '') + ', lecture dans ce navigateur' + (index ? ', coûts repris de index.json.' : '. Pas de index.json : le champ du multiplicateur de coût s’applique à ' + (tables.length > 1 ? 'tous les fichiers.' : 'ce fichier.'));
            var left = Object.keys(cfg).filter(function (k) { return !tables.some(function (f) { return f.name.toLowerCase() === k; }); });
            if (left.length) note.textContent += ' Dans la liste mais pas chargé : ' + left.join(', ') + '.';
            return show(engineView(modes, wrong));
          }
          var f = tables[i++], known = cfg[f.name.toLowerCase()], agg = core.lutNew();
          readText(f, function (t) { core.lutFeed(agg, t); }, function () { modes.push({ name: known ? known.name : f.name.replace(/\.csv$/i, ''), cost: known ? known.cost : parseFloat(costEl.value) || 1, agg: agg }); next(); });
        })();
      }
      if (!index) return go();
      var whole = '';
      readText(index, function (t) { whole += t + '\n'; }, function () {
        try { var list = JSON.parse(whole).modes; wrong = core.indexCheck(list); list.forEach(function (m) { cfg[String(m.weights).split('/').pop().toLowerCase()] = { name: String(m.name), cost: +m.cost }; }); } catch (e) { note.textContent = 'index.json est illisible. Le champ du multiplicateur de coût est utilisé.'; }
        go();
      });
    });
    // The page's own handler repaints from the pasted table on every input: while files are loaded, paint them again after it.
    box.addEventListener('input', function (e) {
      if (!loaded || e.target === area) return;
      if (e.target === costEl && !usedIndex) { var c = parseFloat(costEl.value); if (c >= 1) loaded.forEach(function (m) { m.cost = c; }); }
      setTimeout(function () { if (loaded) show(engineView(loaded, wrong)); }, 20);
    });
    area.addEventListener('input', function () { loaded = null; input.value = ''; table.hidden = true; note.textContent = 'Les fichiers sont lus dans ce navigateur. Rien n’est envoyé.'; });
  }
  function hunt(box, run) {
    var area = box.querySelector('[data-field="rows"]'), startEl = box.querySelector('[data-field="start"]'), keptEl = box.querySelector('[data-field="kept"]');
    if (!area) return;
    var SAVE = 'dc-bonus-hunt', host = document.createElement('div'), list = document.createElement('div');
    try { var old = JSON.parse(store(SAVE) || 'null'); if (old && typeof old.rows === 'string') { area.value = old.rows; if (old.start != null) startEl.value = old.start; if (old.kept != null) keptEl.value = old.kept; } } catch (e) {}
    host.className = 'hunt'; list.className = 'hunt-rows';
    host.innerHTML = '<div class="hunt-head"><span>Slot</span><span>Mise</span><span>Gain</span><span>Multiplicateur</span><span></span></div>';
    host.appendChild(list);
    var bar = document.createElement('div'); bar.className = 'leg-actions';
    bar.innerHTML = '<button type="button" class="btn small" data-h="add">Ajouter un bonus</button><button type="button" class="btn small" data-h="copy">Copier le résumé</button><button type="button" class="btn small" data-h="csv">Télécharger en CSV</button><button type="button" class="btn small" data-h="clear">Nouveau bonus hunt</button>';
    host.appendChild(bar);
    var gone = null, undo = document.createElement('p'); undo.className = 'hunt-undo'; undo.hidden = true; undo.setAttribute('role', 'status');
    undo.innerHTML = '<span>Ta dernière hunt a été effacée.</span> <button type="button" class="btn small" data-h="undo">La remettre</button>'; host.appendChild(undo);
    function fill(text) { list.innerHTML = ''; text.split(/\n/).forEach(function (line) { var p = line.split(/\s*;\s*/); if (line.trim()) addRow(p[0], p[1], p[2] === '' ? null : p[2]); }); }
    function addRow(name, bet, pay) {
      var r = document.createElement('div'); r.className = 'hunt-row';
      r.innerHTML = '<input type="text" aria-label="Nom de la slot" placeholder="Nom de la slot" maxlength="60"><input type="number" aria-label="Mise" min="0" step="0.1" inputmode="decimal"><input type="number" aria-label="Gain" min="0" step="0.01" inputmode="decimal" placeholder="–"><output></output><small aria-hidden="true">Mise</small><small aria-hidden="true">Gain</small><small aria-hidden="true">Multiplicateur</small><button type="button" aria-label="Retirer ce bonus" data-h="del">\u00d7</button>';
      var i = r.querySelectorAll('input'); i[0].value = name || ''; i[1].value = bet == null ? '' : bet; i[2].value = pay == null ? '' : pay;
      list.appendChild(r); return r;
    }
    function rows() { return [].map.call(list.children, function (r) { var i = r.querySelectorAll('input'); return { el: r, name: i[0].value.replace(/[;\n\t]/g, ' ').trim(), bet: i[1].value.trim(), pay: i[2].value.trim() }; }); }
    // The stream overlay (/overlay/bonus-hunt/) reads the saved hunt and is told of every change.
    var air = typeof BroadcastChannel === 'function' ? new BroadcastChannel(SAVE) : null, now = '';
    if (air) air.onmessage = function (e) { if (!e.data || !e.data.hello) return; var kept = null; try { kept = localStorage.getItem(SAVE); } catch (x) {} air.postMessage(kept || now); };   // two tracker tabs: the last hunt saved wins
    function sync(andRun) {
      var all = rows();
      all.forEach(function (r) { var b = parseFloat(r.bet), p = parseFloat(r.pay); r.el.querySelector('output').textContent = b > 0 && p >= 0 ? num(p / b, 1) + 'x' : ''; });
      area.value = all.filter(function (r) { return r.name || r.bet || r.pay; }).map(function (r) { return (r.name || 'Slot') + '; ' + r.bet + '; ' + r.pay; }).join('\n');
      now = JSON.stringify({ rows: area.value, start: startEl.value, kept: keptEl.value });
      store(SAVE, now); if (air) air.postMessage(now);
      var stage = box.querySelector('[data-piles]'), h = core.hunt(parseFloat(startEl.value), parseFloat(keptEl.value), area.value), need = h.need; if (h.error) h = core.hunt(1, 0, area.value);
      if (stage) { stage.hidden = !!h.error; if (!h.error) piles(stage, h, need); }
      if (andRun) run();
    }
    fill(area.value);
    // Enter goes to the next box, and from the last one to a new bonus
    host.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return; e.preventDefault();
      var all = [].slice.call(list.querySelectorAll('input')), i = all.indexOf(e.target); if (i < all.length - 1) { all[i + 1].focus(); all[i + 1].select(); } else host.querySelector('[data-h="add"]').click();
    });
    var label = area.closest ? area.closest('label') : area.parentNode; label.hidden = true; label.parentNode.insertBefore(host, label.nextSibling);
    host.addEventListener('input', function () { sync(false); });
    startEl.addEventListener('input', function () { sync(false); }); keptEl.addEventListener('input', function () { sync(false); });
    function summary() {
      var out = views['bonus-hunt-tracker']({ start: parseFloat(startEl.value), kept: parseFloat(keptEl.value), rows: area.value });
      if (out.error) return out.error;
      return ['Bonus hunt : ' + out.bonuses, 'Nécessaire pour être à l’équilibre : ' + out.need + ' en moyenne', 'Moyenne actuelle : ' + out.avg, 'Gagné : ' + out.won, 'Solde : ' + out.balance, 'Résultat : ' + out.pnl.v, 'Meilleur : ' + out.best, 'Suivi sur degenclubhouse.com/fr'].join('\n');
    }
    host.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-h]') : null; if (!b) return;
      var what = b.getAttribute('data-h');
      if (what === 'add') { var last = rows().pop(); addRow('', last ? last.bet : '', null).querySelector('input').focus(); sync(true); }
      if (what === 'del') { list.removeChild(b.parentNode); sync(true); }
      if (what === 'clear') { if (area.value) { gone = { rows: area.value, kept: keptEl.value }; undo.hidden = false; } list.innerHTML = ''; addRow('', '', null).querySelector('input').focus(); keptEl.value = 0; sync(true); }
      if (what === 'undo' && gone) { fill(gone.rows); keptEl.value = gone.kept; gone = null; undo.hidden = true; sync(true); bar.querySelector('[data-h="clear"]').focus(); }
      if (what === 'copy') { var t = summary(), done = function () { b.textContent = 'Copié'; setTimeout(function () { b.textContent = 'Copier le résumé'; }, 1500); }; if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, function () {}); }
      if (what === 'csv') {
        var csv = 'slot,bet,payout,multiplier\n' + rows().map(function (r) { var bt = parseFloat(r.bet), p = parseFloat(r.pay); return '"' + r.name.replace(/"/g, '""') + '",' + r.bet + ',' + r.pay + ',' + (bt > 0 && p >= 0 ? (p / bt).toFixed(2) : ''); }).join('\n');
        var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'bonus-hunt.csv'; document.body.appendChild(a); a.click(); document.body.removeChild(a);
      }
    });
    sync(true);
    // The address of the overlay follows the three choices next to it.
    var panel = document.querySelector('[data-stream]'); if (!panel) return;
    var adr = panel.querySelector('#overlay-address'), base = adr.value.split('#')[0], pick = panel.querySelectorAll('[data-ov]');
    function address(bg) { return '#' + [].map.call(pick, function (el) { return el.getAttribute('data-ov') + '=' + encodeURIComponent(el.value); }).join('&') + (bg ? '&bg=' + bg : ''); }
    var lines = panel.querySelector('[data-ov="rows"]'), tallOf = function () { return Math.max(640, Math.ceil((+lines.value || 0) * 37.5 / 20) * 20 + 260); };   // the list must never be cut on air
    var SIZES = { panel: '480 \u00d7 640', strip: '1280 \u00d7 120', chips: '900 \u00d7 540' }, size = panel.querySelector('[data-ov-size]'), scene = panel.querySelector('[data-scene]');
    function refresh() {
      adr.value = base + address(); var look = panel.querySelector('[data-ov="look"]').value;
      size.textContent = look === 'panel' ? '480 \u00d7 ' + tallOf() : SIZES[look]; scene.setAttribute('data-scene', look); if (root.DC.overlay) root.DC.overlay(address());
    }
    [].forEach.call(pick, function (el) { el.addEventListener('change', refresh); }); refresh();
    panel.querySelector('[data-open-overlay]').addEventListener('click', function () { window.open(this.getAttribute('data-open-overlay') + address('green'), 'dc-overlay', { panel: 'width=480,height=' + tallOf(), strip: 'width=1280,height=120', chips: 'width=900,height=540' }[panel.querySelector('[data-ov="look"]').value]); });
  }
  function bench(box, read) {
    var go = box.querySelector('[data-sim]'), svg = box.querySelector('[data-chart]'), note = box.querySelector('[data-simnote]'), busy = false, token = 0;
    var ids = ['simRtp', 'simHit', 'simSd', 'simMax'];
    function clear() { token++; busy = false; go.disabled = false; ids.forEach(function (k) { var el = box.querySelector('#r-' + k); if (el) el.textContent = '\u2014'; }); svg.innerHTML = ''; note.textContent = 'Appuie sur le bouton pour jouer un million de tours sur ces rouleaux.'; }
    box.addEventListener('input', clear);
    go.addEventListener('click', function () {
      if (busy) return;
      var v = read(), m = core.slotParse(v.reels, v.pays, v.lines, v.scat, v.frees, v.mult, v.retrigger === 'yes');
      if (m.error) return;
      var exact = core.slotExact(m).total, sim = core.slotSimulator(m, Math.random), TOTAL = 1000000, CHUNK = 25000, pts = [], mine = ++token;
      busy = true; go.disabled = true;
      (function tick() {
        if (mine !== token) return;
        sim.step(CHUNK);
        var mean = sim.sum / sim.spins, sd = Math.sqrt(Math.max(0, sim.sumSq / sim.spins - mean * mean)), half = 1.96 * sd / Math.sqrt(sim.spins);
        pts.push([sim.spins, mean]);
        box.querySelector('#r-simRtp').textContent = pct(mean, 2) + ' (intervalle à 95% : ' + pct(mean - half, 2) + ' à ' + pct(mean + half, 2) + ')';
        box.querySelector('#r-simHit').textContent = pct(sim.hits / sim.spins, 2) + ' des tours paient';
        box.querySelector('#r-simSd').textContent = num(sd, 2) + ' mises par tour';
        box.querySelector('#r-simMax').textContent = num(sim.max, 1) + ' fois la mise';
        var W = 600, H = 220, lo = exact - 0.06, hi = exact + 0.06, X = function (n) { return 40 + (n / TOTAL) * (W - 50); }, Y = function (p) { return 14 + (1 - (Math.min(hi, Math.max(lo, p)) - lo) / (hi - lo)) * (H - 44); };
        svg.innerHTML = '<line class="axis" x1="40" x2="' + (W - 10) + '" y1="' + Y(exact) + '" y2="' + Y(exact) + '"/><text x="' + (W - 12) + '" y="' + (Y(exact) - 6) + '" text-anchor="end">exact ' + pct(exact, 2) + '</text><polyline class="bust" style="stroke:#F1CA4B" points="' + pts.map(function (p) { return X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1); }).join(' ') + '"/><text x="40" y="' + (H - 8) + '">0</text><text x="' + (W - 12) + '" y="' + (H - 8) + '" text-anchor="end">1,000,000 tours</text><text x="4" y="' + (Y(hi) + 4) + '">+6</text><text x="4" y="' + (Y(lo) + 4) + '">-6</text>';
        note.textContent = num(sim.spins, 0) + ' tours joués. La ligne dorée est le retour mesuré, la ligne pointillée le retour exact.';
        if (sim.spins < TOTAL) setTimeout(tick, 0); else { busy = false; go.disabled = false; }
      })();
    });
    clear();
  }

  function converter(box, paint) {
    var f = {}; ['american', 'decimal', 'fractional', 'implied', 'stake'].forEach(function (k) { f[k] = box.querySelector('[data-field="' + k + '"]'); });
    function from(src) {
      var d = src === 'implied' ? 100 / parseFloat(f.implied.value.replace(',', '.')) : parseOdds(f[src].value, src);
      var good = isFinite(d) && d > 1;
      ['american', 'decimal', 'fractional', 'implied'].forEach(function (k) { f[k].setAttribute('aria-invalid', k === src && !good ? 'true' : 'false'); });
      if (!good) return paint({ error: 'Ce n’est pas une cote valide dans ce format. Exemples : -110, 1.91, 10/11, 52.4.' });
      if (src !== 'american') f.american.value = showOdds(d, 'american');
      if (src !== 'decimal') f.decimal.value = showOdds(d, 'decimal');
      if (src !== 'fractional') f.fractional.value = showOdds(d, 'fractional');
      if (src !== 'implied') f.implied.value = (100 / d).toFixed(2);
      var stake = parseFloat(f.stake.value.replace(',', '.'));
      if (!isFinite(stake)) return paint({ error: 'Indique une mise pour voir le retour.' });
      paint({ payout: money(stake * d), profit: money(stake * (d - 1)), breakeven: pct(1 / d, 2) + ' du temps' });
    }
    var last = 'american';
    ['american', 'decimal', 'fractional', 'implied'].forEach(function (k) { f[k].addEventListener('input', function () { last = k; from(k); }); });
    f.stake.addEventListener('input', function () { from(last); });
    from('american');
  }

  function drawRuin(svg, c) {
    if (!svg) return;
    var W = 600, H = 220, L = 44, R = 8, T = 10, B = 24, top = c.units;
    c.r.paths.forEach(function (p) { p.pts.forEach(function (pt) { if (pt[1] > top) top = pt[1]; }); });
    top = Math.ceil(top * 1.05);
    function X(i) { return L + (W - L - R) * i; }
    function Y(v) { return T + (H - T - B) * (1 - Math.max(v, 0) / top); }
    var h = '<line class="axis" x1="' + L + '" y1="' + Y(0) + '" x2="' + (W - R) + '" y2="' + Y(0) + '"/>';
    h += '<line class="start" x1="' + L + '" y1="' + Y(c.units) + '" x2="' + (W - R) + '" y2="' + Y(c.units) + '"/>';
    c.r.paths.forEach(function (p) {
      var pts = p.pts.map(function (pt) { return X(pt[0] / c.bets).toFixed(1) + ',' + Y(pt[1]).toFixed(1); }).join(' ');
      h += '<polyline class="' + (p.bust ? 'bust' : 'run') + '" points="' + pts + '"/>';
    });
    h += '<text x="' + (L - 6) + '" y="' + (Y(0) + 4) + '" text-anchor="end">0</text>';
    h += '<text x="' + (L - 6) + '" y="' + (Y(c.units) + 4) + '" text-anchor="end">' + num(c.units, 0) + '</text>';
    h += '<text x="' + (L - 6) + '" y="' + (Y(top) + 8) + '" text-anchor="end">' + num(top, 0) + '</text>';
    var word = c.word || 'Pari';
    h += '<text x="' + L + '" y="' + (H - 6) + '">' + word + ' 1</text><text x="' + (W - R) + '" y="' + (H - 6) + '" text-anchor="end">' + word + ' ' + num(c.bets, 0) + '</text>';
    svg.innerHTML = h;
  }

  // Small charts drawn from a view's `_plot`: a curve, a row of bars, or a grid of percentages.
  function drawPlot(svg, c, cur) {
    if (!svg) return;
    var W = 600, H = 220, L = 40, R = 10, T = 14, B = 28, h = '', i, j;
    if (c.type === 'line') {
      var x0 = c.pts[0][0], x1 = c.pts[c.pts.length - 1][0], X = function (x) { return L + (W - L - R) * (x - x0) / (x1 - x0); }, Y = function (y) { return T + (H - T - B) * (1 - y / 100); };
      h += '<line class="axis" x1="' + L + '" y1="' + Y(0) + '" x2="' + (W - R) + '" y2="' + Y(0) + '"/><polyline class="curve" points="' + c.pts.map(function (p) { return X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1); }).join(' ') + '"/>';
      if (c.mark) h += '<line class="start" x1="' + X(c.mark[0]) + '" y1="' + Y(0) + '" x2="' + X(c.mark[0]) + '" y2="' + Y(c.mark[1]) + '"/><circle class="dot" cx="' + X(c.mark[0]) + '" cy="' + Y(c.mark[1]) + '" r="4.5"/>';
      h += '<text x="' + (L - 6) + '" y="' + (Y(100) + 4) + '" text-anchor="end">' + c.y1 + '</text><text x="' + (L - 6) + '" y="' + (Y(0) + 4) + '" text-anchor="end">0</text><text x="' + L + '" y="' + (H - 8) + '">' + c.x0 + '</text><text x="' + (W - R) + '" y="' + (H - 8) + '" text-anchor="end">' + c.x1 + '</text>';
    } else if (c.type === 'bars') {
      var n = c.bars.length, top = Math.max.apply(null, c.bars.map(function (b) { return b[1]; })) || 1, slot = (W - L - R) / n, bw = Math.min(46, slot * 0.7);
      c.bars.forEach(function (b, k) {
        var bh = (H - T - B - 14) * b[1] / top, x = L + slot * k + (slot - bw) / 2, y = H - B - bh, val = c.unit === '$' ? (b[1] >= 1000 ? num(b[1], 0) : num(b[1], b[1] < 10 ? 2 : 0)) : (b[1] >= 10 ? num(b[1], 0) : num(b[1], b[1] < 1 ? 2 : 1));
        h += '<rect class="bar' + (b[2] ? ' ' + b[2] : '') + '" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(1, bh).toFixed(1) + '" rx="3"/>';
        h += '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (y - 4).toFixed(1) + '" text-anchor="middle">' + (n > 10 && val.length > 5 ? '' : val) + '</text><text x="' + (x + bw / 2).toFixed(1) + '" y="' + (H - 12) + '" text-anchor="middle">' + b[0] + '</text>';
      });
      h += '<text x="6" y="' + (H - 12) + '">' + (c.unit === '$' ? cur || '$' : '%') + '</text>';
    } else if (c.type === 'grid') {
      var rows = c.cells.length, cols = c.cells[0].length, cw = (W - 70 - R) / cols, ch = (H - 34 - 8) / rows, max = 0;
      c.cells.forEach(function (r) { r.forEach(function (x) { if (x > max) max = x; }); });
      for (i = 0; i < rows; i++) {
        h += '<text x="62" y="' + (34 + ch * i + ch / 2 + 4).toFixed(1) + '" text-anchor="end">' + i + '</text>';
        for (j = 0; j < cols; j++) {
          var val2 = c.cells[i][j], a = max ? val2 / max : 0;
          h += '<rect class="cell" x="' + (70 + cw * j + 1).toFixed(1) + '" y="' + (34 + ch * i + 1).toFixed(1) + '" width="' + (cw - 2).toFixed(1) + '" height="' + (ch - 2).toFixed(1) + '" rx="4" style="fill-opacity:' + (0.06 + a * 0.9).toFixed(2) + '"/>';
          h += '<text class="' + (a > 0.55 ? 'on' : '') + '" x="' + (70 + cw * j + cw / 2).toFixed(1) + '" y="' + (34 + ch * i + ch / 2 + 4).toFixed(1) + '" text-anchor="middle">' + (val2 >= 0.05 ? val2.toFixed(1) + '%' : '') + '</text>';
        }
      }
      for (j = 0; j < cols; j++) h += '<text x="' + (70 + cw * j + cw / 2).toFixed(1) + '" y="26" text-anchor="middle">' + j + '</text>';
      h += '<text x="70" y="12">' + c.x0 + ' en largeur, ' + c.y0.toLowerCase() + ' en hauteur</text>';
    }
    svg.innerHTML = h;
  }
  function boot() { [].forEach.call(document.querySelectorAll('[data-calc]'), setup); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})(typeof globalThis !== 'undefined' ? globalThis : this);
