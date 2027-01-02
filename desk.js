/* Computer layout of the home page: side menu and extra panels. It only reads the data; the apps themselves do the writing. */
(function () {
  var api = window.__desk; if (!api || window.parent !== window || /[?&]embed=1/.test(location.search)) return;
  var root = document.documentElement, mq = window.matchMedia('(min-width: 1000px) and (hover: hover) and (pointer: fine)');
  var home = document.getElementById('home'), jr = document.getElementById('app-journal'), nt = document.getElementById('app-notes'), iwin = document.getElementById('iwin');
  var VIVID = { '#8f7376': '#93425A', '#bc6f63': '#C4808A', '#5f7e7c': '#A8322D', '#a9703f': '#34302E', '#7f8060': '#849A5C', '#7a7352': '#2F5446', '#c79b6d': '#33466E', '#5b5049': '#857A6E', '#a064b0': '#93425A', '#e0568a': '#C4808A', '#f0883e': '#A8322D', '#e5b422': '#34302E', '#4fae6a': '#849A5C', '#2fa3a8': '#2F5446', '#4f7fe0': '#33466E', '#6b6488': '#857A6E' , '#86688f': '#93425A', '#b5697f': '#C4808A', '#be8458': '#A8322D', '#b79b52': '#34302E', '#6c9378': '#849A5C', '#5f8d8f': '#2F5446', '#6a82ae': '#33466E', '#6f6b7c': '#857A6E', '#6e3a6b': '#93425A', '#ba8a3e': '#34302E'};   // same colour set as calendar.html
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
  /* account and settings, at the bottom of the bar: they press the phone's own buttons on the home page */
  var foot = document.createElement('div'); foot.className = 'foot';
  var real = { acct: document.getElementById('acct'), setb: document.getElementById('setb') };
  foot.innerHTML = [['acct', 'Conta'], ['setb', 'Definições']].map(function (x) { var s = real[x[0]].querySelector('svg'); return '<button data-press="' + x[0] + '">' + s.outerHTML + '<span>' + x[1] + '</span></button>'; }).join('');
  side.appendChild(foot);
  foot.addEventListener('click', function (e) {
    var b = e.target.closest('[data-press]'); if (!b) return;
    e.stopPropagation();   // otherwise this same click would close the card it opens
    if (api.current() !== 'home') { api.go('home'); mark(); }
    real[b.dataset.press].click();
  });
  document.body.appendChild(side);
  side.addEventListener('click', function (e) { var b = e.target.closest('[data-go]'); if (b) { api.go(b.dataset.go); mark(); } });

  var dk = document.createElement('section'); dk.id = 'dk'; home.appendChild(dk);
  function saveTd(td) {
    try { localStorage.setItem('todo-v1', JSON.stringify(td)); } catch (err) { return false; }   // sync.js watches this and sends it to the cloud
    try { var mt = ls('daily-life-sync-meta'); mt.dirty = true; localStorage.setItem('daily-life-sync-meta', JSON.stringify(mt)); } catch (err) {}
    return true;
  }
  function setDone(id, s, o) {   // same fields as ticking inside To do; gives back what was there before
    var td = ls('todo-v1'), t = arr(td.tasks).filter(function (x) { return x && x.id === id && !x.del; })[0]; if (!t) return null;
    var was = { s: t.s, o: t.o }, now = Date.now(); t.s = s; t.u = now; if (o == null) delete t.o; else t.o = o;
    arr(td.lists).forEach(function (l) { if (l && l.id === t.l) l.u = now; });
    if (!saveTd(td)) return null; paint(); return was;
  }
  dk.addEventListener('click', function (e) {
    var tk = e.target.closest('.tk');
    if (tk) { var id = tk.dataset.id, was = setDone(id, 2); if (was && window.dlUndo) window.dlUndo('Feita', function () { setDone(id, was.s, was.o); }, 'Anular'); return; }
  });
  dk.addEventListener('click', function (e) { if (e.target.closest('.qa') || e.target.closest('.tk')) return; var b = e.target.closest('[data-go]'); if (b) { api.go(b.dataset.go); mark(); } });
  dk.addEventListener('submit', function (e) {   // a task typed straight into the To do panel
    e.preventDefault();
    var f = e.target.closest('.qa'); if (!f) return;
    var input = f.querySelector('input'), text = input.value.trim(); if (!text) return;
    var td = ls('todo-v1'), l = arr(td.lists).filter(function (x) { return x && x.id === f.dataset.l && !x.del; })[0]; if (!l) return;
    var now = Date.now(); td.tasks = arr(td.tasks); td.tasks.push({ id: 't' + now.toString(36) + Math.random().toString(36).slice(2, 6), l: l.id, t: text, s: 0, c: now, u: now }); l.u = now;
    if (!saveTd(td)) return;
    input.value = ''; paint(); var n = dk.querySelector('.qa input'); if (n) n.focus();
  });
  /* computer only (CSS hides it on the phone): today's events sit in the same card as Check-in and Journal, and the meals go to the bottom row.
     Both copy what the phone's own widgets already show. */
  var ihEv = document.getElementById('ih_ev'), ihL = document.getElementById('ih_l'), ihS = document.getElementById('ih_s');
  var today = document.createElement('button'); today.type = 'button'; today.className = 'dkev';
  var hb = home.querySelector('.ihw .hb'); hb.parentNode.insertBefore(today, hb);
  today.addEventListener('click', function (e) { e.stopPropagation(); api.go('calendar'); mark(); });
  function copyToday() { today.innerHTML = ihEv.innerHTML; }
  var wmo = new MutationObserver(function () { copyToday(); paint(); });
  [ihEv, ihL, ihS].forEach(function (el) { wmo.observe(el, { childList: true, subtree: true, characterData: true }); });
  copyToday();
  function ymd(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function paint() {
    if (!root.classList.contains('desk') || home.hidden) return;
    var now = new Date(), tds = ymd(now), ev = arr(ls('daily-life-events-v1').items).filter(function (e) { return e && !e.del && e.d; });
    var WD = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'], week = '', days = [];
    for (var i = 0; i < 7; i++) {   // today and the next six days
      var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i), ds = ymd(d);
      var list = ev.filter(function (e) { return api.occurs(e, ds); }).sort(function (a, b) { return String(a.st || '').localeCompare(String(b.st || '')); });
      days.push({ d: d, ds: ds, ad: list.filter(function (e) { return e.ad || !e.st; }), tm: list.filter(function (e) { return !e.ad && e.st; }) });
    }
    var rows = Math.max.apply(null, days.map(function (x) { return x.ad.length; }));   // same all-day space in every column, so the line sits level
    var col = function (e) { return esc(e.c ? (VIVID[String(e.c).toLowerCase()] || e.c) : '#93425A'); };
    days.forEach(function (x) {
      var ad = x.ad.map(function (e) { return '<span class="ev1" style="background:' + col(e) + '">' + esc(e.t || '(sem título)') + '</span>'; }).join('');
      var tm = x.tm.map(function (e) { return '<span class="evt" style="border-left-color:' + col(e) + '"><small>' + esc(e.st) + '</small>' + esc(e.t || '(sem título)') + '</span>'; }).join('');
      week += '<span class="dy' + (x.ds === tds ? ' today' : '') + '"><b>' + WD[x.d.getDay()] + ' ' + x.d.getDate() + '</b>' +
        (rows ? '<span class="adz" style="min-height:' + (rows * 15 - 2) + 'px">' + ad + '</span>' : '') + tm + '</span>';
    });
    var td = ls('todo-v1'), lists = {}; arr(td.lists).forEach(function (l) { if (l && !l.del) lists[l.id] = l.n; });
    var pick = arr(td.lists).filter(function (l) { return l && !l.del && l.home; }).sort(function (a, b) { return b.home - a.home; })[0];   // the list chosen in To do; none chosen = all lists
    var ord = function (t) { return t.o != null ? t.o : (t.c || t.u || 0); };   // same order as inside the list
    var open = arr(td.tasks).filter(function (t) { return t && !t.del && t.s !== 2 && lists[t.l] != null && (!pick || t.l === pick.id); }).sort(function (a, b) { return !!(b.d && b.d <= tds) - !!(a.d && a.d <= tds) || (b.s === 1) - (a.s === 1) || (pick ? ord(a) - ord(b) : (b.u || 0) - (a.u || 0)); });
    /* the list a task typed here goes to: the one shown on the home page; if none was chosen, the one changed last */
    var into = pick || arr(td.lists).filter(function (l) { return l && !l.del; }).sort(function (a, b) { return (b.u || 0) - (a.u || 0); })[0];
    var old = dk.querySelector('.qa input'), typed = old ? old.value : '', had = old && document.activeElement === old;
    var qa = into ? '<form class="qa" data-l="' + esc(into.id) + '"><input type="text" maxlength="200" autocomplete="off" enterkeyhint="done" aria-label="Nova tarefa em ' + esc(into.n) + '" placeholder="' + (pick ? 'Nova tarefa' : 'Nova tarefa em ' + esc(into.n)) + '"><button aria-label="Adicionar tarefa">+</button></form>' : '';
    var todo = open.map(function (t) { return '<span class="row1"><button type="button" class="tk" data-id="' + esc(t.id) + '" aria-label="Marcar como feita: ' + esc(t.t) + '"></button><span class="tx">' + esc(t.t) + '</span>' + (t.d && t.d <= tds ? '<small style="color:#761F28">' + (t.d < tds ? 'atrasada' : 'hoje') + '</small>' : pick ? '' : '<small>' + esc(lists[t.l]) + '</small>') + '</span>'; }).join('') || '<span class="none">Nada por fazer</span>';
    var res = arr(ls('resolutions-v1').items).filter(function (r) { return r && !r.del && r.y === now.getFullYear(); }).sort(function (a, b) {   // same order as inside Resoluções
      return ((a.v || 0) >= (a.g || 1)) - ((b.v || 0) >= (b.g || 1)) || (a.o != null ? a.o : (a.c || a.u || 0)) - (b.o != null ? b.o : (b.c || b.u || 0));
    }).slice(0, 6).map(function (r) {
      return '<span class="row1"><span>' + esc(r.t) + '</span><small>' + (r.g ? (r.v || 0) + ' de ' + r.g + (r.un ? ' ' + esc(r.un) : '') : (r.v ? 'cumprida' : 'por cumprir')) + '</small></span>';
    }).join('') || '<span class="none">Sem resoluções</span>';
    dk.innerHTML = '<button class="pn wide" data-go="calendar"><h3>Próximos 7 dias</h3><span class="wk">' + week + '</span></button>' +
      '<button class="pn" data-go="meals"><h3>Refeições</h3><span class="ml"><small>Almoço</small><span>' + ihL.innerHTML + '</span></span><span class="ml"><small>Lanche</small><span>' + ihS.innerHTML + '</span></span></button>' +
      '<div class="pn" data-go="todo"><button type="button" class="pt"><h3>' + (pick ? esc(pick.n) : 'To do') + '</h3></button><span class="tl">' + todo + '</span>' + qa + '</div><button class="pn" data-go="resolutions"><h3>Resoluções ' + now.getFullYear() + '</h3>' + res + '</button>';
  }
  function mark() {
    var cur = api.current();
    [].forEach.call(side.querySelectorAll('[data-go]'), function (b) { if (b.dataset.go === cur) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    paint();
  }
  function apply() { root.classList.toggle('desk', mq.matches); window.dispatchEvent(new Event('resize')); mark(); }
  var mo = new MutationObserver(mark);
  [home, jr, nt].forEach(function (el) { mo.observe(el, { attributes: true, attributeFilter: ['hidden'] }); });
  mo.observe(iwin, { attributes: true, attributeFilter: ['class'] });
  window.addEventListener('storage', paint); window.addEventListener('daily-home', paint);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) paint(); });
  if (mq.addEventListener) mq.addEventListener('change', apply);
  apply();
  root.classList.remove('predesk');
})();
