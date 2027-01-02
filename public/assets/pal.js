window.DC_MATE = "<svg class=\"mate\" data-mood=\"smirk\" viewBox=\"0 0 120 114\" fill=\"#0B0D15\" aria-hidden=\"true\"><path class=\"mate-body\" d=\"M32.8 43.06A29 29 0 1 1 87.2 43.06A29 29 0 1 1 68.93 92.93C71.69 103.12 77.25 109.62 86 114H34C42.75 109.62 48.31 103.12 51.07 92.93A29 29 0 1 1 32.8 43.06Z\"/><g data-face=\"smirk\"><g class=\"eyes\"><path d=\"M31 58C34 82 54 80 55 68Z\"/><path d=\"M89 58L65 68C66 80 86 82 89 58Z\"/></g><path class=\"ln\" d=\"M52 86Q62 90 70 83\" stroke-width=\"3.6\"/></g><g data-face=\"win\"><g class=\"eyes\"><path class=\"ln\" d=\"M32 70Q43 54 54 70\" stroke-width=\"6\"/><path class=\"ln\" d=\"M66 70Q77 54 88 70\" stroke-width=\"6\"/></g><path d=\"M46 78H74C73 92 47 92 46 78Z\"/><path d=\"M49.5 78H70.5V81.6H49.5Z\" fill=\"#fff\"/><path class=\"ln\" d=\"M18 30L10 22M102 30L110 22M12 44H3M108 44H117\" stroke-width=\"4.5\" style=\"stroke:#fff\"/></g><g data-face=\"doubt\"><g class=\"eyes\"><path d=\"M31 66H55C54 77 33 77 31 66Z\"/><circle cx=\"77\" cy=\"66\" r=\"11\"/><circle cx=\"73.5\" cy=\"63\" r=\"3.6\" fill=\"#F1CA4B\"/></g><path class=\"ln\" d=\"M66 50L88 46\" stroke-width=\"5\"/><path class=\"ln\" d=\"M53 87H67\" stroke-width=\"3.6\"/></g><g data-face=\"calm\"><g class=\"eyes\"><path class=\"ln\" d=\"M32 68Q43 77 54 68\" stroke-width=\"5.5\"/><path class=\"ln\" d=\"M66 68Q77 77 88 68\" stroke-width=\"5.5\"/></g><path class=\"ln\" d=\"M53 85Q60 90 67 85\" stroke-width=\"3.6\"/></g></svg>";
/* Degen Clubhouse: the club in the corner of the page. This small file only draws the button; the window (club.js) loads at the first click. */
(function () {
  'use strict';
  var doc = document, html = doc.documentElement, fr = html.lang === 'fr', busy = false;
  var b = doc.createElement('button'), hint = doc.createElement('span'); b.type = 'button'; b.className = 'pal'; b.setAttribute('aria-haspopup', 'dialog'); b.setAttribute('aria-expanded', 'false');
  b.setAttribute('aria-label', fr ? 'Demander une slot au trèfle' : 'Ask the club for a slot');
  b.innerHTML = window.DC_MATE;   // the drawing comes from the build, never from a visitor
  hint.className = 'pal-hint'; hint.textContent = fr ? 'Je te trouve une slot ?' : 'Shall I find you a slot?'; hint.setAttribute('aria-hidden', 'true'); b.appendChild(hint);
  b.addEventListener('click', function () {
    if (window.DC_CLUB) return window.DC_CLUB.toggle(b);
    if (busy) return; busy = true; b.classList.add('wait');
    var s = doc.createElement('script'), end = function () { busy = false; b.classList.remove('wait'); };
    s.src = b.dataset.src; s.onload = function () { end(); window.DC_CLUB.toggle(b); }; s.onerror = function () { end(); s.remove(); location.href = html.getAttribute('data-root') + 'demo-slots/'; };
    doc.head.appendChild(s);
  });
  b.dataset.src = doc.currentScript.getAttribute('data-club');
  doc.body.appendChild(b);
  // Out of the way while the page goes down, back as soon as it goes up. A keyboard focus always shows it (style.css).
  // Never on top of a calculator, of the first buttons of the home page or of our slot either: on a phone they use that corner.
  var busyOnes = [].slice.call(doc.querySelectorAll('.calc, .film-rail, .spin-cab, .cost-me')), over = function () {
    return busyOnes.some(function (e) { var c = e.getBoundingClientRect(); return c.right > window.innerWidth - 90 && c.top < window.innerHeight - 20 && c.bottom > window.innerHeight - 90 && getComputedStyle(e).visibility !== 'hidden'; });
  };
  var last = 0, tick = false, look = function () {
    tick = false; if (over()) { last = window.scrollY; b.classList.add('away'); return; } var y = Math.max(0, Math.min(window.scrollY, html.scrollHeight - window.innerHeight)), gap = y - last;
    if (y > 160 && gap > -16 && gap < 8) return;   // a trembling finger changes nothing
    last = y; b.classList.toggle('away', y > 160 && gap > 0);
  };
  look(); addEventListener('resize', look);
  addEventListener('scroll', function () { if (!tick) { tick = true; requestAnimationFrame(look); } }, { passive: true });
})();
