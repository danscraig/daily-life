/* When the data changes outside this page (another app's frame, or the cloud sync), the page reads it again and redraws where it is: no reload, no jump.
   dlLive({ keys: [localStorage keys], read: fn(keys), draw: fn(), busy: fn() -> true while something is open or being written }) */
(function () {
  window.dlLive = function (o) {
    var t = 0;
    function typing() { var a = document.activeElement; return !!a && (a.isContentEditable || a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && !/^(checkbox|radio|button|range|submit|file|color)$/.test(a.type))); }
    function draw() {
      clearTimeout(t); if ((document.hasFocus() && typing()) || (o.busy && o.busy())) { t = setTimeout(draw, 700); return; }   // drawn as soon as she is done
      var y = window.scrollY; o.draw(); if (window.scrollY !== y) window.scrollTo(0, y);
    }
    function got(ks) { ks = ks.filter(function (k) { return o.keys.indexOf(k) !== -1; }); if (ks.length) { o.read(ks); draw(); } }
    window.addEventListener('storage', function (e) { if (e.key && e.newValue !== e.oldValue) got([e.key]); });
    window.addEventListener('daily-data', function (e) { got(e.detail || []); });   // from sync.js in this same page
  };
})();
