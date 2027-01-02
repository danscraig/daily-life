/* "Undo" for 10 seconds after a delete, the same in every app. dlUndo('Deleted', function () { ...put it back... }, 'Undo') */
(function () {
  var box = null, timer = 0, back = null;
  function hide() { clearTimeout(timer); back = null; if (box) box.hidden = true; }
  window.dlUndo = function (text, undo, button) {
    if (!box) {
      var css = document.createElement('style');
      css.textContent = '.dlundo{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(92px + env(safe-area-inset-bottom,0px));z-index:70;display:flex;align-items:center;gap:14px;padding:8px 8px 8px 20px;border-radius:999px;background:#2B2420;color:#fff;font-size:14px;line-height:1.3;white-space:nowrap;box-shadow:0 14px 30px -10px rgba(40,30,25,.6)}' +
        '.dlundo[hidden]{display:none}.dlundo button{min-height:40px;padding:0 18px;border:0;border-radius:999px;background:#fff;color:#2B2420;font:600 14px inherit;font-family:inherit;cursor:pointer}';
      document.head.appendChild(css);
      box = document.createElement('div'); box.className = 'dlundo'; box.setAttribute('role', 'status');
      box.innerHTML = '<span></span><button type="button"></button>';
      box.addEventListener('click', function (e) {
        e.stopPropagation();   // the pages close their menus on any click
        if (!e.target.closest('button') || !back) return;
        var f = back; hide(); f();
      });
      document.body.appendChild(box);
    }
    clearTimeout(timer); back = undo;
    box.querySelector('span').textContent = text; box.querySelector('button').textContent = button || 'Undo';
    box.hidden = false; timer = setTimeout(hide, 10000);
  };
})();
