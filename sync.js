/* Cloud sync for Daily Life: keeps a copy of all the data in the user's own Firebase account (one private document).
   The pages keep working from localStorage; this file mirrors it to the cloud and pulls changes made on other devices.
   Shared by index.html (shows the sign-in box) and movies.html (just syncs when signed in). */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail, signOut } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import './ofsync.js?v=1';
import { getFirestore, doc, getDoc, setDoc, deleteDoc } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

// local test copies must never touch the real cloud data
if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) throw new Error('Cloud sync is off on localhost');

var app = initializeApp({
  apiKey: 'AIzaSyA-1VegurJPDacGJzLNj3V04DuEi_R2V_8',
  authDomain: 'daily-daniels.firebaseapp.com',
  projectId: 'daily-daniels',
  storageBucket: 'daily-daniels.firebasestorage.app',
  messagingSenderId: '384636340656',
  appId: '1:384636340656:web:d99c02d27b4a463d7e6e75'
});
var auth = getAuth(app), db = getFirestore(app);

var LS = 'year-after-year-v1', LSA = 'year-after-year-acts-v1', LSN = 'year-after-year-notes-v1', MKEY = 'movies-and-series-v1';
var EKEY = 'daily-life-events-v1', SKEY = 'skincare-v1', MLKEY = 'meals-v1', TDKEY = 'todo-v1', RSKEY = 'resolutions-v1', OFKEY = 'outfits-v1';
var LBL = 'daily-life-cal-labels', LBU = 'daily-life-cal-labels-u';   // calendar colour names (array of 8) + time of the last edit
var WATCH = [LS, LSA, LSN, MKEY, EKEY, SKEY, MLKEY, TDKEY, RSKEY, LBL, OFKEY], META = 'daily-life-sync-meta';
/* the diary is kept as one object per month, named YYYY-MM. Anything else in there is junk (it breaks the Journal) and is dropped on every device and in the cloud. */
var MONTH = /^\d{4}-\d{2}$/;
function cleanStore(s) { var o = {}; if (s && typeof s === 'object') Object.keys(s).forEach(function (k) { if (MONTH.test(k)) o[k] = s[k]; }); return o; }
var rawSet = Storage.prototype.setItem;
var user = null, applying = false, rev = 0, timer = null, busy = Promise.resolve(), msg = '', msgErr = false;

function lsGet(k, fb) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? fb : v; } catch (e) { return fb; } }
function getMeta() { return lsGet(META, {}) || {}; }
function setMeta(m) { try { rawSet.call(localStorage, META, JSON.stringify(m)); } catch (e) {} }

/* skincare: { am: [steps], pm: [steps], prods: [products], log: { 'YYYY-MM-DD': [step ids done] } }, always with the same key order */
function normSk(o) {
  o = (o && typeof o === 'object') ? o : {};
  var out = { am: Array.isArray(o.am) ? o.am : [], pm: Array.isArray(o.pm) ? o.pm : [], prods: Array.isArray(o.prods) ? o.prods : [], log: (o.log && typeof o.log === 'object') ? o.log : {} };
  if (o.cyc && typeof o.cyc === 'object') out.cyc = o.cyc;   // the night cycle (Hydration, Retinol, …): kept as one piece, the newer copy wins
  if (o.skin && typeof o.skin === 'object') out.skin = o.skin;   // skin profile (type, concerns, notes): one piece, the newer copy wins
  if (Array.isArray(o.rts)) out.rts = o.rts;   // saved routines
  if (Array.isArray(o.hist)) out.hist = o.hist;   // which routine was put in use on which day
  if (o.cur && typeof o.cur === 'object') out.cur = o.cur;   // the routine in use
  return out;
}
function skEmpty(s) { return !s.am.length && !s.pm.length && !s.prods.length && !Object.keys(s.log).length; }

/* meals: { recipes: [..], plan: { 'YYYY-MM-DD': { l|d|s: meal } }, chk: { weekMonday: { item: +time ticked | -time unticked } }, extra: [..] }.
   Nothing is ever really deleted: a deleted recipe or extra has del, a cleared meal is {x:1}; every edit carries u (time) and the newer one wins. */
