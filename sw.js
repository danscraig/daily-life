/* Keeps a copy of the app on the device, so it opens with a weak connection or none.
   Pages: always asked from the internet first; the copy is used only when there is no answer within 3 seconds.
   Everything else (files named with ?v=): the copy is shown at once and refreshed behind, so a bad copy never stays. */
var CACHE = 'daily-v1', WAIT = 3000;
var PAGES = ['index.html', 'calendar.html', 'movies.html', 'skincare.html', 'meals.html', 'todo.html', 'outfits.html', 'resolutions.html'];
var FONTS = ['outfit.woff2', 'playfair.woff2', 'pinyon.woff2'];
var BASE = new URL('./', self.location.href).href;
function key(u) { var x = new URL(u); x.hash = ''; if (x.href.split('?')[0] === BASE) return BASE + 'index.html'; if (/\.html$/.test(x.pathname)) x.search = ''; return x.href; }
function keep(k, r) { if (!r || !r.ok || r.type === 'opaque') return Promise.resolve(); var c = r.clone(); return caches.open(CACHE).then(function (s) { return s.put(k, c); }).catch(function () {}); }
self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(Promise.all(PAGES.map(function (p) {
    return fetch(BASE + p, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) return;
      return Promise.all([keep(BASE + p, r), r.text().then(function (t) {   // and the files that page asks for
        var m, re = /(?:src|href)="([\w.-]+\.(?:js|css)\?v=\d+)"/g, l = []; while ((m = re.exec(t))) l.push(m[1]);
        return Promise.all(l.map(function (f) { return caches.match(BASE + f).then(function (h) { return h || fetch(BASE + f).then(function (q) { return keep(BASE + f, q); }); }); }));
      })]);
    }).catch(function () {});
  }).concat(FONTS.map(function (f) { return fetch(BASE + f).then(function (r) { return keep(BASE + f, r); }).catch(function () {}); }))));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (n) { return Promise.all(n.filter(function (x) { return /^daily-v/.test(x) && x !== CACHE; }).map(function (x) { return caches.delete(x); })); }).then(function () { return self.clients.claim(); }));   // only this app's own copies
});
self.addEventListener('fetch', function (e) {
  var q = e.request, u = q.url; if (q.method !== 'GET') return;
  var mine = u.indexOf(BASE) === 0, lib = u.indexOf('https://www.gstatic.com/firebasejs/') === 0;
  if (!mine && !lib) return;   // data, photos, posters and the Expense Tracker are never touched
  var k = key(u);
  if (/\.html$/.test(k)) {
    var net = fetch(u, { cache: 'no-cache' }).then(function (r) { e.waitUntil(keep(k, r)); return r; });
    e.waitUntil(net.catch(function () {}));
    e.respondWith(new Promise(function (ok, no) {
      var t = setTimeout(function () { caches.match(k).then(function (h) { if (h) ok(h); }); }, WAIT);
      net.then(function (r) { clearTimeout(t); if (r.status < 500) ok(r); else caches.match(k).then(function (h) { ok(h || r); }); }, function (x) { clearTimeout(t); caches.match(k).then(function (h) { if (h) ok(h); else no(x); }); });
    }));
    return;
  }
  e.respondWith(caches.match(k).then(function (h) {
    if (h && lib) return h;   // a fixed version: it never changes
    var net = fetch(q).then(function (r) { e.waitUntil(keep(k, r)); return r; });
    if (!h) return net;
    e.waitUntil(net.catch(function () {})); return h;
  }));
});
