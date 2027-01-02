/* If everything fits on the screen, the page does not scroll (nor bounce on the iPhone). Scrolling comes back when there is more to see. */
(function () {
  var root = document.scrollingElement || document.documentElement, q = 0;
  function typing() { if (!matchMedia('(pointer: coarse)').matches) return false; var a = document.activeElement;   // only a touch screen has a keyboard that covers the page
     return !!a && (a.isContentEditable || /^(TEXTAREA|SELECT)$/.test(a.tagName) || (a.tagName === 'INPUT' && !/^(checkbox|radio|button|range|submit|file|color)$/.test(a.type))); }
  function painted(s) { return s.boxShadow !== 'none' || parseFloat(s.borderBottomWidth) > 0 || !/rgba\(0, 0, 0, 0\)|transparent/.test(s.backgroundColor); }
  /* lowest point of what is really drawn inside el (padding and empty wrappers do not count) */
  function walk(el, out) {
    for (var i = 0; i < el.children.length; i++) {
      var c = el.children[i], s = getComputedStyle(c);
      if (s.display === 'none' || s.position === 'fixed' || s.opacity === '0') continue;
      var r = c.getBoundingClientRect(), clip = s.overflowY !== 'visible', leaf = !c.children.length || clip || c.tagName === 'svg';
      var text = [].some.call(c.childNodes, function (n) { return n.nodeType === 3 && n.textContent.trim(); });
      if (s.visibility !== 'hidden' && r.width > 1 && r.height > 1 && (leaf || text || (painted(s) && r.height < innerHeight * .9))) out.push(r);
      if (!leaf) walk(c, out);
    }
    return out;
  }
  function floating() {   // bars and buttons fixed over the lower half of the screen
    return [].filter.call(document.body.querySelectorAll('*'), function (e) {
      if (e.classList.contains('nmenu') || e.classList.contains('undo') || e.classList.contains('dlundo')) return false;   // a menu or an "Undo" that shows for a moment must not bring scrolling back
      var s = getComputedStyle(e); if (s.position !== 'fixed' || s.display === 'none' || s.visibility === 'hidden' || s.opacity === '0' || s.pointerEvents === 'none') return false;
      var r = e.getBoundingClientRect(); return r.height > 1 && r.height < innerHeight * .5 && r.top > innerHeight / 2 && r.top < innerHeight;
    }).map(function (e) { return e.getBoundingClientRect(); });
  }
  function fits(el) {
    var page = el === root, box = page ? { top: 0, height: root.clientHeight } : el.getBoundingClientRect();
    if (!box.height) return false;
    var bars = floating().filter(function (b) { return page || !el.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)); });
    var top = box.top - el.scrollTop * (page ? 0 : 1), off = page ? el.scrollTop : 0;
    return walk(page ? document.body : el, []).every(function (r) {
      var bottom = r.bottom + off - (page ? 0 : top);
      if (bottom > el.clientHeight + 1) return false;
      return !bars.some(function (b) { return r.bottom + off > b.top + 2 && r.top + off < b.bottom && r.right > b.left && r.left < b.right; });
    });
  }
  function check() {
    q = 0; run(); mo.takeRecords();   // our own changes must not start another check
  }
  function run() {
    [].forEach.call(document.querySelectorAll('[data-noscroll]'), function (e) { e.style.removeProperty('overflow-y'); e.removeAttribute('data-noscroll'); });
    if (typing()) return;   // with the keyboard open the page must be able to move
    var list = [root];
    [].forEach.call(document.body.querySelectorAll('*'), function (e) { if (e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY)) list.push(e); });
    list.forEach(function (el) {
      if (el.scrollHeight <= el.clientHeight + 1 || !fits(el)) return;
      el.scrollTop = 0; el.style.setProperty('overflow-y', 'hidden', 'important'); el.setAttribute('data-noscroll', '');
    });
  }
  function later() { clearTimeout(q); q = setTimeout(check, 120); }
  /* iPhone: a vertical drag with nothing to scroll would still move the page */
  var x0 = 0, y0 = 0;
  document.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  document.addEventListener('touchmove', function (e) {
    if (!e.cancelable || e.touches.length > 1 || typing() || (e.target.closest && e.target.closest('input[type=range]'))) return;
    var t = e.touches[0]; if (Math.abs(t.clientX - x0) >= Math.abs(t.clientY - y0)) return;
    for (var el = e.target; el && el !== document.body && el !== document.documentElement; el = el.parentElement)
      if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)) return;
    if (root.scrollHeight > root.clientHeight + 1 && !root.hasAttribute('data-noscroll') && getComputedStyle(document.body).overflowY !== 'hidden') return;
    e.preventDefault();
  }, { passive: false });
  var mo = new MutationObserver(later);
  mo.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class', 'style', 'hidden', 'open'] });
  ['resize', 'load', 'focusin', 'focusout', 'transitionend'].forEach(function (n) { window.addEventListener(n, later); });
  later();
})();
