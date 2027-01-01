/* Outfits across devices: how two copies of the data are joined, and how the photos travel.
   Used by outfits.html (classic script) and by sync.js (import). Everything hangs off DLOutfits.
   Data: { trips, pieces, days, pk, cx, r: {'trip|date': time of the realistic picture},
           del: {id: time a trip or piece was deleted}, m: {'d|key' 'p|trip' 'c|key' 'r|key': time of the last change} } */
(function (g) {
  'use strict';
  var MAPS = [['days', 'd|'], ['pk', 'p|'], ['cx', 'c|'], ['r', 'r|']];
  function obj(o) { return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; }
  function norm(d) {
    d = obj(d);
    return { trips: Array.isArray(d.trips) ? d.trips : [], pieces: Array.isArray(d.pieces) ? d.pieces : [], days: obj(d.days), pk: obj(d.pk), cx: obj(d.cx), r: obj(d.r), del: obj(d.del), m: obj(d.m) };
  }
  function keys(a, b) { var o = {}; Object.keys(a).concat(Object.keys(b)).forEach(function (k) { o[k] = 1; }); return Object.keys(o).sort(); }
  /* join two copies: the newer edit of each trip, piece and day wins, deleted things stay deleted. Same order every time, so two copies can be compared as text. */
  function union(a, b) {
    a = norm(a); b = norm(b);
    var out = { trips: [], pieces: [], days: {}, pk: {}, cx: {}, r: {}, del: {}, m: {} };
    keys(a.del, b.del).forEach(function (k) { out.del[k] = Math.max(a.del[k] || 0, b.del[k] || 0); });
    ['trips', 'pieces'].forEach(function (f) {
      var by = {};
      a[f].concat(b[f]).forEach(function (x) { if (x && x.id && !out.del[x.id] && (!by[x.id] || (x.u || 0) > (by[x.id].u || 0))) by[x.id] = x; });
      out[f] = Object.keys(by).sort().map(function (k) { return by[k]; });
    });
    MAPS.forEach(function (mp) {
      var f = mp[0], pre = mp[1], all = {};
      keys(a[f], b[f]).forEach(function (k) { all[k] = 1; });
      keys(a.m, b.m).forEach(function (k) { if (k.indexOf(pre) === 0) all[k.slice(2)] = 1; });
      Object.keys(all).sort().forEach(function (k) {
        var ta = a.m[pre + k] || 0, tb = b.m[pre + k] || 0, v = ta > tb ? a[f][k] : tb > ta ? b[f][k] : (k in a[f] ? a[f][k] : b[f][k]);
        if (Math.max(ta, tb)) out.m[pre + k] = Math.max(ta, tb);
        if (v !== undefined) out[f][k] = v;
      });
    });
    return out;
  }
  /* note what this device changed since `before`, so the other device can tell a removal from something it has not received yet */
  function stamp(now, before) {
    var t = Date.now(); now = norm(now); before = norm(before);
    ['trips', 'pieces'].forEach(function (f) {
      var have = {}; now[f].forEach(function (x) { have[x.id] = 1; });
      before[f].forEach(function (x) { if (!have[x.id]) now.del[x.id] = t; });
    });
    MAPS.forEach(function (mp) {
      keys(now[mp[0]], before[mp[0]]).forEach(function (k) { if (JSON.stringify(now[mp[0]][k]) !== JSON.stringify(before[mp[0]][k])) now.m[mp[1] + k] = t; });
    });
    return now;
  }

  /* ---------- photos ---------- */
  var LS = 'outfits-v1', PH = 'outfits-ph-v1';   // PH: which version of each photo this device holds, and whether the cloud has it: {name: {v, up}}
  var MAX = 1000000;   // one cloud document holds about 1 MB
  function get(k) { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } }
  function set(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
  var dbp = null;
  function db() {
    if (!dbp) dbp = new Promise(function (res, rej) {
      var q = indexedDB.open('daily-outfits', 2);
      q.onupgradeneeded = function () { ['p', 'o', 'r'].forEach(function (n) { if (!q.result.objectStoreNames.contains(n)) q.result.createObjectStore(n); }); };
      q.onsuccess = function () { res(q.result); };
      q.onerror = function () { dbp = null; rej(q.error); };
    });
    return dbp;
  }
  function idb(store, mode, fn) {
    return db().then(function (d) {
      return new Promise(function (res, rej) {
        var tx = d.transaction(store, mode), q = fn(tx.objectStore(store));
        tx.oncomplete = function () { res(q && q.result); };
        tx.onerror = tx.onabort = function () { rej(tx.error); };
      });
    });
  }
  function blobGet(s, k) { return idb(s, 'readonly', function (o) { return o.get(k); }); }
  function blobPut(s, k, b) { return idb(s, 'readwrite', function (o) { return o.put(b, k); }); }
  function blobDel(s, k) { return idb(s, 'readwrite', function (o) { return o.delete(k); }); }
  function toText(b) { return new Promise(function (res, rej) { var f = new FileReader(); f.onload = function () { res(f.result); }; f.onerror = function () { rej(f.error); }; f.readAsDataURL(b); }); }
  function toBlob(s) {
    var i = s.indexOf(','), bin = atob(s.slice(i + 1)), a = new Uint8Array(bin.length);
    for (var j = 0; j < bin.length; j++) a[j] = bin.charCodeAt(j);
    return new Blob([a], { type: s.slice(5, s.indexOf(';')) });
  }
  function smaller(b, max) {   // a copy that fits in one cloud document (transparency kept)
    return toText(b).then(function (s) {
      if (s.length <= max) return s;
      return createImageBitmap(b).then(function (bm) {
        var c = document.createElement('canvas'); c.width = Math.round(bm.width * .8); c.height = Math.round(bm.height * .8);
        c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height);
        return new Promise(function (res) { c.toBlob(res, b.type, .85); }).then(function (n) { return smaller(n, max); });
      });
    });
  }

  /* cloud: { get(name) -> Promise of {p, o, v} or null, put(name, doc), del(name) }. Returns { got, sent, failed } */
  function photos(cloud) {
    var ph = get(PH), res = { got: 0, sent: 0, failed: null };
    function mark(name, v) { ph = get(PH); if (v == null) delete ph[name]; else ph[name] = { v: v, up: true }; set(PH, ph); }
    function one(name, store, key, want, orig) {
      var h = ph[name];
      return blobGet(store, key).then(function (b) {
        if (b && (!h || want <= h.v)) {
          if (h && h.up) return;
          var doc = { v: want };
          return smaller(b, orig ? MAX * .7 : MAX).then(function (s) {
            doc.p = s;
            return orig ? blobGet('o', key).then(function (o) { if (o) return smaller(o, MAX - s.length).then(function (t) { doc.o = t; }); }) : null;
          }).then(function () { return cloud.put(name, doc); }).then(function () { mark(name, want); res.sent++; });
        }
        return cloud.get(name).then(function (doc) {
          if (!doc || !doc.p || (doc.v || 0) < want) return;   // the other device has not sent it yet
          return blobPut(store, key, toBlob(doc.p)).then(function () { return orig && doc.o ? blobPut('o', key, toBlob(doc.o)) : null; }).then(function () { mark(name, want); res.got++; });
        });
      }).catch(function (e) { res.failed = e; });
    }
    function gone(name, stores, key) {
      return cloud.del(name).then(function () { return Promise.all(stores.map(function (s) { return blobDel(s, key); })); }).then(function () { mark(name, null); }).catch(function (e) { res.failed = e; });
    }
    var d = norm(get(LS)), seq = Promise.resolve();
    /* realistic pictures saved before the sync existed are not listed yet */
    seq = seq.then(function () { return idb('r', 'readonly', function (o) { return o.getAllKeys(); }); }).then(function (ks) {
      var now = norm(get(LS)), add = false;
      (ks || []).forEach(function (k) { if (!now.r[k] && !now.m['r|' + k]) { now.r[k] = 1; add = true; } });
      if (add) { set(LS, now); d = now; }
    });
    return seq.then(function () {
      var jobs = [];
      d.pieces.forEach(function (p) { jobs.push(function () { return one(p.id, 'p', p.id, p.ph || 0, true); }); });
      Object.keys(d.r).forEach(function (k) { jobs.push(function () { return one('r_' + k.replace('|', '_'), 'r', k, d.r[k], false); }); });
      Object.keys(ph).forEach(function (name) {
        if (d.del[name]) jobs.push(function () { return gone(name, ['p', 'o'], name); });
        else if (name.indexOf('r_') === 0) { var k = name.slice(2).replace(/_(\d{4}-\d{2}-\d{2})$/, '|$1'); if (!d.r[k] && d.m['r|' + k]) jobs.push(function () { return gone(name, ['r'], k); }); }
      });
      return jobs.reduce(function (q, j) { return q.then(j); }, Promise.resolve());
    }).then(function () { return res; });
  }
  /* a photo was taken or replaced on this device: it has to go up */
  function changed(name, v) { var ph = get(PH); ph[name] = { v: v, up: false }; set(PH, ph); }

  g.DLOutfits = { norm: norm, union: union, stamp: stamp, photos: photos, changed: changed };
})(typeof globalThis !== 'undefined' ? globalThis : window);