function normMl(o) {
  o = (o && typeof o === 'object') ? o : {};
  return { recipes: Array.isArray(o.recipes) ? o.recipes : [], plan: (o.plan && typeof o.plan === 'object') ? o.plan : {}, chk: (o.chk && typeof o.chk === 'object') ? o.chk : {}, extra: Array.isArray(o.extra) ? o.extra : [] };
}
function mlEmpty(m) { return !m.recipes.length && !Object.keys(m.plan).length && !Object.keys(m.chk).length && !m.extra.length; }
function unionMl(a, b) {
  a = normMl(a); b = normMl(b);
  var plan = {}, chk = {};
  Object.keys(a.plan).concat(Object.keys(b.plan)).forEach(function (k) {
    if (plan[k]) return;
    var x = a.plan[k] || {}, y = b.plan[k] || {}, o = {};
    ['l', 'd', 's'].forEach(function (s) { var p = x[s], q = y[s], w = !p ? q : !q ? p : ((q.u || 0) > (p.u || 0) ? q : p); if (w) o[s] = w; });
    plan[k] = o;
  });
  Object.keys(a.chk).concat(Object.keys(b.chk)).forEach(function (k) {
    if (chk[k]) return;
    var x = a.chk[k] || {}, y = b.chk[k] || {}, o = {};
    Object.keys(x).concat(Object.keys(y)).forEach(function (i) { if (i in o) return; var p = x[i] || 0, q = y[i] || 0; o[i] = Math.abs(q) > Math.abs(p) ? q : p; });
    chk[k] = o;
  });
  return { recipes: unionList(a.recipes, b.recipes, true), plan: plan, chk: chk, extra: unionList(a.extra, b.extra, true) };
}

/* to do: { lists: [{id, n, u, del?}], tasks: [{id, l, t, s, c, u, del?}] }. Nothing is really deleted (del); the newer edit of each list or task wins. */
function normTd(o) {
  o = (o && typeof o === 'object') ? o : {};
  return { lists: Array.isArray(o.lists) ? o.lists : [], tasks: Array.isArray(o.tasks) ? o.tasks : [] };
}
function tdEmpty(t) { return !t.lists.length && !t.tasks.length; }
function unionTd(a, b) { a = normTd(a); b = normTd(b); return { lists: unionList(a.lists, b.lists, true), tasks: unionList(a.tasks, b.tasks, true) }; }

/* resolutions: { items: [{id, y, t, g, un, v, c, u, del?}] }. Same rule as to do: nothing is deleted, the newer edit wins. */
function normRs(o) { return { items: (o && Array.isArray(o.items)) ? o.items : [] }; }
function unionRs(a, b) { return { items: unionList(normRs(a).items, normRs(b).items, true) }; }

function ofText(o) { return JSON.stringify(DLOutfits.union(o, null)); }
function ofEmpty(o) { return !o.trips.length && !o.pieces.length && !Object.keys(o.del).length; }

