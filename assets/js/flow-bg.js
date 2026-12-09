/* Flow background: slow gold lines drifting behind every section after About.
   Written for this site (no third-party code). Canvas 2D, one fixed layer behind the content:
   - starts at the top border of the Case Studies section and fades in over 140px,
   - fades out toward the left and right edges and the bottom of the screen,
   - lines bend away from the cursor and ease back,
   - pauses when the tab is hidden or the section is above the screen; one still frame for reduced motion. */
(function () {
  var start = document.getElementById('section-cases');
  if (!start || !window.HTMLCanvasElement) return;

  var OPACITY = 0.5;          // whole layer
  var LINE = '201,168,76';    // --gold
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var cv = document.createElement('canvas');
  cv.id = 'flow-bg';
  cv.setAttribute('aria-hidden', 'true');
  document.body.insertBefore(cv, document.body.firstChild);
  document.documentElement.classList.add('has-flow-bg');
  var ctx = cv.getContext('2d');

  var W = 0, H = 0, dpr = 1, gap = 16, step = 12, edge = null;
  var t = Math.random() * 100, last = 0, raf = 0, on = false;
  var mouse = { x: -9999, y: -9999, tx: -9999, ty: -9999, k: 0 };

  function size() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    gap = W < 700 ? 20 : 16;
    step = W < 700 ? 16 : 12;
    // horizontal fade at both sides (fade = 1: a soft edge about 22% wide)
    edge = ctx.createLinearGradient(0, 0, W, 0);
    edge.addColorStop(0, 'rgba(0,0,0,0)');
    edge.addColorStop(0.22, 'rgba(0,0,0,1)');
    edge.addColorStop(0.78, 'rgba(0,0,0,1)');
    edge.addColorStop(1, 'rgba(0,0,0,0)');
    place();
    if (reduce || !on) draw();
  }

  // where the layer begins: the top of Case Studies, clipped and softened with a CSS mask
  function place() {
    var top = Math.round(start.getBoundingClientRect().top);
    cv.style.setProperty('--flow-top', Math.max(0, top) + 'px');
    var vis = top < H;
    if (vis !== on) { on = vis; if (on) wake(); }
  }

  // smooth wave height for line i at x (sum of slow sines with per-line phase)
  function wave(i, x, time) {
    var p = i * 0.37;
    return Math.sin(x * 0.0042 + time * 0.35 + p) * 18
         + Math.sin(x * 0.0091 - time * 0.22 + p * 1.7) * 9
         + Math.sin(x * 0.0017 + time * 0.13 + i * 0.11) * 26;
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    var n = Math.ceil(H / gap) + 6, R = 160, R2 = R * R;
    ctx.lineWidth = 1;
    for (var i = -3; i < n; i++) {
      var y0 = i * gap, a = 0.40 + 0.16 * Math.sin(i * 0.9 + t * 0.2);
      ctx.strokeStyle = 'rgba(' + LINE + ',' + a.toFixed(3) + ')';
      ctx.beginPath();
      for (var x = -step; x <= W + step; x += step) {
        var y = y0 + wave(i, x, t);
        if (mouse.k > 0.01) {                       // push lines away from the cursor
          var dx = x - mouse.x, dy = y - mouse.y, d2 = dx * dx + dy * dy;
          if (d2 < R2 * 4) y += (dy >= 0 ? 1 : -1) * 34 * mouse.k * Math.exp(-d2 / R2);
        }
        if (x === -step) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'destination-in';   // side fade
    ctx.fillStyle = edge; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
  }

  function frame(now) {
    raf = 0;
    if (!on || document.hidden) { last = 0; return; }
    var dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60; last = now;
    t += dt * 0.6;
    mouse.x += (mouse.tx - mouse.x) * 0.12; mouse.y += (mouse.ty - mouse.y) * 0.12;
    mouse.k *= Math.pow(0.35, dt);                        // the bend eases back when the cursor rests
    draw();
    raf = requestAnimationFrame(frame);
  }
  function wake() { if (!reduce && !raf && on && !document.hidden) raf = requestAnimationFrame(frame); }

  window.addEventListener('resize', size, { passive: true });
  window.addEventListener('scroll', place, { passive: true });
  window.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    if (mouse.tx < -9000) { mouse.x = e.clientX; mouse.y = e.clientY; }
    mouse.tx = e.clientX; mouse.ty = e.clientY; mouse.k = Math.min(1, mouse.k + 0.25);
  }, { passive: true });
  document.addEventListener('visibilitychange', function () { last = 0; wake(); });

  cv.style.opacity = OPACITY;
  size();
  wake();
})();
