/* Degen Clubhouse: the gold pieces, drawn live. One WebGL surface renders every piece on screen at the display's own rate;
   the shader lights them with the same softboxes as the Blender scene (brand/3d/render_pieces.py), so the still picture and the live piece match.
   Without a graphics card, on small screens, when the visitor asks for less motion or when the machine cannot keep up, the still picture stays. No dependency. */
(function () {
  'use strict';
  var spots = [].slice.call(document.querySelectorAll('[data-piece]'));
  if (!spots.length || matchMedia('(prefers-reduced-motion: reduce)').matches || innerWidth < 1000 || !window.fetch || !/^http/.test(location.protocol)) return;
  var glc = document.createElement('canvas'), gl = glc.getContext('webgl', { alpha: true, antialias: true, failIfMajorPerformanceCaveat: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
  if (!gl) return;
  var info = gl.getExtension('WEBGL_debug_renderer_info');   // 3D computed by the processor would freeze the page
  if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)))) return;

  var VS = 'attribute vec3 p;attribute vec3 n;attribute float a;uniform mat3 R;uniform vec4 view;uniform float mid;varying vec3 P;varying vec3 N;varying vec2 A;varying vec3 O;' +
    'void main(){vec3 o=p/4000.;o.z+=mid;P=R*o;N=R*n;O=o;float f=floor(a/64.+.001);A=vec2((a-f*64.)/63.,f);' +
    'float d=17.-P.z;vec2 q=(P.xy*17./d-view.xy)*view.z;gl_Position=vec4(q*d,(d-17.)/6.*d,d);}';
  // Light panels: centre, half extents along two axes, radiance. The last one is the graded card the front face mirrors.
  var FS = '#extension GL_OES_standard_derivatives:enable\nprecision highp float;uniform vec3 card;varying vec3 P;varying vec3 N;varying vec2 A;varying vec3 O;' +
    'float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}' +
    'vec3 panel(vec3 p,vec3 r,vec3 c,vec2 h,vec3 e,float ro){vec3 z=-normalize(c);vec3 x=normalize(cross(abs(z.y)>.99?vec3(1.,0.,0.):vec3(0.,1.,0.),z));vec3 y=cross(z,x);float k=dot(r,-z);if(k<.02)return vec3(0.);float t=dot(c-p,-z)/k;if(t<0.)return vec3(0.);vec3 q=p+r*t-c;vec2 u=abs(vec2(dot(q,x),dot(q,y)))-h;float s=.12+t*ro;return e*smoothstep(s,-s,u.x)*smoothstep(s,-s,u.y);}' +
    'vec3 env(vec3 p,vec3 r,float ro){vec3 c=mix(vec3(.03,.028,.034),vec3(.1,.085,.08),smoothstep(-.6,.9,r.z));' +
    'c+=panel(p,r,vec3(-5.5,4.5,8.),vec2(3.5),vec3(6.2),ro);' +
    'c+=panel(p,r,vec3(.5,9.,5.),vec2(5.,1.1),vec3(15.9,15.1,13.7),ro);' +
    'c+=panel(p,r,vec3(8.,-1.,3.5),vec2(1.,4.5),vec3(15.9,13.7,11.1),ro);' +
    'c+=panel(p,r,vec3(-2.,-7.,6.),vec2(4.,1.5),vec3(2.6,2.8,3.4),ro);' +
    'vec3 q=normalize(reflect(vec3(0.,0.,-1.),card));vec3 cc=q*9.5+vec3(1.2,.6,0.);float k=dot(r,q);if(k>.03){float t=dot(cc-p,q)/k;if(t>0.){vec3 d=p+r*t-cc;vec3 x=normalize(cross(vec3(0.,1.,0.),-q));vec3 y=cross(-q,x);vec2 u=vec2(dot(d,x),dot(d,y));float s=.3+t*ro;float g=.5+.5*sin((u.x*.62+u.y*.78)*.62-.9);c+=vec3(1.,.97,.92)*(.2+.72*g*g*(3.-2.*g))*smoothstep(3.2,-1.,abs(u.x)-6.)*smoothstep(3.2,-1.,abs(u.y)-6.);}}' +
    'return c;}' +
    'vec3 agx(vec3 v){v=mat3(.842479,.0423282,.0423757,.0784336,.878469,.0784336,.0792237,.0791661,.879143)*v;v=clamp((log2(max(v,1e-10))+12.47393)/16.5,0.,1.);vec3 a=v*v,b=a*a;v=15.5*b*a-40.14*b*v+31.96*b-6.868*a*v+.4298*a+.1191*v-.00232;' +
    'float l=dot(v,vec3(.2126,.7152,.0722));v=pow(max(v,0.),vec3(1.35));l=dot(v,vec3(.2126,.7152,.0722));v=l+(v-l)*1.24;v=mat3(1.19688,-.0528968,-.0529716,-.0980209,1.1519,-.0980434,-.0990297,-.0989611,1.15107)*v;return clamp(v,0.,1.);}' +
    'void main(){vec3 n=normalize(N);vec3 w=normalize(P-vec3(0.,0.,17.));if(dot(n,w)>0.)n=-n;float br=(hash(floor(O.xy*vec2(220.,14.)))-.5)*.006;vec3 c;float ao=A.x;' +
    'float f=pow(1.-max(0.,dot(-w,n)),5.);if(A.y<.5){n=normalize(n+vec3(br,br*.4,0.));vec3 r=reflect(w,n);c=env(P,r,.13)*mix(vec3(1.,.53,.09),vec3(1.),f)*(.18+.82*ao*ao);}' +
    // lacquer, ruby and ivory: a coloured body under a clear coat
    'else{vec3 r=reflect(w,n);float o=.35+.65*ao;vec3 b=A.y<1.5?vec3(.0035,.0035,.006):A.y<2.5?vec3(.21,.003,.012):vec3(.62,.54,.42);c=env(P,n,.95)*b*.62*o+env(P,r,.07)*(.012+.4*f)*o+vec3(.004,.004,.007);}' +
    'gl_FragColor=vec4(agx(c),1.);}';
  function shader(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
  gl.getExtension('OES_standard_derivatives');
  var prog = gl.createProgram(); gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS));
  ['p', 'n', 'a'].forEach(function (k, i) { gl.bindAttribLocation(prog, i, k); });
  gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { if (window.console) console.warn('pieces', gl.getProgramInfoLog(prog)); return; }
  gl.useProgram(prog); gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0);
  var U = {}; ['R', 'view', 'mid', 'card'].forEach(function (k) { U[k] = gl.getUniformLocation(prog, k); });
  // every still picture shows 4.5 world units, centred on the piece (brand/3d/render_pieces.py)
  var FRAME = 4.5, VQ = spots[0].getAttribute('data-v') || '';
  var OVER = 1.36, meshes = {};
  function load(id) {
    return meshes[id] || (meshes[id] = fetch(spots[0].getAttribute('data-root') + id + '.bin' + VQ).then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (b) {
      var h = new DataView(b), nv = h.getUint32(4, true), ni = h.getUint32(8, true), o = 12, pos = new Int16Array(b, o, nv * 3); o += nv * 6 + (nv % 2 ? 2 : 0);
      var nrm = new Uint8Array(b, o, nv * 4); o += nv * 4;
      var vp = gl.createBuffer(), vn = gl.createBuffer(), ix = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vp); gl.bufferData(gl.ARRAY_BUFFER, pos, gl.STATIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, vn); gl.bufferData(gl.ARRAY_BUFFER, nrm, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ix); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(b, o, ni), gl.STATIC_DRAW);
      return { vp: vp, vn: vn, ix: ix, n: ni };
    }));
  }
  function turn(x, y, z) {   // Blender's XYZ order: x first, then y, then z. Returned in columns.
    var cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z);
    return [cz * cy, sz * cy, -sy, cz * sy * sx - sz * cx, sz * sy * sx + cz * cx, cy * sx, cz * sy * cx + sz * sx, sz * sy * cx - cz * sx, cy * cx];
  }
  var items = spots.map(function (el, i) {
    var it = { el: el, id: el.getAttribute('data-piece'), phase: i * 1.9, on: false, spin: 0, sv: 0, cv: null, mesh: null, born: 0 };
    el.addEventListener('pointerenter', function () { if (Math.abs(it.sv) < 1) it.sv = 7.4; });   // a flick of the pointer spins the piece once
    return it;
  });
  var mx = 0, my = 0, ex = 0, ey = 0, running = false, dead = false, pace = 16, drawn = 0, prev = 0, dpr = Math.min(2, window.devicePixelRatio || 1);
  var over = dpr < 1.5 ? 2 : 1.4;   // drawn larger than shown, then reduced: clean edges on ordinary screens too
  addEventListener('pointermove', function (e) { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });
  function sizeOf(it) { var w = it.el.clientWidth; if (!w) return 0; var s = Math.min(900, Math.round(w * OVER * dpr)); if (it.cv.width !== s) { it.cv.width = it.cv.height = s; it.ctx.imageSmoothingQuality = 'high'; } return s; }
  function draw(now) {
    if (!running) return; requestAnimationFrame(draw);
    pace += (Math.min(200, now - prev) - pace) * 0.05; if (++drawn > 60 && pace > 40) { if (over > 1) { over = 1; drawn = 0; pace = 16; } else { stop(); return; } }   // under 25 frames a second: plain edges first, then the still pictures
    var dt = Math.min(0.05, (now - prev) / 1000); prev = now; var k = 1 - Math.exp(-dt * 5); ex += (mx - ex) * k; ey += (my - ey) * k;
    items.forEach(function (it) {
      if (!it.on || !it.mesh) return; var s = sizeOf(it); if (!s) return; var b = Math.min(1400, Math.round(s * over));
      if (glc.height < b) { glc.width = glc.height = b; }
      // the spin is a damped spring to the next full turn
      if (it.sv || it.spin) { var goal = it.spin > 0.02 || it.sv > 0 ? 6.2832 : 0; it.sv += ((goal - it.spin) * 9 - it.sv * 4.6) * dt; it.spin += it.sv * dt; if (goal && Math.abs(goal - it.spin) < 0.004 && Math.abs(it.sv) < 0.02) { it.spin = 0; it.sv = 0; } }
      var t = now / 1000 + it.phase;
      var R = turn(-0.244 + Math.sin(t * 0.53) * 0.07 + ey * 0.55, 0.419 + Math.sin(t * 0.7) * 0.34 + ex * 0.8 + it.spin, -0.052 + Math.sin(t * 0.41) * 0.03);
      gl.viewport(0, 0, b, b); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix3fv(U.R, false, R); gl.uniform4f(U.view, 0, 0, 2 / (FRAME * OVER), 0); gl.uniform1f(U.mid, 0);
      // the graded card follows the face half way, so the light keeps sweeping over the gold and never leaves it black
      var N = it.spin ? turn(-0.244 + ey * 0.55, 0.419 + Math.sin(t * 0.7) * 0.34 + ex * 0.8, 0) : R, a = [0.3946 * 0.42 + N[6] * 0.58, 0.2419 * 0.42 + N[7] * 0.58, 0.8864 * 0.42 + N[8] * 0.58], l = Math.hypot(a[0], a[1], a[2]); gl.uniform3f(U.card, a[0] / l, a[1] / l, a[2] / l);
      gl.bindBuffer(gl.ARRAY_BUFFER, it.mesh.vp); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, false, 6, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, it.mesh.vn); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 4, 0); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.UNSIGNED_BYTE, false, 4, 3);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, it.mesh.ix); gl.drawElements(gl.TRIANGLES, it.mesh.n, gl.UNSIGNED_SHORT, 0);
      it.ctx.clearRect(0, 0, s, s); it.ctx.drawImage(glc, 0, glc.height - b, b, b, 0, 0, s, s);
      if (!it.born) { it.born = now; it.el.classList.add('live'); }
    });
  }
  function stop() { dead = true; running = false; spots.forEach(function (s) { s.classList.remove('live'); }); }
  function wake() { var want = !dead && !document.hidden && items.some(function (i) { return i.on; }); if (want && !running) { running = true; prev = performance.now(); requestAnimationFrame(draw); } else if (!want) running = false; }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      var it = items[spots.indexOf(e.target)]; it.on = e.isIntersecting;
      if (it.on && !it.cv) { it.cv = document.createElement('canvas'); it.cv.className = 'piece-live'; it.cv.setAttribute('aria-hidden', 'true'); it.ctx = it.cv.getContext('2d'); it.el.appendChild(it.cv); load(it.id).then(function (m) { it.mesh = m; }, function () {}); }
    }); wake();
  }, { rootMargin: '80px' });
  function start() { spots.forEach(function (s) { io.observe(s); }); }
  if (document.readyState === 'complete') start(); else addEventListener('load', start);
  document.addEventListener('visibilitychange', wake);
  glc.addEventListener('webglcontextlost', stop);
})();
