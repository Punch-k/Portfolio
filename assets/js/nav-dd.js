/* Header Resources menu (desktop) and the phone-menu Resources row: open/close on click, tap and keyboard.
   Phone menu panel: dimmed page behind it, closes on a tap outside or Escape.
   The desktop menu also opens on hover (CSS). Loaded on every page with the site header. */
(function () {
  document.querySelectorAll('.nav-dd').forEach(function (dd) {
    var btn = dd.querySelector('.nav-dd-btn');
    if (!btn) return;
    function set(open) { dd.classList.toggle('open', open); btn.setAttribute('aria-expanded', open ? 'true' : 'false'); }
    btn.addEventListener('click', function (e) { e.stopPropagation(); set(!dd.classList.contains('open')); });
    dd.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') set(false); });
    dd.addEventListener('keydown', function (e) { if (e.key === 'Escape' && dd.classList.contains('open')) { set(false); btn.focus(); } });
    dd.addEventListener('focusout', function (e) { if (!dd.contains(e.relatedTarget)) set(false); });
    document.addEventListener('click', function (e) { if (!dd.contains(e.target)) set(false); });
  });
  document.querySelectorAll('.mob-dd').forEach(function (b) {
    var list = document.getElementById(b.getAttribute('aria-controls'));
    if (!list) return;
    b.addEventListener('click', function () {
      var open = b.getAttribute('aria-expanded') !== 'true';
      b.setAttribute('aria-expanded', open ? 'true' : 'false');
      list.hidden = !open;
    });
  });
})();
/* Phone menu panel. Each page keeps its own open/close code on #nav-toggle; this only adds the dimmed layer behind the panel
   (a tap on it, or Escape, closes the menu through that same button), places the panel just under the header and keeps the button's label right. */
(function () {
  var toggle = document.getElementById('nav-toggle'), menu = document.getElementById('mobile-menu'), nav = document.getElementById('mainnav');
  if (!toggle || !menu) return;
  var scrim = document.createElement('div');
  scrim.className = 'mm-scrim'; scrim.setAttribute('aria-hidden', 'true');
  menu.parentNode.appendChild(scrim);   /* after the menu, so the CSS can show it with #mobile-menu.open ~ .mm-scrim */
  function isOpen() { return menu.classList.contains('open'); }
  function place() {
    if (!nav) return;
    menu.style.setProperty('--mm-top', Math.round(nav.getBoundingClientRect().bottom) + 'px');
    menu.style.setProperty('--mm-x', getComputedStyle(nav).paddingRight);
  }
  function sync() { var open = isOpen(); toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu'); if (open) place(); }
  new MutationObserver(sync).observe(menu, { attributes: true, attributeFilter: ['class'] });
  sync();
  scrim.addEventListener('click', function () { if (isOpen()) toggle.click(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && isOpen()) { toggle.click(); toggle.focus(); } });
  window.addEventListener('resize', function () { if (isOpen()) place(); }, { passive: true });
})();
