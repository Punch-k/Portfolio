/* Supply Trends footer marquee for the case pages: fills #pulse-track from data/pulse.json (refreshed every 6h
   by the GitHub Action) and lines the footer text up with the Let's Connect block above it. Hides itself if the data fails. */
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
  fetch(me ? new URL('../../data/pulse.json', me).href : 'data/pulse.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) {
    var items = (d.news || []).map(function (n) {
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
})();
