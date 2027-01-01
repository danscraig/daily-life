/* Computer layout of the home page: side menu and extra panels. It only reads the data; the apps themselves do the writing. */
(function () {
  var api = window.__desk; if (!api || window.parent !== window || /[?&]embed=1/.test(location.search)) return;
  var root = document.documentElement, mq = window.matchMedia('(min-width: 1000px) and (hover: hover) and (pointer: fine)');
  var home = document.getElementById('home'), jr = document.getElementById('app-journal'), nt = document.getElementById('app-notes'), iwin = document.getElementById('iwin');
  var VIVID = { '#8f7376': '#86688F', '#bc6f63': '#B5697F', '#5f7e7c': '#BE8458', '#a9703f': '#B79B52', '#7f8060': '#6C9378', '#7a7352': '#5F8D8F', '#c79b6d': '#6A82AE', '#5b5049': '#6F6B7C', '#a064b0': '#86688F', '#e0568a': '#B5697F', '#f0883e': '#BE8458', '#e5b422': '#B79B52', '#4fae6a': '#6C9378', '#2fa3a8': '#5F8D8F', '#4f7fe0': '#6A82AE', '#6b6488': '#6F6B7C' };   // same colour set as calendar.html
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ls(k) { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } }
  function arr(a) { return Array.isArray(a) ? a : []; }

  /* side menu: the same icons and names as the phone's home screen */
  var side = document.createElement('nav'); side.id = 'side'; side.setAttribute('aria-label', 'Apps');
  var items = [{ id: 'home', n: 'Início', i: '<svg viewBox="0 0 24 24"><path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/></svg>' }];
  [].forEach.call(document.querySelectorAll('.igrid .ic'), function (b) {
    var svg = b.querySelector('svg');
    items.push({ id: b.dataset.open || b.dataset.app, n: b.querySelector('.lb').textContent, i: svg ? svg.outerHTML : '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>' });
  });
  side.innerHTML = items.map(function (x) { return '<button data-go="' + x.id + '">' + x.i + '<span>' + esc(x.n) + '</span></button>'; }).join('');
  document.body.appendChild(side);
  side.addEventListener('click', function (e) { var b = e.target.closest('[data-go]'); if (b) { api.go(b.dataset.go); mark(); } });

  var dk = document.createElement('section'); dk.id = 'dk'; home.appendChild(dk);
  dk.addEventListener('click', function (e) { var b = e.target.closest('[data-go]'); if (b) { api.go(b.dataset.go); mark(); } });
  function ymd(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function paint() {
    if (!root.classList.contains('desk') || home.hidden) return;
    var now = new Date(), tds = ymd(now), ev = arr(ls('daily-life-events-v1').items).filter(function (e) { return e && !e.del && e.d; });
    var WD = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'], week = '';
    for (var i = 0; i < 7; i++) {   // today and the next six days
      var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i), ds = ymd(d);
      var list = ev.filter(function (e) { return api.occurs(e, ds); }).sort(function (a, b) { return (a.ad ? 0 : 1) - (b.ad ? 0 : 1) || String(a.st || '').localeCompare(String(b.st || '')); });
      week += '<span class="dy' + (ds === tds ? ' today' : '') + '"><b>' + WD[d.getDay()] + ' ' + d.getDate() + '</b>' + list.map(function (e) {
        var c = e.c ? (VIVID[String(e.c).toLowerCase()] || e.c) : '#86688F';
        return '<span class="ev1" style="background:' + esc(c) + '">' + (e.ad || !e.st ? '' : esc(e.st) + ' ') + esc(e.t || '(sem título)') + '</span>';
      }).join('') + '</span>';
    }
    var td = ls('todo-v1'), lists = {}; arr(td.lists).forEach(function (l) { if (l && !l.del) lists[l.id] = l.n; });
    var open = arr(td.tasks).filter(function (t) { return t && !t.del && t.s !== 2 && lists[t.l] != null; }).sort(function (a, b) { return (b.s === 1) - (a.s === 1) || (b.u || 0) - (a.u || 0); });
    var todo = open.slice(0, 6).map(function (t) { return '<span class="row1"><span>' + esc(t.t) + '</span><small>' + esc(lists[t.l]) + '</small></span>'; }).join('') || '<span class="none">Nada por fazer</span>';
    var res = arr(ls('resolutions-v1').items).filter(function (r) { return r && !r.del && r.y === now.getFullYear(); }).slice(0, 6).map(function (r) {
      return '<span class="row1"><span>' + esc(r.t) + '</span><small>' + (r.g ? (r.v || 0) + ' de ' + r.g + (r.un ? ' ' + esc(r.un) : '') : (r.v ? 'cumprida' : 'por cumprir')) + '</small></span>';
    }).join('') || '<span class="none">Sem resoluções</span>';
    dk.innerHTML = '<button class="pn wide" data-go="calendar"><h3>Próximos 7 dias</h3><span class="wk">' + week + '</span></button>' +
      '<button class="pn" data-go="todo"><h3>To do</h3>' + todo + '</button><button class="pn" data-go="resolutions"><h3>Resoluções ' + now.getFullYear() + '</h3>' + res + '</button>';
  }
  function mark() {
    var cur = api.current();
    [].forEach.call(side.children, function (b) { if (b.dataset.go === cur) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    paint();
  }
  function apply() { root.classList.toggle('desk', mq.matches); window.dispatchEvent(new Event('resize')); mark(); }
  var mo = new MutationObserver(mark);
  [home, jr, nt].forEach(function (el) { mo.observe(el, { attributes: true, attributeFilter: ['hidden'] }); });
  mo.observe(iwin, { attributes: true, attributeFilter: ['class'] });
  window.addEventListener('storage', paint);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) paint(); });
  if (mq.addEventListener) mq.addEventListener('change', apply);
  apply();
})();
