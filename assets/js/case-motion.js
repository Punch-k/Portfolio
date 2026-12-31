/* Case pages: section fade-ins, hero glow, number counters and charts, without GSAP.
   Everything is visible by default. Only blocks below the first screen wait to fade in,
   and Chart.js is downloaded only when a chart comes near the screen. */
(function () {
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hasIO = 'IntersectionObserver' in window;
  function onView(el, margin, fn) {   /* run fn once when el comes within the margin of the screen */
    if (!hasIO) return fn();
    var o = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { o.disconnect(); fn(); } }, { rootMargin: margin });
    o.observe(el);
  }

  /* 1. Sections fade in as they reach the screen (none are hidden if they start on screen) */
  if (hasIO && !reduce) {
    var vh = window.innerHeight;
    [].forEach.call(document.querySelectorAll('.gsap-reveal'), function (b) {
      if (b.getBoundingClientRect().top < vh) return;
      b.classList.add('rv-wait');
      onView(b, '0px 0px -12% 0px', function () { b.classList.remove('rv-wait'); });
    });
  }

  /* 2. Counters: the real number is in the page; it counts up from 0 when the banner comes into view */
  var banner = document.querySelector('.stat-banner');
  if (banner && !reduce) {
    onView(banner, '0px 0px -20% 0px', function () {
      [].forEach.call(document.querySelectorAll('.counter'), function (c) {
        var target = +c.getAttribute('data-target'), cur = 0;
        (function up() {
          cur += Math.max(target, 1) / 60;
          if (cur < target) { c.textContent = Math.ceil(cur); requestAnimationFrame(up); } else { c.textContent = target; }
        })();
      });
    });
  }

  /* 3. Charts: the page queues them in window.caseCharts; Chart.js loads when the first one is near */
  var SRC = 'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js', waiting = null;
  function withChart(fn) {
    if (window.Chart) return fn();
    if (!waiting) {
      waiting = [];
      var s = document.createElement('script'); s.src = SRC; s.async = true;
      s.onload = function () {
        Chart.defaults.color = 'rgba(237,233,224,0.7)';
        Chart.defaults.font.family = "'DM Sans', sans-serif";
        waiting.forEach(function (f) { f(); });
      };
      document.head.appendChild(s);
    }
    waiting.push(fn);
  }
  function wire(item) {
    var el = document.getElementById(item.id);
    if (!el) return;
    onView(el, '800px 0px', function () { withChart(function () {}); });   /* download early */
    onView(el, '0px 0px -10% 0px', function () { withChart(function () { item.make(el); }); });   /* draw on view, so the animation is seen */
  }
  (window.caseCharts || []).forEach(wire);
  window.caseCharts = { push: wire };
})();
