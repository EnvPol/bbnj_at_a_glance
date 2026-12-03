// ---- Language menu -------------------------------------------------------------
// The globe button opens the list of languages; a click elsewhere or Escape closes it.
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
