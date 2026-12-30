/* Moving gradient background behind every section after About.
   Written for this site (no third-party code): one WebGL fragment shader on a fixed canvas.
   Colours: bronze #554226 drifting through deep navies (#03162D, #002027, #020210, #02152A),
   slow wave motion, a light film grain, and an offset that follows the page scroll.
   Fills the page from the top of About (#scrub-section) down (CSS mask, var --grad-top) and the left half of the hero;
   pauses when the tab is hidden; one still frame for reduced motion; plain dark background if no WebGL. */
(function () {
  var start = document.getElementById('scrub-section');
  if (!start) return;
  var cv = document.createElement('canvas');
  var gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false });
  if (!gl) return;

  var COLORS = ['#554226', '#03162D', '#002027', '#020210', '#02152A'];
  var SPEED = 2, WAVE_AMP = 8, WAVE_FX = 1, WAVE_FY = 3, GRAIN = 0.175, SCALE = 0.5;   // SCALE: render at half size on desktop, CSS scales up
  var PHONE = window.matchMedia && window.matchMedia('(max-width: 900px)').matches;
  if (PHONE) { SCALE = Math.min(window.devicePixelRatio || 1, 2) * 0.6; GRAIN *= 0.55; }   // phones: sharper render, finer grain (no chunky blocks)
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var FS = [
    'precision highp float;',
    'uniform vec2 uRes;uniform float uTime;uniform float uScroll;uniform vec3 uC[5];uniform float uAmp;uniform vec2 uFreq;uniform float uGrain;',
    // value noise with smooth interpolation
    'float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}',
    'float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
    ' return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}',
    'float fbm(vec2 p){float v=0.,a=.5;for(int k=0;k<4;k++){v+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}',
    'void main(){',
    ' vec2 uv=gl_FragCoord.xy/uRes;vec2 q=vec2(uv.x*uRes.x/uRes.y,uv.y);',
    ' float t=uTime*.05;float s=uScroll*.00035;',
    // layered waves bend the field (horizontal and vertical pressure), scroll slides it upward
    ' float w=sin(q.x*uFreq.x*2.+t*3.)*.5+sin(q.y*uFreq.y*1.3-t*2.+s*6.)*.5;',
    ' vec2 r=q*1.25+vec2(t*.6,-t*.35+s)+w*uAmp*.012;',
    ' float f=fbm(r+fbm(r*.8+t*.4));',
    ' float g=clamp(f*1.35-.12+.18*sin(t+q.x*1.4+s*2.),0.,1.)*4.;',
    ' vec3 c=uC[1];',
    ' c=mix(c,uC[2],smoothstep(0.,1.,g));c=mix(c,uC[3],smoothstep(1.,2.,g));',
    ' c=mix(c,uC[4],smoothstep(2.,3.,g));c=mix(c,uC[0],smoothstep(3.,4.,g));',
    // soft highlight where the bronze band crests
    ' c+=uC[0]*.35*smoothstep(.62,.9,f);',
    ' float gr=h(gl_FragCoord.xy+fract(uTime)*91.7)-.5;c+=gr*uGrain*.18;',
    ' gl_FragColor=vec4(c,1.);}'
  ].join('\n');

  function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; }
  var vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
  if (!vs || !fs) return;
  var pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
  gl.useProgram(pr);
  var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  var U = {}; ['uRes', 'uTime', 'uScroll', 'uC', 'uAmp', 'uFreq', 'uGrain'].forEach(function (k) { U[k] = gl.getUniformLocation(pr, k); });
  var rgb = [];
  COLORS.forEach(function (hx) { var v = parseInt(hx.slice(1), 16); rgb.push((v >> 16 & 255) / 255, (v >> 8 & 255) / 255, (v & 255) / 255); });
  gl.uniform3fv(U.uC, new Float32Array(rgb));
  gl.uniform1f(U.uAmp, WAVE_AMP); gl.uniform2f(U.uFreq, WAVE_FX, WAVE_FY); gl.uniform1f(U.uGrain, GRAIN);

  cv.id = 'grad-bg'; cv.setAttribute('aria-hidden', 'true');
  document.body.insertBefore(cv, document.body.firstChild);
  document.documentElement.classList.add('has-grad-bg');

  var t = 0, last = 0, raf = 0, on = false;
  var lastW = 0, cssH = 0;
  function size() {
    var w = window.innerWidth, h = window.innerHeight;
    // Phones show/hide the address bar while scrolling, which fires resize. Rebuilding the canvas each time
    // made the background jump; keep the tallest height for the same width and only rebuild on real changes.
    if (w === lastW && h <= cssH && cssH - h < 200) { place(); return; }
    cssH = w === lastW ? Math.max(cssH, h) : h; lastW = w;
    cv.style.height = cssH + 'px';
    cv.width = Math.max(1, Math.round(w * SCALE));
    cv.height = Math.max(1, Math.round(cssH * SCALE));
    gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(U.uRes, cv.width, cv.height);
    place(); draw();
  }
  function place() {
    var top = Math.round(start.getBoundingClientRect().top);
    cv.style.setProperty('--grad-top', Math.max(0, top) + 'px');
    var vis = true;   // always on screen: the hero's left half shows it too
    if (vis !== on) { on = vis; wake(); }
  }
  function draw() { gl.uniform1f(U.uTime, t); gl.uniform1f(U.uScroll, window.scrollY || 0); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  function frame(now) {
    raf = 0;
    if (!on || document.hidden) { last = 0; return; }
    var dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60; last = now;
    t += dt * SPEED; place(); draw();   // place() every frame so the fade edge tracks touch scrolling smoothly
    raf = requestAnimationFrame(frame);
  }
  function wake() { if (!reduce && !raf && on && !document.hidden) raf = requestAnimationFrame(frame); }
  window.addEventListener('resize', size, { passive: true });
  window.addEventListener('scroll', function () { place(); if (reduce) draw(); }, { passive: true });
  document.addEventListener('visibilitychange', function () { last = 0; wake(); });
  size(); wake();
})();
