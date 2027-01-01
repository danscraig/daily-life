/* Long names wrap onto the next line while being typed, instead of scrolling sideways.
   The fields listed in data-fields are swapped for a one-row box that grows. Enter still does what it did in a normal field. */
(function () {
  var sel = document.currentScript.dataset.fields;
  var PROPS = ['padding-top', 'padding-right', 'padding-bottom', 'padding-left', 'border-top', 'border-right', 'border-bottom', 'border-left', 'border-radius', 'background-color', 'box-shadow', 'color', 'font-family', 'font-size', 'font-weight', 'line-height', 'letter-spacing', 'margin-top', 'margin-bottom', 'flex-grow', 'flex-basis'];
  function grow(t) {
    t.style.height = 'auto';
    if (t.scrollHeight) t.style.height = (t.scrollHeight + t.offsetHeight - t.clientHeight) + 'px';
  }
  function swap(i) {
    var cs = getComputedStyle(i), t = document.createElement('textarea'), h = i.offsetHeight, had = document.activeElement === i;
    var look = PROPS.map(function (p) { return p + ':' + cs.getPropertyValue(p); }).join(';');
    [].forEach.call(i.attributes, function (a) { if (a.name !== 'type' && a.name !== 'value') t.setAttribute(a.name, a.value); });
    t.rows = 1; t.value = i.value; t.dataset.wrapped = '1';
    t.style.cssText = look + ';box-sizing:border-box;width:100%;min-width:0;resize:none;overflow:hidden;overflow-wrap:anywhere' + (h ? ';min-height:' + h + 'px' : '');
    if (h && t) [].forEach.call(i.parentNode.querySelectorAll(':scope > button'), function (b) { b.style.alignSelf = 'flex-end'; b.style.height = h + 'px'; });   // the button beside it keeps its size
    i.replaceWith(t);
    grow(t);
    if (had) { t.focus(); t.setSelectionRange(t.value.length, t.value.length); }
  }
  function scan() { [].forEach.call(document.querySelectorAll(sel), function (e) { if (e.tagName === 'INPUT') swap(e); }); }
  document.addEventListener('input', function (e) {
    var t = e.target; if (!t.dataset || !t.dataset.wrapped) return;
    if (/[\r\n]/.test(t.value)) t.value = t.value.replace(/[\r\n]+/g, ' ');
    grow(t);
  }, true);
  document.addEventListener('focusin', function (e) { if (e.target.dataset && e.target.dataset.wrapped) grow(e.target); });
  document.addEventListener('keydown', function (e) {
    var t = e.target; if (e.key !== 'Enter' || e.isComposing || !t.dataset || !t.dataset.wrapped) return;
    e.preventDefault();
    if (t.form && t.form.requestSubmit) t.form.requestSubmit(); else t.dispatchEvent(new Event('change', { bubbles: true }));
  });
  new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
  scan();
})();
