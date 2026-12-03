// ---- Language menu ---------------------------------------------------------------
// The globe button beside the page menu (and top right on the literature page) opens
// the list of language versions. A click anywhere else or Escape closes it. The click
// listener runs in the capture phase, so opening the page menu (which stops its own
// clicks from bubbling) also closes this one. Plain ES5, no dependencies.
(function () {
  'use strict';
  function init() {
    var box = document.querySelector('.gl-langmenu');
    if (!box) return;
    var btn = box.querySelector('.gl-langmenu-btn'), panel = box.querySelector('.gl-langmenu-panel');
    if (!btn || !panel) return;
    function set(open) {
      box.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      panel.hidden = !open;
    }
    btn.addEventListener('click', function () { set(panel.hidden); });
    document.addEventListener('click', function (e) {
      if (!panel.hidden && !box.contains(e.target)) set(false);
    }, true);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !panel.hidden) { set(false); btn.focus(); }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
