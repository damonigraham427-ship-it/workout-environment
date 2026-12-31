// Exercise tabs (Damoni, Dec 30, 2026): a tab bar at the top of the
// Workout Environment front page carrying every exercise name — one
// tab per Workout Progress row (pending.js) and one tab per Workout
// Log Book page (workout-book.js), including the Log Book pages the
// pager keeps off screen. Names only: no logged weights, dates, sets,
// section headings, or buttons. Tapping a progress tab scrolls to
// that row and flashes it. Tapping a Log Book tab points the book's
// saved view at that page (its scroll + pageId, category All) and
// reloads, so the book opens on that page; the reload then scrolls
// the book into view. This file reads his data, it never writes it —
// the only writes are the book's own view key and a session flag.
(function () {
  var page1 = document.getElementById('pamphlet-page-1');
  var pdBox = document.getElementById('pending-box');
  var wbBox = document.getElementById('workout-book-box');
  if (!page1 || !pdBox || !wbBox) return;

  var st = document.createElement('style');
  st.textContent =
    '#exercise-tabs{display:flex;flex-wrap:wrap;gap:0.25rem;justify-content:center;margin:0 0 1rem}' +
    '#exercise-tabs button{font-size:0.6rem;line-height:1.15;font-weight:700;padding:0.25rem 0.4rem;background:#fff;border:1.5px solid #1e3a8a;border-radius:6px;color:#1e3a8a;cursor:pointer}' +
    '#exercise-tabs button.et-book{border-color:#0f766e;color:#0f766e}';
  document.head.appendChild(st);

  var bar = document.createElement('div');
  bar.id = 'exercise-tabs';
  page1.insertBefore(bar, page1.firstChild.nextSibling); // under the Page 1 heading

  function pageScrollOf(p) {
    return (p.scroll === 'lower' || p.scroll === 'running') ? p.scroll : 'upper';
  }

  function collect() {
    var tabs = [];
    pdBox.querySelectorAll('tr[data-row-id]').forEach(function (tr) {
      var td = tr.querySelector('td.tname') || tr.querySelector('td[colspan]');
      var label = td ? td.textContent.replace(/\s+/g, ' ').trim() : '';
      if (label) tabs.push({ kind: 'row', id: tr.getAttribute('data-row-id'), label: label });
    });
    var book = null;
    try { book = JSON.parse(localStorage.getItem('workoutBook') || 'null'); } catch (e) { book = null; }
    if (book && Array.isArray(book.pages)) {
      var removed = book.removed || {};
      book.pages.forEach(function (p) {
        var rt = removed[p.id];
        if (typeof rt === 'number' && rt >= (p.ts || 0)) return;
        var label = (p.title || '').replace(/\s+/g, ' ').trim();
        if (label) tabs.push({ kind: 'book', id: p.id, scroll: pageScrollOf(p), label: label });
      });
    }
    return tabs;
  }

  var lastSig = null;
  function rebuild() {
    var tabs = collect();
    var sig = tabs.map(function (t) { return t.kind + '|' + t.id + '|' + t.label; }).join(';;');
    if (sig === lastSig) return;
    lastSig = sig;
    bar.innerHTML = '';
    tabs.forEach(function (t) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = t.label;
      if (t.kind === 'book') b.className = 'et-book';
      b.addEventListener('click', function () {
        if (t.kind === 'row') {
          var tr = pdBox.querySelector('tr[data-row-id="' + t.id + '"]');
          if (!tr) { lastSig = null; rebuild(); return; }
          tr.scrollIntoView({ behavior: 'smooth', block: 'center' });
          var old = tr.style.background;
          tr.style.background = '#fef9c3';
          setTimeout(function () { tr.style.background = old; }, 1600);
        } else {
          try {
            localStorage.setItem('workoutBookView', JSON.stringify({ cat: 'all', pageId: t.id, scroll: t.scroll }));
            sessionStorage.setItem('exerciseTabsJump', 'book');
          } catch (e) {}
          location.reload();
        }
      });
      bar.appendChild(b);
    });
    bar.hidden = tabs.length === 0;
  }

  rebuild();

  // After a Log Book tab jump, land on the book.
  try {
    if (sessionStorage.getItem('exerciseTabsJump') === 'book') {
      sessionStorage.removeItem('exerciseTabsJump');
      setTimeout(function () { wbBox.scrollIntoView({ block: 'start' }); }, 400);
    }
  } catch (e) {}

  // Rebuild when the progress list or the book re-renders, and poll
  // cheaply for sync-driven changes that re-render neither.
  var timer = null;
  function queue() {
    if (timer) return;
    timer = setTimeout(function () { timer = null; rebuild(); }, 250);
  }
  if (window.MutationObserver) {
    var mo = new MutationObserver(queue);
    mo.observe(pdBox, { childList: true, subtree: true });
    mo.observe(wbBox, { childList: true, subtree: true });
  }
  setInterval(rebuild, 4000);
})();
