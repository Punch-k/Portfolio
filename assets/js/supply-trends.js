/* Supply Trends footer marquee for the case pages: fills #pulse-track from data/pulse.json (refreshed every 6h
   by the GitHub Action) and lines the footer text up with the Let's Connect block above it. Hides itself if the data fails.
   The news is only fetched when the footer comes near the screen, capped at 15 stories, and the strip pauses while off screen. */
(function () {
  var me = document.currentScript && document.currentScript.src;   /* data path relative to this file, so folder pages work too */
  var yr = document.getElementById('ft-year'); if (yr) yr.textContent = new Date().getFullYear();   /* copyright year stays current */
  var wire = document.getElementById('pulse-wire'), track = document.getElementById('pulse-track');
  var ft = document.querySelector('footer.site-footer'), ref = document.querySelector('#section-get-in-touch .ct-content');
  if (!wire || !track) return;
  function align() {
    if (!ft || !ref) return;
    var x = Math.round(ref.getBoundingClientRect().left - ft.getBoundingClientRect().left);
    document.documentElement.style.setProperty('--ft-x', Math.max(16, x) + 'px');
  }
  align(); window.addEventListener('resize', align, { passive: true }); window.addEventListener('load', align);
  function el(tag, txt) { var e = document.createElement(tag); if (txt != null) e.textContent = txt; return e; }
  function ago(iso) { if (!iso) return ''; var h = Math.round((Date.now() - Date.parse(iso)) / 36e5); return h < 1 ? 'just now' : h < 24 ? h + 'h ago' : Math.round(h / 24) + 'd ago'; }
  function load() {
  fetch(me ? new URL('../../data/pulse.json', me).href : 'data/pulse.json').then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) {
    var items = (d.news || []).slice(0, 15).map(function (n) {
      var a = el('a'); a.className = 'pulse-item'; a.href = n.link; a.target = '_blank'; a.rel = 'noopener noreferrer';
      a.appendChild(el('span', n.source)); a.appendChild(document.createTextNode(n.title));
      if (n.date) a.appendChild(el('time', ago(n.date)));
      return a;
    });
    if (!items.length) throw 0;
    items.forEach(function (a) { track.appendChild(a); });
    items.forEach(function (a) { var c = a.cloneNode(true); c.setAttribute('aria-hidden', 'true'); c.tabIndex = -1; track.appendChild(c); });
    track.style.setProperty('--dur', Math.max(60, items.length * 7) + 's');
    wire.classList.add('show');
  }).catch(function () { wire.hidden = true; });
  }
  if (!('IntersectionObserver' in window)) return load();
  var started = false;
  new IntersectionObserver(function (es) {
    var near = es[0].isIntersecting;
    if (near && !started) { started = true; load(); }
    track.style.animationPlayState = near ? '' : 'paused';   /* '' lets the hover pause in the CSS still work */
  }, { rootMargin: '600px 0px' }).observe(wire);
})();
