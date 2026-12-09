/* Portfolio pixel background: a slow, dithered field of small square pixels in brand gold with a few ivory ones,
   drawn inside any element marked data-pixel-bg (the Simulators hero). Own code, one WebGL fragment shader.
   - pixels on a fixed grid; a drifting noise field decides how dense each area is; a 4x4 ordered-dither
     pattern turns that density into on/off pixels (the "pixel blast" look)
   - a click sends a ring of pixels outward from the click point
   - pauses when the tab is hidden; one still frame for reduced motion; nothing at all without WebGL. */
(function () {
  var host = document.querySelector('[data-pixel-bg]');
  if (!host) return;
  var cv = document.createElement('canvas');
  var gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
  if (!gl) return;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var CELL = 5;          // pixel size in CSS px
  var MAXR = 6;          // ripples kept

  var VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var FS = [
    'precision mediump float;',
    'uniform vec2 uRes;uniform float uTime;uniform float uCell;uniform float uScroll;uniform vec4 uRip[' + MAXR + '];',
    'float h(vec2 p){p=fract(p*vec2(127.1,311.7));p+=dot(p,p+19.19);return fract(p.x*p.y);}',
    'float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}',
    'float fbm(vec2 p){float v=0.,a=.55;for(int k=0;k<4;k++){v+=a*n(p);p=p*2.1+3.7;a*=.5;}return v;}',
    'float b2(vec2 a){a=floor(a);return fract(a.x/2.+a.y*a.y*.75);}',
    'float b4(vec2 a){return b2(.5*a)*.25+b2(a);}',
    'void main(){',
    ' vec2 px=gl_FragCoord.xy;px.y=uRes.y-px.y;',          // top-left origin, CSS px * dpr
    ' vec2 c=floor(px/uCell);vec2 cc=(c+.5)*uCell;',
    ' vec2 q=vec2(c.x,c.y+uScroll/uCell*.35)*.045;',
    ' float t=uTime*.06;',
    ' float v=fbm(q+vec2(t,-t*.6))*.9+fbm(q*.5-vec2(t*.4,t*.2))*.35-.38;',
    ' for(int i=0;i<' + MAXR + ';i++){vec4 r=uRip[i];if(r.w>0.){float d=distance(cc,r.xy);float ring=r.z;',
    '   v+=r.w*exp(-pow((d-ring)/(uCell*5.),2.));}}',
    ' float on=step(b4(c),clamp(v*1.6,0.,1.));',
    ' float y=step(.985,h(c*1.37+floor(uTime*.25)))*step(.55,v);',   // a few brand-yellow pixels in dense areas
    ' vec3 col=mix(vec3(.788,.659,.298),vec3(.929,.914,.878),y);',
    ' float a=on*mix(.13,.42,y);',
    ' gl_FragColor=vec4(col*a,a);}'
  ].join('\n');

  function sh(t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return gl.getShaderParameter(o, gl.COMPILE_STATUS) ? o : null; }
  var vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
  if (!vs || !fs) return;
  var pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var lp = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(lp); gl.vertexAttribPointer(lp, 2, gl.FLOAT, false, 0, 0);
  var U = {}; ['uRes', 'uTime', 'uCell', 'uScroll', 'uRip'].forEach(function (k) { U[k] = gl.getUniformLocation(pr, k); });

  cv.className = 'pixel-bg'; cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;';
  host.appendChild(cv);
  var visible = true;

  var dpr = 1, t = Math.random() * 50, last = 0, raf = 0, rips = [];
  function size() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    var bx = host.getBoundingClientRect(); cv.width = Math.round(bx.width * dpr); cv.height = Math.round(bx.height * dpr);
    gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(U.uRes, cv.width, cv.height); gl.uniform1f(U.uCell, CELL * dpr);
    draw();
  }
  function draw() {
    var arr = new Float32Array(MAXR * 4);
    rips.forEach(function (r, i) { arr[i * 4] = r.x * dpr; arr[i * 4 + 1] = r.y * dpr; arr[i * 4 + 2] = r.age * 520 * dpr; arr[i * 4 + 3] = Math.max(0, 1 - r.age / 1.4) * .9; });
    gl.uniform4fv(U.uRip, arr); gl.uniform1f(U.uTime, t); gl.uniform1f(U.uScroll, 0);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function frame(now) {
    raf = 0; if (document.hidden || !visible) { last = 0; return; }
    var dt = last ? Math.min(.05, (now - last) / 1000) : 1 / 60; last = now;
    t += dt; rips.forEach(function (r) { r.age += dt; }); rips = rips.filter(function (r) { return r.age < 1.4; });
    draw(); raf = requestAnimationFrame(frame);
  }
  function wake() { if (!reduce && !raf && !document.hidden && visible) raf = requestAnimationFrame(frame); }
  window.addEventListener('resize', size, { passive: true });
  if ('ResizeObserver' in window) new ResizeObserver(size).observe(host);
  if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { visible = e[0].isIntersecting; last = 0; wake(); }).observe(host);
  window.addEventListener('pointerdown', function (e) { if (reduce) return; var bx = host.getBoundingClientRect(); if (e.clientY < bx.top || e.clientY > bx.bottom) return; rips.push({ x: e.clientX - bx.left, y: e.clientY - bx.top, age: 0 }); if (rips.length > MAXR) rips.shift(); }, { passive: true });
  document.addEventListener('visibilitychange', function () { last = 0; wake(); });
  size(); wake();
})();