/* local data as one object */
function readLocal() {
  var mv = lsGet(MKEY, null), ev = lsGet(EKEY, null);
  return { store: cleanStore(lsGet(LS, {})), acts: lsGet(LSA, []), notes: lsGet(LSN, []), movies: (mv && Array.isArray(mv.items)) ? mv.items : [], events: (ev && Array.isArray(ev.items)) ? ev.items : [], skincare: normSk(lsGet(SKEY, null)), meals: normMl(lsGet(MLKEY, null)), todo: normTd(lsGet(TDKEY, null)), res: normRs(lsGet(RSKEY, null)), outfits: DLOutfits.norm(lsGet(OFKEY, null)), labels: normLb({ a: lsGet(LBL, null), u: +localStorage.getItem(LBU) || 0 }) };
}
/* calendar colour names: { a: [8 names] | null, u: time }; the newer edit wins */
function normLb(o) { return (o && Array.isArray(o.a)) ? { a: o.a.map(function (x) { return String(x == null ? '' : x).slice(0, 30); }), u: +o.u || 0 } : { a: null, u: 0 }; }
function unionLb(a, b) { a = normLb(a); b = normLb(b); return (!a.a) ? b : (!b.a) ? a : (b.u > a.u ? b : a); }
function fromCloud(c, local) {
  function p(s, fb) { try { var v = JSON.parse(s); return v == null ? fb : v; } catch (e) { return fb; } }
  // a copy saved before the calendar (or skincare) existed lacks those fields: keep the ones on this device
  var cs = c.skincare === undefined ? null : normSk(p(c.skincare, null));
  if (cs && !cs.cyc && local.skincare && local.skincare.cyc) cs.cyc = local.skincare.cyc;   // a copy saved before the night cycle existed: keep this device's
  if (cs && !cs.skin && local.skincare && local.skincare.skin) cs.skin = local.skincare.skin;   // a copy saved before the skin profile existed: keep this device's
  var cm = c.meals === undefined ? null : normMl(p(c.meals, null));   // a copy saved before the meals planner existed: keep this device's
  var ct = c.todo === undefined ? null : normTd(p(c.todo, null));   // a copy saved before the to do list existed: keep this device's
  var cr = c.res === undefined ? null : normRs(p(c.res, null));
  var cl = c.labels === undefined ? null : normLb(p(c.labels, null));
  if (cs && local.skincare) ['rts', 'hist', 'cur'].forEach(function (f) { if (!cs[f] && local.skincare[f]) cs[f] = local.skincare[f]; });
  // an empty cloud skincare never wipes what this device has: it goes up instead (see sync)
  var of = local.outfits; if (c.outfits !== undefined) of = DLOutfits.union(local.outfits, p(c.outfits, null));   // joined, never replaced: deletions are recorded in the data itself
  return { outfits: of, res: (!cr || (!cr.items.length && local.res.items.length)) ? local.res : cr, labels: (cl && cl.a) ? cl : local.labels, store: cleanStore(p(c.store, {})), acts: p(c.acts, []), notes: p(c.notes, []), movies: p(c.movies, []), events: c.events === undefined ? local.events : p(c.events, []), skincare: (!cs || (skEmpty(cs) && !skEmpty(local.skincare))) ? local.skincare : cs, meals: (!cm || (mlEmpty(cm) && !mlEmpty(local.meals))) ? local.meals : cm, todo: (!ct || (tdEmpty(ct) && !tdEmpty(local.todo))) ? local.todo : ct };
}
/* write to localStorage without triggering a push; returns true when something changed */
function applyLocal(d) {
  var changed = false;
  function put(k, v) { var s = JSON.stringify(v); if (localStorage.getItem(k) !== s) { rawSet.call(localStorage, k, s); changed = true; } }
  applying = true;
  try {
    put(LS, d.store); put(LSA, d.acts); put(LSN, d.notes);
    var evOld = lsGet(EKEY, null); evOld = (evOld && Array.isArray(evOld.items)) ? evOld.items : [];
    if (JSON.stringify(evOld) !== JSON.stringify(d.events)) put(EKEY, { items: d.events });
    var mv = lsGet(MKEY, null); if (!mv || !Array.isArray(mv.items)) mv = { items: [], tmdb: '' };
    var before = JSON.stringify(mv.items); mv.items = d.movies;
    if (JSON.stringify(mv.items) !== before) { rawSet.call(localStorage, MKEY, JSON.stringify(mv)); changed = true; }
    var sk = normSk(d.skincare);
    if (!skEmpty(sk) || localStorage.getItem(SKEY) !== null) put(SKEY, sk);
    var ml = normMl(d.meals);
    if (!mlEmpty(ml) || localStorage.getItem(MLKEY) !== null) put(MLKEY, ml);
    var td = normTd(d.todo);
    if (!tdEmpty(td) || localStorage.getItem(TDKEY) !== null) put(TDKEY, td);
    var rs = normRs(d.res);
    if (rs.items.length || localStorage.getItem(RSKEY) !== null) put(RSKEY, rs);
    var of = DLOutfits.norm(d.outfits);
    if (!ofEmpty(of) || localStorage.getItem(OFKEY) !== null) { if (ofText(of) !== ofText(lsGet(OFKEY, null))) put(OFKEY, of); }
    var lb = normLb(d.labels);
    if (lb.a) { put(LBL, lb.a); if (String(lb.u) !== localStorage.getItem(LBU)) rawSet.call(localStorage, LBU, String(lb.u)); }
  } finally { applying = false; }
  return changed;
}

