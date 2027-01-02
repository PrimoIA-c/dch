// The bonus hunt, drawn for a stream. The page is empty and transparent until the tracker has something to show.
// The tracker writes the hunt to this browser's storage and announces each change; this page listens to both.
(function () {
  'use strict';
  var root = document.querySelector('[data-overlay]'); if (!root) return;
  var SAVE = 'dc-bonus-hunt', core = window.DC.core, last = '', hunt = null;
  var opt = { rows: 6, cur: '$', bg: 'clear', look: 'panel' }, preview = root.hasAttribute('data-preview');   // preview: the same panel, shown on the page of the tracker
  function options(hash) {
    hash.slice(1).split('&').forEach(function (kv) {
      var i = kv.indexOf('='), k = kv.slice(0, i), v = ''; try { v = decodeURIComponent(kv.slice(i + 1)); } catch (e) {}
      if (k === 'rows' && /^\d+$/.test(v)) opt.rows = Math.min(20, parseInt(v, 10));
      if (k === 'cur') opt.cur = v.slice(0, 3);
      if (k === 'look') opt.look = v === 'strip' || v === 'chips' ? v : 'panel';
      if (k === 'bg') opt.bg = v === 'green' || v === 'dark' ? v : 'clear';
    });
    root.setAttribute('data-look', opt.look); if (!preview) document.documentElement.setAttribute('data-bg', opt.bg);
  }
  var part = {}; [].forEach.call(root.querySelectorAll('[data-o]'), function (el) { part[el.getAttribute('data-o')] = el; });
  function put(k, text) { if (part[k].textContent !== text) part[k].textContent = text; }
  function say(k) { return root.querySelector('[data-say="' + k + '"]').textContent; }
  function n(x, dp) { return x.toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp }); }
  function cash(x) { var t = n(x, x % 1 ? 2 : 0); return document.documentElement.lang === 'fr' && opt.cur ? t + '\u00a0' + opt.cur : opt.cur + t; }
  function times(x) { return x == null ? '\u2014' : n(x, 1) + 'x'; }
  function row(r, i, state) {
    var li = document.createElement('li'); li.className = state;
    [['i', String(i + 1)], ['b', r.name], ['span', cash(r.bet)], ['em', r.pay === null ? (state === 'next' ? say('next') : '') : times(r.x)]].forEach(function (c) { var el = document.createElement(c[0]); el.textContent = c[1]; li.appendChild(el); });
    return li;
  }
  function draw() {
    // The figures need a start balance above what was left. The list does not: a wrong balance must not empty the screen.
    var h = hunt && core.hunt(hunt.start, hunt.kept, hunt.rows), figures = !!h && !h.error;
    if (hunt && !figures) h = core.hunt(1, 0, hunt.rows);
    var empty = !h || h.error, wait = document.querySelector('[data-wait]'); root.hidden = !!empty; if (wait) wait.hidden = !empty || !!window.obsstudio; if (empty) return;   // inside OBS nothing but the hunt ever goes on air
    put('count', h.opened + ' / ' + h.n);
    put('need', figures ? times(h.need) : '\u2014'); put('avg', times(h.avg)); put('leftname', say(figures && h.done ? 'result' : 'rest')); put('left', !figures ? '\u2014' : h.done ? (h.pnl < 0 ? '-' : '+') + cash(Math.abs(h.pnl)) : times(h.left));
    put('won', cash(h.won)); put('cost', figures ? cash(h.cost) : '\u2014');
    root.classList.toggle('ahead', figures && h.won >= h.cost); root.classList.toggle('over', figures && h.done);
    var next = -1; h.rows.some(function (r, i) { if (r.pay === null) { next = i; return true; } return false; });
    put('nowname', say(next < 0 ? 'best' : 'opening')); put('now', next >= 0 ? h.rows[next].name : h.best ? h.best.name + ', ' + times(h.best.x) : '\u2014');
    // Keep the bonus being opened in view, with the ones just opened above it.
    var from = Math.max(0, Math.min(h.n - opt.rows, (next < 0 ? h.n : next) - Math.ceil(opt.rows / 2))), list = part.list; list.textContent = '';
    h.rows.slice(from, from + opt.rows).forEach(function (r, k) { var i = from + k; list.appendChild(row(r, i, r === h.best ? 'best' : i === next ? 'next' : r.pay === null ? 'todo' : 'past')); });
    list.hidden = !opt.rows;
    if (opt.look === 'chips') window.DC.piles(part.piles, h, figures ? h.need : 0, Math.max(0, Math.min(h.n - 12, (next < 0 ? h.n : next) - 8)), 12);
  }
  function take(raw) {
    if (!raw || raw === last) return; var v; try { v = JSON.parse(raw); } catch (e) { return; }
    if (!v || typeof v.rows !== 'string') return;
    last = raw; hunt = { rows: v.rows, start: parseFloat(v.start), kept: parseFloat(v.kept) }; draw();
  }
  function stored() { try { take(localStorage.getItem(SAVE)); } catch (e) {} }
  window.DC.overlay = function (hash) { options(hash); draw(); };
  options(preview ? ((document.getElementById('overlay-address') || {}).value || '').replace(/^[^#]*/, '') : location.hash); draw(); stored();
  addEventListener('storage', function (e) { if (e.key === SAVE) take(e.newValue); });
  if (!preview) addEventListener('hashchange', function () { options(location.hash); draw(); });
  if (typeof BroadcastChannel === 'function') {
    var bc = new BroadcastChannel(SAVE);
    bc.onmessage = function (e) { if (typeof e.data === 'string') take(e.data); };
    bc.postMessage({ hello: 1 });
  }
})();
