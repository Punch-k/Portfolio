/* Header Resources menu (desktop) and the phone-menu Resources row: open/close on click, tap and keyboard.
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