/* merge two copies, never deleting anything; a wins ties */
function normMonth(o) {
  o = o || {};
  if (Object.keys(o).some(function (x) { return x !== 't' && x !== 'm' && x !== 'a' && x !== 'l'; })) return { t: o, m: {}, a: {}, l: {} };
  return { t: o.t || {}, m: o.m || {}, a: o.a || {}, l: o.l || {} };
}
function unionList(a, b, newer) {
  var out = (a || []).slice();
  (b || []).forEach(function (x) {
    if (!x || !x.id) return;
    var i = out.findIndex(function (y) { return y.id === x.id; });
    if (i === -1) out.push(x); else if (newer && (x.u || 0) > (out[i].u || 0)) out[i] = x;
  });
  return out;
}
function union(a, b) {
  var store = {};
  Object.keys(a.store).concat(Object.keys(b.store)).forEach(function (k) {
    if (store[k] || !MONTH.test(k)) return;
    var x = normMonth(a.store[k]), y = normMonth(b.store[k]);
    ['t', 'm', 'a', 'l'].forEach(function (f) { Object.keys(y[f]).forEach(function (d) { if (!(d in x[f])) x[f][d] = y[f][d]; }); });
    store[k] = x;
  });
  return { store: store, acts: unionList(a.acts, b.acts, true), notes: unionList(a.notes, b.notes, true), movies: unionList(a.movies, b.movies, true), events: unionList(a.events, b.events, true), skincare: unionSk(a.skincare, b.skincare), meals: unionMl(a.meals, b.meals), todo: unionTd(a.todo, b.todo), res: unionRs(a.res, b.res), outfits: DLOutfits.union(a.outfits, b.outfits), labels: unionLb(a.labels, b.labels) };
}
function unionSk(a, b) {   // steps and products by id (the newer edit wins); a day's ticks are joined
  a = normSk(a); b = normSk(b);
  var log = {};
  Object.keys(a.log).concat(Object.keys(b.log)).forEach(function (k) {
    if (log[k]) return;
    var x = (a.log[k] || []).slice();
    (b.log[k] || []).forEach(function (id) { if (x.indexOf(id) === -1) x.push(id); });
    log[k] = x;
  });
  var out = { am: unionList(a.am, b.am, true), pm: unionList(a.pm, b.pm, true), prods: unionList(a.prods, b.prods, true), log: log };
  var ca = a.cyc, cb = b.cyc, cyc = !ca ? cb : !cb ? ca : ((cb.u || 0) > (ca.u || 0) ? cb : ca);
  if (cyc) out.cyc = cyc;
  var sa = a.skin, sb = b.skin, skin = !sa ? sb : !sb ? sa : ((sb.u || 0) > (sa.u || 0) ? sb : sa);
  if (skin) out.skin = skin;
  if (a.rts || b.rts) out.rts = unionList(a.rts, b.rts, true);
  if (a.hist || b.hist) out.hist = unionList(a.hist, b.hist, true);
  var ua = a.cur ? a.cur.u || 0 : 0, ub = b.cur ? b.cur.u || 0 : 0;
  if (a.cur || b.cur) out.cur = ub > ua ? b.cur : a.cur;
  if (ua !== ub) { var w = ub > ua ? b : a; out.am = w.am; out.pm = w.pm; }   // the routine was switched on one device: take its steps whole, never a mix of two routines
  return out;
}

