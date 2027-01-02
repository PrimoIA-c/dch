/* Degen Clubhouse: the film of the chip on the home page (docs/48). 159 pictures rendered once: the chip rolls in by itself, then the scroll plays one short scene.
   Title and figure are painted on the wall and the table by WebGL, from the text of the page: same film in every language.
   The page is complete without it: a bare wall and the title in HTML. Slow line, data saver or less motion: two still pictures. */
(function () {
  'use strict';
  var box = document.querySelector('[data-film]'); if (!box) return;
  var BASE = box.getAttribute('data-film'), V = box.getAttribute('data-v') || '', q = function (s) { return box.querySelector(s); };
  var pin = q('.film-pin'), scene = q('.film-scene'), cv = q('canvas'), says = [].slice.call(box.querySelectorAll('.film-say')), figure = q('[data-film-n]').textContent.trim();
  var LINES = [].map.call(box.querySelectorAll('.film-title span'), function (s) { return s.textContent.trim().toUpperCase(); });
  var net = navigator.connection || {}, calm = matchMedia('(prefers-reduced-motion: reduce)').matches || net.saveData || /(^|-)[23]g$/.test(net.effectiveType || '');
  var REST = 78, CUT = 158, LAST = 158, PACKS = 10, SAY = +q('.film-say.two').getAttribute('data-a'), CAP = 0.715, TALL = '"League Gothic"';
  var gl = null; try { gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); } catch (e) {}
  if (!gl) { box.classList.add('plat'); return; }

  var VS = '#version 300 es\nin vec2 p;out vec2 s;void main(){s=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0,1);}';
  // F: the picture on top, the mask of the chip under it. A: the title, on the wall. B: the figure, on the table. Both take the shade of the set and pass behind the chip.
  var FS = '#version 300 es\nprecision highp float;in vec2 s;out vec4 o;uniform sampler2D F,A,B;uniform vec4 crop,ra,rb;uniform mat3 ha,hb;uniform float la,lb,px,wp,tall;\n' +
    'float paint(sampler2D t,mat3 h,vec4 r,float l,vec2 u){vec3 q=h*vec3(u.x,1.-u.y,1.);vec2 w=(q.xy/q.z-r.xy)/r.zw;if(w.x<0.||w.y<0.||w.x>1.||w.y>1.)return 0.;vec2 k=vec2(w.x,1.-w.y),z=exp2(l)*.62/vec2(textureSize(t,0));float v=0.,n=max(0.,l-1.6);for(int i=0;i<16;i++){float f=float(i)+.5,d=sqrt(f/16.),g=f*2.39996;v+=textureLod(t,k+z*d*vec2(cos(g),sin(g)),n).r;}return v/16.;}\n' +
    'void main(){vec2 u=crop.xy+s*crop.zw;vec3 c=texture(F,vec2(u.x,clamp(u.y,px,1.-px)*2./3.)).rgb;float m=texture(F,vec2(u.x*.5,(2.+clamp(u.y,px,1.-px))/3.)).r;' +
    'vec3 q=ha*vec3(u.x,1.-u.y,1.);float a=paint(A,ha,ra,la,u)*smoothstep(wp-.14,wp,(q.y/q.z-ra.y)/ra.w),b=paint(B,hb,rb,lb,u),t=max(a,b)*(1.-smoothstep(.04,.96,m));' +
    'float k=smoothstep(.34,.90,c.r);vec3 d=mix(vec3(.50,.20,.13),vec3(1.,.935,.82),k)+(c.g-.18)*.25;vec3 e=c;e*=1.-.26*(1.-smoothstep(.05,.15,s.y))*(1.-m);e*=1.-.27*smoothstep(.56,.84,s.y)*max(tall,1.-smoothstep(.34,.62,s.x))*(1.-m);o=vec4(mix(e,d,t),1.);}';
  var P, U = {}, tex;
  function shader(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
  function setup() {
    P = gl.createProgram(); gl.attachShader(P, shader(gl.VERTEX_SHADER, VS)); gl.attachShader(P, shader(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P);
    if (!gl.getProgramParameter(P, gl.LINK_STATUS)) return false;
    gl.useProgram(P); ['F', 'A', 'B', 'crop', 'ra', 'rb', 'ha', 'hb', 'la', 'lb', 'px', 'wp', 'tall'].forEach(function (n) { U[n] = gl.getUniformLocation(P, n); });
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); var p = gl.getAttribLocation(P, 'p'); gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    tex = [0, 1, 2].map(function (i) { var t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, i ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); return t; });
    gl.uniform1i(U.F, 0); gl.uniform1i(U.A, 1); gl.uniform1i(U.B, 2); return true;
  }
  if (!setup()) { box.classList.add('plat'); return; }

  // 3 x 3 matrices, by columns as WebGL wants them: a point of the wall (w) or of the table (g) to a point of the picture
  function inv(m) { var a = m[0], b = m[1], c = m[2], d = m[3], e = m[4], f = m[5], g = m[6], h = m[7], i = m[8], A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, D = a * A + b * B + c * C; return [A / D, (c * h - b * i) / D, (b * f - c * e) / D, B / D, (a * i - c * g) / D, (c * d - a * f) / D, C / D, (b * g - a * h) / D, (a * e - b * d) / D]; }
  function mul(a, b) { var r = []; for (var c = 0; c < 3; c++) for (var i = 0; i < 3; i++) r.push(a[i] * b[c * 3] + a[3 + i] * b[c * 3 + 1] + a[6 + i] * b[c * 3 + 2]); return r; }
  function at(m, x, y) { var z = m[2] * x + m[5] * y + m[8]; return [(m[0] * x + m[3] * y + m[6]) / z, (m[1] * x + m[4] * y + m[7]) / z]; }
  var PLANS, plans, set, W, H, dpr, crop, rect = { a: [0, 0, 1, 1], b: [0, 0, 1, 1] }, dens = { a: 1, b: 1 }, ca = document.createElement('canvas'), cb = document.createElement('canvas'), num = {};
  function spot(f, k, x, y) { return at(inv(plans[f][k]), crop[0] + x * crop[2], 1 - (crop[1] + y * crop[3])); }   // a point of the screen (0 to 1, down) on the wall or the table
  function upload(i, c) { gl.activeTexture(gl.TEXTURE0 + i); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); }
  // The title. Its lines, sizes and place are read from .film-title (style.css), so the HTML title hands over to the painted one without a jump.
  function title() {
    var h1 = q('.film-title'), l = h1.offsetLeft / W, r = 1 - l, top = h1.offsetTop / H, p0 = spot(REST, 'w', l, top), x = p0[0], z = p0[1], full = spot(REST, 'w', r, top)[0] - x, unit = W * (r - l) / full, ppu = Math.min(260, unit * dpr), g, rows = [], at0 = -1;
    [].forEach.call(h1.children, function (s, i) { var y = s.offsetTop, f = parseFloat(getComputedStyle(s).fontSize) / unit; if (i && Math.abs(y - at0) < 4) rows[rows.length - 1][0] += ' ' + LINES[i]; else rows.push([LINES[i], f, y / unit]); at0 = y; });
    var end = rows[rows.length - 1], pad = 0.25;
    ca.width = Math.ceil((full + pad * 2) * ppu); ca.height = Math.ceil((end[2] + end[1] * CAP + pad * 2) * ppu); g = ca.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, ca.width, ca.height); g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
    rows.forEach(function (k) { g.font = k[1] * ppu + 'px ' + TALL; g.fillText(k[0], pad * ppu, (pad + k[2] + k[1] * CAP) * ppu); });
    rect.a = [x - pad, z + pad - ca.height / ppu, ca.width / ppu, ca.height / ppu]; dens.a = ppu; upload(1, ca);
  }
  // The figure, standing on the table. Its digits climb one after the other (rise).
  function number() {
    var tall = set === 'p', l = tall ? 0.05 : Math.max(28 / W, 0.022), yb = (q('.film-say.two').offsetTop - (tall ? 14 : 26)) / H, r = tall ? 0.87 : 0.5, g = cb.getContext('2d'); g.font = '100px ' + TALL;
    var wd = g.measureText(figure).width / 100; if (tall) yb = Math.min(0.775, yb); r = Math.min(r, l + (yb - (tall ? 0.605 : q('.film-title').offsetTop / H)) * H * wd / (CAP * W));
    var a = spot(CUT, 'g', l, yb), b = spot(CUT, 'g', r, yb), em = W * (r - l) / wd, x = (l + r) / 2, m = spot(CUT, 'g', x, yb), t = spot(CUT, 'g', x, yb - CAP * em / H), ppu = Math.min(900, em * dpr);
    num = { ppu: ppu, t: -1, S: [(b[0] - a[0]) / wd, (b[1] - a[1]) / wd, 0, (t[0] - m[0]) / CAP, (t[1] - m[1]) / CAP, 0, a[0], a[1], 1] };
    cb.width = Math.ceil((wd + 0.2) * ppu); cb.height = Math.ceil((CAP + 0.2) * ppu); rect.b = [-0.1, -0.1, cb.width / ppu, cb.height / ppu]; dens.b = ppu; rise(0);
  }
  function rise(t) {
    t = Math.round(t * 40) / 40; if (t === num.t) return; num.t = t;
    var g = cb.getContext('2d'), p = num.ppu, b = cb.height - 0.1 * p, h = CAP * p, x = 0.1 * p; g.fillStyle = '#000'; g.fillRect(0, 0, cb.width, cb.height); g.save(); g.beginPath(); g.rect(0, b - h * 1.02, cb.width, h * 1.04); g.clip(); g.fillStyle = '#fff'; g.font = p + 'px ' + TALL;
    figure.split('').forEach(function (ch, i) { var u = Math.min(1, Math.max(0, t * 1.7 - i * 0.17)), e = 1 - Math.pow(1 - u, 4); g.fillText(ch, x, b + (1 - e) * h * 1.1); x += g.measureText(ch).width; }); g.restore(); upload(2, cb);
  }

  // Pictures: packs of 16, cut as they arrive. The first five hold the arrival; the rest waits for a first move of the visitor.
  var blobs = [], bmp = {}, shown = -1, cur = 0, intro = null, front = -1, fineOne = null, queue = [], busy = 0, moved = false;
  function file(f) { return fetch(BASE + f + V).then(function (r) { if (!r.ok) throw r.status; return r; }); }
  function still(s, k) { file(s + '-' + ('00' + k).slice(-3) + '.webp').then(function (r) { return r.blob(); }).then(function (b) { if (s === set) { blobs[k] = b; kick(); } }).catch(function () {}); }
  function sharp(s) { file(s + '-078.webp').then(function (r) { return r.blob(); }).then(createImageBitmap).then(function (b) { if (s === set) { fineOne = b; shown = -1; kick(); } }).catch(function () {}); }
  function load() {
    fineOne = null; blobs = []; bmp = {}; shown = front = -1; queue = []; busy = 0;
    if (calm) { [REST, CUT].forEach(function (k) { still(set, k); }); return; }
    var here = intro === null ? Math.floor(cur / 16) : 0; for (var i = 0; i < PACKS; i++) queue.push(i);
    queue.sort(function (a, b) { return Math.abs(a - here) - Math.abs(b - here) || a - b; }); pump();
  }
  function pump() { while (busy < 3 && queue.length && (moved || intro === null || queue[0] < 5)) { busy++; pack(set, queue.shift()); } }
  function pack(s, n) {
    var k = n * 16, buf = new Uint8Array(0), end = function () { if (s !== set) return; busy--; if (n === 4) sharp(s); if (!queue.length && !busy) front = LAST; kick(); pump(); };
    file(s + ('0' + n).slice(-2) + '.bin').then(function (r) { var rd = r.body.getReader(); return rd.read().then(function part(x) {
      if (s !== set) { rd.cancel(); return; } if (x.done) return;
      var t = new Uint8Array(buf.length + x.value.length), o = 0; t.set(buf); t.set(x.value, buf.length);
      while (t.length >= o + 12) { var z = (t[o + 4] | t[o + 5] << 8 | t[o + 6] << 16 | t[o + 7] << 24) + 8; if (t.length < o + z) break; blobs[k++] = new Blob([t.subarray(o, o + z)], { type: 'image/webp' }); o += z; }
      buf = t.slice(o); kick(); return rd.read().then(part); }); }).then(end, end);
  }
  function near(f) { for (var d = 0; d <= LAST; d++) { if (blobs[f - d]) return f - d; if (blobs[f + d]) return f + d; } return -1; }
  // only the pictures around the current one stay decoded
  function prep(f, dir) {
    var s = set, keep = {}; for (var j = -3; j < 10; j++) (function (k) { if (k < 0 || k > LAST || !blobs[k]) return; keep[k] = 1; if (!bmp[k]) { bmp[k] = 1; createImageBitmap(blobs[k]).then(function (b) { if (s === set && bmp[k]) { bmp[k] = b; kick(); } else b.close(); }, function () { delete bmp[k]; }); } })(f + j * dir);
    Object.keys(bmp).forEach(function (k) { if (!keep[k] && +k !== shown) { if (bmp[k].close) bmp[k].close(); delete bmp[k]; } });
  }
  function draw(f) {
    var fine = fineOne && f === REST && Math.abs(cur - REST) < 0.01, b = fine ? fineOne : bmp[f], id = fine ? -2 : f; if (!b || !b.close) return;
    if (shown !== id) { gl.activeTexture(gl.TEXTURE0); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, b); shown = id; }
    var p = plans[f], G; rise(calm ? (f === CUT ? 1 : 0) : Math.max(0, up)); G = mul(plans[CUT].g, num.S);   // the figure holds its place above the words
    var lod = function (r, c, k) { var i = inv(k), z = at(i, 0.3, 0.6), y = at(i, 0.31, 0.6), u = Math.hypot(y[0] - z[0], y[1] - z[1]) / 0.01; return Math.max(0, Math.log2(Math.max(1, c * 0.22 / crop[2] * u * dens[r]))); };
    gl.uniformMatrix3fv(U.ha, false, inv(p.w)); gl.uniformMatrix3fv(U.hb, false, inv(G)); gl.uniform1f(U.wp, 1.16 * Math.min(1, Math.max(0, (f - 83) / 8))); gl.uniform4fv(U.ra, rect.a); gl.uniform4fv(U.rb, rect.b); gl.uniform4fv(U.crop, crop); gl.uniform1f(U.px, 1 / 900); gl.uniform1f(U.tall, set === 'p' ? 1 : 0);
    gl.uniform1f(U.la, lod('a', p.bw, p.w)); gl.uniform1f(U.lb, lod('b', p.bg, G)); gl.viewport(0, 0, cv.width, cv.height); gl.drawArrays(gl.TRIANGLES, 0, 3); box.classList.add('on');
  }
  function size() {
    W = scene.clientWidth; H = scene.clientHeight; var s = W / H <= 1 ? 'p' : 'l', fa = s === 'p' ? 9 / 16 : 1.6, a = W / H, cw = 1, ch = 1; dpr = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    if (a > fa) ch = fa / a; else cw = a / fa; crop = [(1 - cw) * (s === 'p' ? 0.5 : 0.86), (1 - ch) * (s === 'p' ? 0.5 : 0.42), cw, ch];
    if (s !== set) { set = s; plans = PLANS[s]; load(); } title(); number(); shown = -1; kick();
  }
  // The chip has landed: fetch the rest of the film before the visitor scrolls, unless the phone asks to save data
  function rest() { var n = navigator.connection || {}; if (moved || n.saveData || /2g|3g/.test(n.effectiveType || '')) return; moved = true; pump(); }
  function aim() { var r = box.getBoundingClientRect(); return REST + (LAST - REST) * Math.min(1, Math.max(0, -r.top / (r.height - pin.clientHeight))); }
  var raf = 0, last = 0, LATE = -0.6, up = LATE; function kick() { if (!raf) raf = requestAnimationFrame(tick); }
  function tick(now) {
    raf = 0; var dt = Math.min(50, now - last || 16), goal = aim(), more = false; last = now;
    if (cur === LAST && goal === LAST && box.getBoundingClientRect().bottom < 0) return;
    if (calm) cur = goal < 110 ? REST : CUT;
    else if (intro !== null && cur < REST) { if (goal > REST + 1) { intro = null; more = true; pump(); } else { while (blobs[front + 1]) front++; if (front >= Math.min(REST, cur + 20)) cur = Math.min(REST, cur + dt * 0.03); if (cur >= REST) { cur = REST; rest(); } more = true; } }
    else { var d = goal - cur; cur += d * (1 - Math.exp(-dt / 95)); if (Math.abs(goal - cur) < 0.02) cur = goal; else more = true; }
    // the figure climbs by the clock, not by the scroll: wherever the visitor stops, it is whole or it is not there
    var want = cur >= SAY ? 1 : LATE; if (up !== want) { up = want > 0 ? Math.min(1, up + dt / 620) : Math.max(LATE, Math.min(0.99, up) - dt / 260); more = true; }   // below zero: the sentence before it is still leaving
    var f = near(Math.round(cur)); if (f >= 0) { prep(f, goal >= cur ? 1 : -1); draw(f); }
    says.forEach(function (b) { b.classList.toggle('on', cur >= +b.getAttribute('data-a') && cur < +b.getAttribute('data-b')); }); if (more) kick();
  }
  function start() {
    Promise.all([file('plans.json').then(function (r) { return r.json(); }), document.fonts.load('100px ' + TALL)]).then(function (r) {
      PLANS = r[0]; H = scene.clientHeight; if (calm || scrollY > 40) { cur = calm ? REST : aim(); moved = true; } else intro = 1;
      box.classList.add('live'); ['scroll', 'pointermove', 'touchstart', 'keydown'].forEach(function (k) { addEventListener(k, function once() { removeEventListener(k, once); moved = true; pump(); }, { passive: true }); });
      addEventListener('scroll', kick, { passive: true }); addEventListener('resize', size); size();
    }).catch(function () { box.classList.add('plat'); });
  }
  cv.addEventListener('webglcontextlost', function () { box.classList.remove('on'); box.classList.add('plat'); });
  // the page first, the film after
  if (document.readyState === 'complete') start(); else addEventListener('load', function () { setTimeout(start, 60); });
  window.__film = function () { return { cur: cur, shown: shown, set: set, calm: !!calm, got: blobs.filter(Boolean).length }; };
})();
