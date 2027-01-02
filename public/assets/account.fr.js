window.DC_FR = {"This is too large to save.":"C’est trop gros pour être enregistré.","Unreadable request.":"Demande illisible.","Not allowed from here.":"Non autorisé depuis cette page.","Sign-in is not open yet.":"La connexion n’est pas encore ouverte.","Check the email address.":"Vérifie l’adresse e-mail.","Too many codes asked. Wait 15 minutes and try again.":"Trop de codes demandés. Attends 15 minutes et réessaie.","Sign-in is busy. Try again in an hour.":"La connexion est très demandée. Réessaie dans une heure.","The email could not be sent. Try again in a few minutes.":"L’e-mail n’a pas pu partir. Réessaie dans quelques minutes.","Too many tries. Wait an hour.":"Trop d’essais. Attends une heure.","This code has expired. Ask for a new one.":"Ce code a expiré. Demande-en un nouveau.","Wrong code. Check the email and try again.":"Code incorrect. Vérifie l’e-mail et réessaie.","Sign in first.":"Connecte-toi d’abord.","This cannot be saved. Check the name.":"Impossible d’enregistrer. Vérifie le nom.","An account holds 200 saves. Delete one first.":"Un compte garde 200 enregistrements. Supprimes-en un d’abord.","Not found.":"Introuvable.","Something went wrong. Try again.":"Une erreur est survenue. Réessaie.","The list is not open yet.":"La liste n’est pas encore ouverte.","Too many requests. Try again tomorrow.":"Trop de demandes. Réessaie demain.","Too many requests at once. Try again in an hour.":"Trop de demandes en même temps. Réessaie dans une heure.","This link has expired. Subscribe again.":"Ce lien a expiré. Inscris-toi à nouveau.","The payment service does not answer. Try again in a minute.":"Le service de paiement ne répond pas. Réessaie dans une minute.","The shop is not open yet.":"La boutique n’est pas encore ouverte.","Tick both boxes to continue.":"Coche les deux cases pour continuer.","This order was refunded.":"Cette commande a été remboursée.","This link does not match any order.":"Ce lien ne correspond à aucune commande.","Use the link in the email of your order.":"Utilise le lien reçu dans l’e-mail de ta commande.","This link was used too many times. Write to us.":"Ce lien a été utilisé trop de fois. Écris-nous."};
// Accounts: sign-in window, "Save to my account" under the calculators, and the account page.
// Loaded only when accounts.enabled is true in site.config.mjs. Without an account, the only request is the vote total of a demo slot (src/demos.js).
(function () {
  'use strict';
  var doc = document, box = doc.querySelector('[data-account-box]'); if (!box) return;
  var FLAG = 'dc-in', HUNT = 'dc-bonus-hunt', email = '', after = null, pending = null;
  function flag(v) { try { if (v === undefined) return localStorage.getItem(FLAG) === '1'; if (v) localStorage.setItem(FLAG, '1'); else localStorage.removeItem(FLAG); } catch (e) { return false; } }
  function api(method, path, body) {
    return fetch('/api' + path, { method: method, credentials: 'same-origin', headers: method === 'GET' ? {} : { 'Content-Type': 'application/json' }, body: method === 'GET' ? undefined : JSON.stringify(body || {}) })
      .catch(function () { throw { status: 0, message: 'Pas de connexion. Réessaie.' }; })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { if (!r.ok) { if (r.status === 401) flag(false); throw { status: r.status, message: (window.DC_FR || {})[d.error] || d.error || 'Une erreur est survenue. Réessaie.' }; } return d; }); });
  }
  function mk(tag, text, cls) { var el = doc.createElement(tag); if (text) el.textContent = text; if (cls) el.className = cls; return el; }

  // ---- window: address, code, name of the save ----
  function pane(name) {
    [].forEach.call(box.querySelectorAll('[data-pane]'), function (p) { p.hidden = p.getAttribute('data-pane') !== name; });
    var f = box.querySelector('[data-pane="' + name + '"]'), msg = f.querySelector('[role="alert"]'); if (msg) msg.textContent = '';
    box.querySelector('[data-mood]').setAttribute('data-mood', name === 'saved' ? 'win' : name === 'code' ? 'doubt' : 'base');
    if (!box.open) box.showModal();
    var i = f.querySelector('input:not([name="website"])'); if (i) { i.focus(); if (name === 'save') i.select(); }
  }
  function form(name, send) {
    var f = box.querySelector('[data-pane="' + name + '"]');
    f.addEventListener('submit', function (e) {
      e.preventDefault(); var b = f.querySelector('button[type="submit"]'), msg = f.querySelector('[role="alert"]'); if (b.disabled) return;
      b.disabled = true; msg.textContent = '';
      send(f).catch(function (x) { if (x.status === 401) { after = function () { pane('save'); }; pane('email'); return; } msg.textContent = x.message || 'Une erreur est survenue. Réessaie.'; }).then(function () { b.disabled = false; });
    });
  }
  // The slots kept in this browser join the account at sign-in, and leave the browser at sign-out.
  var KEPT = 'dc-slots';
  function kept() { try { var l = JSON.parse(localStorage.getItem(KEPT) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
  function join() { return api('POST', '/favs', { add: kept() }).then(function (d) { localStorage.setItem(KEPT, JSON.stringify(d.kept)); }).catch(function () { /* the list stays in this browser */ }); }
  function leave() { flag(false); try { localStorage.removeItem(KEPT); } catch (e) { /* storage off */ } }
  window.dcAccount = { api: api, signedIn: function () { return flag(); }, signIn: signIn, close: function () { box.close(); } };
  function signIn(then) { after = then || null; pane('email'); }
  form('email', function (f) { email = f.elements.email.value.trim(); return api('POST', '/login', { email: email, website: f.elements.website.value, lang: doc.documentElement.lang }).then(function () { box.querySelector('[data-sent]').textContent = email; f.parentNode.querySelector('[name="code"]').value = ''; pane('code'); }); });
  form('code', function (f) { return api('POST', '/verify', { email: email, code: f.elements.code.value }).then(function () { flag(true); mark(); return join(); }).then(function () { if (after) { var go = after; after = null; go(); } else location.href = '/fr/account/'; }); });
  form('save', function (f) { return api('POST', '/items', { tool: pending.tool, name: f.elements.name.value, state: pending.state }).then(function () { pane('saved'); }); });
  box.querySelector('[data-back]').addEventListener('click', function () { pane('email'); });
  [].forEach.call(box.querySelectorAll('[data-close]'), function (b) { b.addEventListener('click', function () { box.close(); }); });
  box.addEventListener('click', function (e) { if (e.target === box) box.close(); });

  var btn = doc.querySelector('[data-account]');
  function mark() { btn.classList.toggle('in', flag()); btn.setAttribute('aria-label', flag() ? 'Ton compte' : 'Se connecter'); }
  mark(); btn.addEventListener('click', function () { if (flag()) location.href = '/fr/account/'; else signIn(); });

  // ---- audience: one count per page, no cookie. The owner's devices carry a mark and stay out. ----
  var MINE = 'dc-mine', isMine = false; try { isMine = localStorage.getItem(MINE) === '1'; } catch (e) { /* storage off */ }
  if (!isMine && box.hasAttribute('data-count') && !navigator.globalPrivacyControl && navigator.doNotTrack !== '1') {
    var from = (/[?&]utm_source=([\w.-]{1,60})/.exec(location.search) || [])[1] || '';
    try { var ref = doc.referrer && new URL(doc.referrer).hostname; if (!from && ref && ref !== location.hostname) from = ref; } catch (e) { /* no referrer */ }
    api('POST', '/hit', { page: location.pathname, from: from }).catch(function () { /* a visit not counted is fine */ });
  }

  // ---- mailing list: the forms, and the page behind the links of the emails ----
  [].forEach.call(doc.querySelectorAll('[data-list]'), function (f) {
    f.addEventListener('submit', function (e) {
      e.preventDefault(); var b = f.querySelector('button'), msg = f.querySelector('[role="alert"]'); if (b.disabled) return;
      b.disabled = true; msg.textContent = '';
      var picked = f.querySelector('[name="kit"]:checked'), kit = f.getAttribute('data-kit') || (picked && picked.value), ask = { email: f.elements.email.value.trim(), website: f.elements.website.value, lang: doc.documentElement.lang };
      if (kit) { ask.kit = kit; ask.news = f.elements.news.checked; }
      api('POST', '/list', ask).then(function () {
        var done = f.querySelector('[data-ok]'); if (done) { f.querySelector('[data-ask]').hidden = true; done.querySelector('[data-sent]').textContent = ask.email; done.hidden = false; done.focus({ preventScroll: true }); return; }
        var ok = mk('p', 'Regarde tes e-mails et ouvre le lien pour confirmer.', 'join-ok'); ok.setAttribute('role', 'status'); ok.tabIndex = -1; f.textContent = ''; f.appendChild(ok); ok.focus({ preventScroll: true }); }, function (x) { msg.textContent = x.message; b.disabled = false; });
    });
  });
  var lp = doc.querySelector('[data-list-page]');
  if (lp) {
    var step = function (n) { [].forEach.call(lp.querySelectorAll('[data-step]'), function (d) { d.hidden = d.getAttribute('data-step') !== n; }); }, link = /^#(join|leave)=([A-Za-z0-9_-]{43})$/.exec(location.hash);
    if (link) step(link[1]);
    [].forEach.call(lp.querySelectorAll('[data-do]'), function (b) { b.addEventListener('click', function () { var what = b.getAttribute('data-do'); b.disabled = true; api('POST', '/list/' + what, { token: link[2] }).then(function () { lp.querySelector('[data-note]').textContent = ''; history.replaceState(null, '', location.pathname); step(what === 'join' ? 'joined' : 'left'); }, function (x) { lp.querySelector('[data-note]').textContent = x.message; b.disabled = false; }); }); });
  }

  // ---- save buttons ----
  var calc = doc.querySelector('.tool-calc [data-calc]');
  var isHunt = calc && calc.getAttribute('data-custom') === 'hunt';
  // The state of a calculation leaves long texts out (reels, tables): no save there, it would come back as something else.
  if (calc && (isHunt || (calc.dcState && !calc.querySelector('textarea')))) {
    var bar = calc.querySelector(isHunt ? '.hunt .leg-actions' : '.calc-actions');
    if (bar) {
      var save = mk('button', 'Enregistrer dans mon compte', 'btn small'); save.type = 'button'; bar.appendChild(save);
      save.addEventListener('click', function () {
        var state = isHunt ? localStorage.getItem(HUNT) : calc.dcState(), main = calc.querySelector('[data-r]:not([hidden]) .v'), day = new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
        pending = { tool: calc.getAttribute('data-calc'), state: state };
        box.querySelector('[data-pane="save"] input').value = isHunt ? 'Bonus hunt du ' + day : (calc.querySelector('.ticket-head b') || doc.querySelector('h1')).textContent + ', ' + (main.getAttribute('data-to') || main.textContent);
        if (flag()) pane('save'); else signIn(function () { pane('save'); });
      });
    }
  }

  // ---- account page ----
  var page = doc.querySelector('[data-account-page]'); if (!page) return;
  var out = page.querySelector('[data-out]'), inn = page.querySelector('[data-in]'), list = page.querySelector('[data-items]'), note = page.querySelector('[data-note]');
  function say(e) { note.textContent = e.message || ''; }
  function names() { var m = {}; [].forEach.call(page.querySelectorAll('[data-names] option'), function (o) { m[o.value] = o.textContent; }); return m; }
  function openItem(it) {
    note.textContent = '';
    api('GET', '/items/' + it.id).then(function (d) {
      if (d.tool !== 'bonus-hunt-tracker') { location.href = '/fr/tools/' + d.tool + '/#c=' + d.state; return; }
      var now = localStorage.getItem(HUNT);
      if (now && now !== d.state && !confirm('Cela remplace le bonus hunt ouvert dans ce navigateur. Continuer ?')) return;
      localStorage.setItem(HUNT, d.state); location.href = '/fr/tools/bonus-hunt-tracker/';
    }).catch(fail);
  }
  function fail(e) { if (e.status === 401) show(); else say(e); }
  function draw(d) {
    var by = names(); page.querySelector('[data-email]').textContent = d.email; list.textContent = '';
    page.querySelector('[data-none]').hidden = d.items.length > 0;
    d.items.forEach(function (it) {
      var li = mk('li'), t = mk('div'), a = mk('div', '', 'acc-act'), go = mk('button', 'Ouvrir', 'btn small'), del = mk('button', 'Supprimer', 'btn small');
      t.appendChild(mk('b', it.name)); t.appendChild(mk('span', (by[it.tool] || it.tool) + ', ' + new Date(it.at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })));
      go.type = del.type = 'button'; go.setAttribute('aria-label', 'Ouvrir ' + it.name); del.setAttribute('aria-label', 'Supprimer ' + it.name);
      go.addEventListener('click', function () { openItem(it); });
      del.addEventListener('click', function () { if (confirm('Supprimer « ' + it.name + ' » ?')) api('DELETE', '/items/' + it.id).then(show, fail); });
      a.appendChild(go); a.appendChild(del); li.appendChild(t); li.appendChild(a); list.appendChild(li);
    });
  }
  function put(name, n) { page.querySelector(name).textContent = Number(n).toLocaleString('en-US'); }
  function stats() {
    var part = page.querySelector('[data-stats]'); if (!part) return;
    api('GET', '/stats').then(function (s) {
      function fill(name, rows) { var t = part.querySelector(name); t.textContent = ''; rows.slice(0, 10).forEach(function (r) { var tr = mk('tr'); tr.appendChild(mk('td', r.name)); tr.appendChild(mk('td', String(r.n), 'n')); t.appendChild(tr); }); }
      var by = {}, bars = part.querySelector('[data-bars]'), days = [], i, top = 1, all = 0, views = 0;
      s.days.forEach(function (d) { by[d.day] = d; });
      for (i = 29; i >= 0; i--) { var k = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10), d = by[k] || { visitors: 0, views: 0 }; days.push([k, d.visitors, d.views]); top = Math.max(top, d.visitors); all += d.visitors; views += d.views; }
      bars.textContent = '';
      days.forEach(function (d, n) {
        var el = mk('div'), col = mk('i'), when = new Date(d[0] + 'T12:00:00Z').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
        col.style.height = d[1] / top * 100 + '%'; el.appendChild(mk('b', d[1] ? String(d[1]) : '')); el.appendChild(col); el.appendChild(mk('small', n % 7 === 1 ? when : ''));
        el.title = when + ': ' + d[1]; bars.appendChild(el);
      });
      fill('[data-asks]', s.asks || []); fill('[data-waits]', s.waits || []); fill('[data-from]', s.from); fill('[data-pages]', s.pages);
      put('[data-today-n]', days[29][1]); put('[data-visitors-n]', all); put('[data-views-n]', views); put('[data-list-n]', s.list); part.hidden = false;
      var skip = part.querySelector('[data-skip]'); skip.checked = isMine;
      skip.onchange = function () { try { if (skip.checked) localStorage.setItem(MINE, '1'); else localStorage.removeItem(MINE); } catch (e) { skip.checked = false; } };
    }, say);
  }
  // The covers of the slots kept. The names come from the search index of the site.
  function mine(kept) {
    var grid = page.querySelector('[data-mine]'), art = page.getAttribute('data-art'), v = page.getAttribute('data-artv');
    grid.textContent = ''; page.querySelector('[data-none-slots]').hidden = kept.length > 0;
    page.querySelector('.me .mate').setAttribute('data-mood', kept.length ? 'win' : 'base');
    if (!kept.length) return;
    var fr = doc.documentElement.lang === 'fr', s = mk('script'); s.src = fr ? '/assets/search-fr.js' : '/assets/search.js';
    s.onload = function () {
      kept.slice(0, 8).forEach(function (slug) {
        var hit = (window.DC_SEARCH || []).filter(function (e) { return e[1].slice(-slug.length - 13) === '/demo-slots/' + slug + '/'; })[0]; if (!hit) return;
        var a = mk('a', '', 'demo-tile'), img = mk('img'), name = mk('span', '', 'demo-name');
        a.href = (fr ? '/fr' : '') + '/demo-slots/' + slug + '/'; img.src = art + slug + '.webp' + v; img.alt = ''; img.width = 640; img.height = 360;
        name.appendChild(mk('b', hit[0].replace(/ demo(: .*)?$| en démo.*$|^Démo (de |d’)?|\s*:\s*jouer.*$/g, ''))); a.appendChild(img); a.appendChild(name); grid.appendChild(a);
      });
    };
    doc.head.appendChild(s);
  }
  function show() {
    var id = page.querySelector('[data-id]');
    out.hidden = flag(); inn.hidden = id.hidden = true; if (!flag()) return;
    api('GET', '/me').then(function (d) { inn.hidden = id.hidden = false; draw(d); put('[data-saved-n]', d.items.length); if (d.owner) stats(); return api('GET', '/favs').then(function (s) { put('[data-kept-n]', s.kept.length); put('[data-votes-n]', s.votes); mine(s.kept); }, say); }, function (e) { mark(); out.hidden = false; if (e.status !== 401) say(e); });
  }
  page.querySelector('[data-signin]').addEventListener('click', function () { signIn(); });
  page.querySelector('[data-logout]').addEventListener('click', function () { api('POST', '/logout').then(function () { leave(); location.href = '/fr/'; }, say); });
  page.querySelector('[data-export]').addEventListener('click', function () { api('GET', '/export').then(function (d) { var a = mk('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' })); a.download = 'degenclubhouse-account.json'; doc.body.appendChild(a); a.click(); a.remove(); }, fail); });
  page.querySelector('[data-erase]').addEventListener('click', function () { if (confirm('Supprimer ton compte et tout ce qu’il contient ? C’est définitif.')) api('DELETE', '/me').then(function () { leave(); location.href = '/fr/'; }, fail); });
  show();
})();