/* talking to the cloud */
function ref() { return doc(db, 'users', user.uid); }
async function push(d) {
  var r0 = rev, at = Date.now();
  var body = { updated: at, store: JSON.stringify(d.store), acts: JSON.stringify(d.acts), notes: JSON.stringify(d.notes), movies: JSON.stringify(d.movies), events: JSON.stringify(d.events), skincare: JSON.stringify(normSk(d.skincare)), meals: JSON.stringify(normMl(d.meals)), todo: JSON.stringify(normTd(d.todo)), res: JSON.stringify(normRs(d.res)), outfits: JSON.stringify(DLOutfits.norm(d.outfits)), labels: JSON.stringify(normLb(d.labels)) };
  if (body.store.length + body.acts.length + body.notes.length + body.movies.length + body.events.length + body.skincare.length + body.meals.length + body.todo.length + body.res.length + body.outfits.length > 900000) throw new Error('too big');
  await setDoc(ref(), body, { merge: true });   // merge: a page that does not know a newer field yet never wipes it
  setMeta({ uid: user.uid, at: at, dirty: rev !== r0 });
}
async function sync(reloadOk) {
  if (!user) return;
  var snap = await getDoc(ref()), cloud = snap.exists() ? snap.data() : null, local = readLocal(), meta = getMeta();
  var merged = local, changed = false;
  if (meta.force && Date.now() - meta.force < 216e5) { await push(local); return; }   // a restored copy (see backup.js): send it as it is, no merging
  if (cloud && window.DLBackup && (meta.uid !== user.uid || cloud.updated > (meta.at || 0))) { try { window.DLBackup.take('p'); } catch (e) {} }   // keep what is here before the cloud changes it
  if (!cloud) { /* first sync of this account: upload what is here */ }
  else if (meta.uid !== user.uid) { merged = union(local, fromCloud(cloud, local)); changed = applyLocal(merged); }
  else if (cloud.updated > (meta.at || 0)) {
    merged = meta.dirty ? union(local, fromCloud(cloud, local)) : fromCloud(cloud, local);
    changed = applyLocal(merged);
    if (!meta.dirty) { setMeta({ uid: user.uid, at: cloud.updated, dirty: false }); }
  }
  var cloudSk = null; try { cloudSk = cloud && cloud.skincare !== undefined ? normSk(JSON.parse(cloud.skincare)) : null; } catch (e) {}
  var skUp = !!cloud && !skEmpty(merged.skincare) && (!cloudSk || skEmpty(cloudSk));   // skincare written on a device before it was synced
  var cloudMl = null; try { cloudMl = cloud && cloud.meals !== undefined ? normMl(JSON.parse(cloud.meals)) : null; } catch (e) {}
  var mlUp = !!cloud && !mlEmpty(merged.meals) && (!cloudMl || mlEmpty(cloudMl));   // meals written on a device before they were synced
  var cloudTd = null; try { cloudTd = cloud && cloud.todo !== undefined ? normTd(JSON.parse(cloud.todo)) : null; } catch (e) {}
  var tdUp = !!cloud && !tdEmpty(merged.todo) && (!cloudTd || tdEmpty(cloudTd));   // to do items written on a device before they were synced
  var rsUp = !!cloud && cloud.res === undefined && merged.res.items.length > 0;   // resolutions written on a device before they were synced
  var cloudLb = null; try { cloudLb = cloud && cloud.labels !== undefined ? normLb(JSON.parse(cloud.labels)) : null; } catch (e) {}
  var lbUp = !!cloud && !!merged.labels && !!merged.labels.a && (!cloudLb || !cloudLb.a);   // colour names written on a device before they were synced
  var junkLocal = Object.keys(lsGet(LS, {}) || {}).some(function (k) { return !MONTH.test(k); }), junkCloud = false;   // invalid months: clean this device and the cloud
  try { junkCloud = !!cloud && Object.keys(JSON.parse(cloud.store) || {}).some(function (k) { return !MONTH.test(k); }); } catch (e) {}
  if (junkLocal || junkCloud) changed = applyLocal(merged) || changed;
  var cloudOf = null; try { cloudOf = cloud && cloud.outfits !== undefined ? JSON.parse(cloud.outfits) : null; } catch (e) {}
  var ofUp = false;
  if (cloud) {   // outfits are joined on every sync, so nothing written on either device is lost
    merged.outfits = DLOutfits.union(merged.outfits, cloudOf);
    if (!ofEmpty(merged.outfits)) { if (ofText(merged.outfits) !== ofText(local.outfits)) changed = applyLocal(merged) || changed; ofUp = !cloudOf || ofText(cloudOf) !== ofText(merged.outfits); }
  }
  var needPush = !cloud || meta.uid !== user.uid || meta.dirty || skUp || mlUp || tdUp || rsUp || lbUp || ofUp || junkLocal || junkCloud;
  if (needPush) await push(merged);
  if (changed && reloadOk && !sessionStorage.getItem('daily-life-synced')) { try { sessionStorage.setItem('daily-life-synced', '1'); } catch (e) {} location.reload(); }
}
function run(reloadOk) {
  busy = busy.then(async function () {
    if (!user) return;
    say('Syncing…'); status('busy', 'Syncing…');
    try { await sync(reloadOk); var ok = 'Synced ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); say(ok); status('ok', ok); syncPhotos(); }
    catch (e) { var bad = navigator.onLine ? (e && e.message === 'too big' ? 'Too much data to sync' : 'Sync failed. Will try again') : 'Offline. Will sync when back online'; say(bad, true); status(navigator.onLine ? 'err' : 'off', bad); }
  });
  return busy;
}
/* outfit photos travel one per document, users/<uid>/fotos/<name>; only from the home page and the Outfits page */
var photoBusy = false;
async function syncPhotos() {
  if (!user || photoBusy || !(document.getElementById('syncbox') || /outfits\.html$/.test(location.pathname))) return;
  photoBusy = true;
  var at = function (n) { return doc(db, 'users', user.uid, 'fotos', n); };
  try {
    var r = await DLOutfits.photos({ get: async function (n) { var s = await getDoc(at(n)); return s.exists() ? s.data() : null; }, put: function (n, d) { return setDoc(at(n), d); }, del: function (n) { return deleteDoc(at(n)); } });
    if (r.failed) { var t = r.failed.code === 'permission-denied' ? 'Outfit photos: not allowed yet (Firebase rule missing)' : 'Some outfit photos not synced. Will try again'; say(t, true); status('err', t); }
    if (r.got) window.dispatchEvent(new CustomEvent('daily-photos'));
  } catch (e) {} finally { photoBusy = false; }
}
function schedule() { clearTimeout(timer); timer = setTimeout(function () { run(false); }, 2000); }

/* any write to the app's keys marks the data as changed */
Storage.prototype.setItem = function (k, v) {
  rawSet.call(this, k, v);
  if (this === localStorage && !applying && WATCH.indexOf(k) !== -1) {
    rev++;
    var m = getMeta(); m.dirty = true; setMeta(m);
    if (user) schedule();
  }
};
window.addEventListener('online', function () { if (user) run(false); });
document.addEventListener('visibilitychange', function () {
  if (!user) return;
  if (document.hidden) { if (getMeta().dirty) { clearTimeout(timer); run(false); } }
  else { var a = document.activeElement; if (!a || !/^(TEXTAREA|INPUT)$/.test(a.tagName)) { try { sessionStorage.removeItem('daily-life-synced'); } catch (e) {} run(true); } }
});

/* sign-in box on the home page */
var box = document.getElementById('syncbox');
function say(t, err) { msg = t; msgErr = !!err; paint(); }
function paint() {
  if (!box) return;
  var st = box.querySelector('.sy-msg'); if (st) { st.textContent = msg; st.className = 'sy-msg' + (msgErr ? ' err' : ''); }
}
function errText(e) {
  var c = (e && e.code) || '';
  if (c === 'auth/invalid-credential' || c === 'auth/wrong-password' || c === 'auth/user-not-found') return 'Wrong email or password';
  if (c === 'auth/email-already-in-use') return 'That email already has an account. Use Sign in';
  if (c === 'auth/weak-password') return 'Password needs at least 6 characters';
  if (c === 'auth/invalid-email') return 'That email does not look right';
  if (c === 'auth/too-many-requests') return 'Too many tries. Wait a bit and try again';
  if (c === 'auth/network-request-failed') return 'No connection';
  return 'Could not sign in';
}
function draw() {
  if (!box) return;
  box.innerHTML = '';
  var wrap = document.createElement('div'); wrap.className = 'sy';
  var h = document.createElement('div'); h.className = 'sy-h'; h.textContent = 'Cloud sync';
  wrap.appendChild(h);
  if (user) {
    var who = document.createElement('div'); who.className = 'sy-who'; who.textContent = user.email; wrap.appendChild(who);
    var s = document.createElement('div'); s.className = 'sy-msg'; wrap.appendChild(s);
    var row = document.createElement('div'); row.className = 'sy-row';
    var b1 = document.createElement('button'); b1.textContent = 'Sync now'; b1.onclick = function () { try { sessionStorage.removeItem('daily-life-synced'); } catch (e) {} run(true); };
    var b2 = document.createElement('button'); b2.textContent = 'Sign out'; b2.onclick = function () { signOut(auth); };
    row.appendChild(b1); row.appendChild(b2); wrap.appendChild(row);
  } else {
    var em = document.createElement('input'); em.type = 'email'; em.placeholder = 'Email'; em.autocomplete = 'username'; em.setAttribute('autocapitalize', 'none'); em.setAttribute('autocorrect', 'off');
    var pw = document.createElement('input'); pw.type = 'password'; pw.placeholder = 'Password (6+ characters)'; pw.autocomplete = 'current-password';
    var s2 = document.createElement('div'); s2.className = 'sy-msg';
    var row2 = document.createElement('div'); row2.className = 'sy-row';
    function go(create) {
      var e = em.value.trim(), p = pw.value;
      if (!e || !p) { say('Enter email and password', true); return; }
      say(create ? 'Creating account…' : 'Signing in…');
      (create ? createUserWithEmailAndPassword : signInWithEmailAndPassword)(auth, e, p).catch(function (x) { say(errText(x), true); });
    }
    var i1 = document.createElement('button'); i1.textContent = 'Sign in'; i1.onclick = function () { go(false); };
    var i2 = document.createElement('button'); i2.textContent = 'Create account'; i2.onclick = function () { pw.autocomplete = 'new-password'; go(true); };
    var i3 = document.createElement('button'); i3.textContent = 'Forgot password'; i3.onclick = function () {
      var e = em.value.trim();
      if (!e) { say('Type your email above first', true); return; }
      say('Sending…');
      sendPasswordResetEmail(auth, e).then(function () { say('If that email has an account, a link to reset the password is on its way. Check your inbox and spam.'); }, function (x) { say(errText(x), true); });
    };
    row2.appendChild(i1); row2.appendChild(i2); row2.appendChild(i3);
    wrap.appendChild(em); wrap.appendChild(pw); wrap.appendChild(s2); wrap.appendChild(row2);
  }
  box.appendChild(wrap); paint();
}
if (box) {
  var css = document.createElement('style');
  css.textContent = '.acpanel .sy{margin:0;box-shadow:0 18px 40px -18px var(--shadow)}' +
    '.sy{margin:14px 0 0;padding:16px;border-radius:22px;background:var(--paper);border:1px solid var(--line)}' +
    '.sy-h{font-weight:600;font-size:15px;margin-bottom:6px}.sy-who{font-size:13px;color:var(--mute);margin-bottom:4px;word-break:break-all}' +
    '.sy input{display:block;width:100%;margin:8px 0 0;padding:11px 16px;border-radius:999px;border:1px solid var(--line);background:var(--bg);color:var(--ink);font:400 14px var(--font-text)}' +
    '.sy-msg{min-height:18px;margin:8px 2px 0;font-size:12.5px;color:var(--mute)}.sy-msg.err{color:#B3445A}' +
    '.sy-row{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.sy-row button{padding:9px 16px;border-radius:999px;background:var(--accent);border:0;color:var(--accent-ink);font:500 13px var(--font-text);cursor:pointer}' +
    '.sy-row button+button{background:var(--paper);border:1px solid var(--line);color:var(--mute)}';
  document.head.appendChild(css);
  draw();
}

onAuthStateChanged(auth, function (u) {
  var was = user; user = u;
  if (box && (!!was !== !!u || (was && u && was.uid !== u.uid))) draw();
  var dt = document.querySelector('.acdot'); if (dt) dt.hidden = !u;
  if (u) run(true); else { say(''); status('out', 'Not signed in. Tap to sign in'); }
});
/* the home page shows this under the greeting */
function status(state, text) {
  window.__dailySync = { state: state, text: text };
  try { window.dispatchEvent(new CustomEvent('daily-sync')); } catch (e) {}
}
