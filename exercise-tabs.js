// Exercise tabs + note pages (Damoni, Dec 30, 2026, v3): Page 1 of
// the Workout Environment is blank except for this tab bar at the
// top. One tab per exercise name from his Workout Progress list —
// the same rows pending.js used to render (same index entries, same
// data files, same localStorage keys, same pending rule), with his
// 'pendingEdits' renames, removals, and order honored. Tapping a
// tab does NOT leave this site: a note page for that exercise
// appears — a box to type a note, a + button to add it, and the
// exercise's notes stacked below with the newest on top, each new
// note pushing the older ones down. Notes live in localStorage
// 'exerciseNotes' ({byRow: {rowId: [{id, t, ts}]}, removed:
// {noteId: ts}}), synced by this site's sync.js (union by note id,
// newest first, deletion tombstones win). This file reads his
// workout data; the only key it writes is 'exerciseNotes'.
(function () {
  var page1 = document.getElementById('pamphlet-page-1');
  if (!page1) return;
  var NOTES_KEY = 'exerciseNotes';

  var st = document.createElement('style');
  st.textContent =
    '#exercise-tabs{display:flex;flex-wrap:wrap;gap:0.25rem;justify-content:center;margin:0 0 1rem}' +
    '#exercise-tabs button{font-size:0.6rem;line-height:1.15;font-weight:700;padding:0.25rem 0.4rem;background:#fff;border:1.5px solid #1e3a8a;border-radius:6px;color:#1e3a8a;cursor:pointer}' +
    '#exercise-note-page{max-width:640px;margin:0 auto;text-align:left}' +
    '#exercise-note-page h3{text-align:center;margin:0.2rem 0 0.8rem}' +
    '.enp-back{font-size:0.85rem;padding:0.3rem 0.7rem;background:#fff;border:1.5px solid #1e3a8a;border-radius:6px;color:#1e3a8a;cursor:pointer;font-weight:700}' +
    '.enp-add{display:flex;gap:0.4rem;margin:0 0 0.9rem}' +
    '.enp-add input{flex:1;font-size:1rem;padding:0.5rem 0.6rem;border:1.5px solid #cbd5e1;border-radius:6px}' +
    '.enp-add button{font-size:1.1rem;font-weight:700;padding:0.4rem 0.9rem;background:#1e3a8a;border:1.5px solid #1e3a8a;border-radius:6px;color:#fff;cursor:pointer}' +
    '.enp-note{display:flex;gap:0.5rem;align-items:flex-start;background:var(--card,#fff);border:1px solid #cbd5e1;border-radius:8px;padding:0.55rem 0.7rem;margin:0 0 0.5rem}' +
    '.enp-note p{flex:1;margin:0;font-size:0.95rem;white-space:pre-wrap;text-align:left}' +
    '.enp-note button{flex:0 0 auto;font-size:0.8rem;padding:0.1rem 0.45rem;background:#fff;border:1px solid #cbd5e1;border-radius:6px;color:#64748b;cursor:pointer}' +
    '.enp-empty{color:#94a3b8;text-align:center}';
  document.head.appendChild(st);

  var bar = document.createElement('div');
  bar.id = 'exercise-tabs';
  page1.appendChild(bar);

  var notePage = document.createElement('section');
  notePage.id = 'exercise-note-page';
  notePage.hidden = true;
  page1.appendChild(notePage);

  function parse(key, fallback) {
    try {
      var v = JSON.parse(localStorage.getItem(key) || 'null');
      return (v && typeof v === 'object') ? v : fallback;
    } catch (e) { return fallback; }
  }
  function parseRaw(key) {
    try {
      var raw = localStorage.getItem(key);
      if (raw === null) return null;
      var v = JSON.parse(raw);
      return (v && typeof v === 'object') ? v : null;
    } catch (e) { return null; }
  }

  // ----- the exercise rows (same build as the old Progress list) -----
  var GROUPS = ['Upper Body', 'Abdominal', 'Lower Body', 'Running', 'General'];
  function groupOf(e) {
    var r = e.region || '';
    if (r === 'upper') return 'Upper Body';
    if (r === 'abdomen') return 'Abdominal';
    if (r === 'lower') return 'Lower Body';
    if (r === 'running' || r === 'vest' || r === 'incline') return 'Running';
    return 'General';
  }
  var GROUP_AREA = {
    'Lower back': 'Lower Body', 'Hamstrings': 'Lower Body', 'Hip Muscles': 'Lower Body',
    'Abdominals': 'Abdominal', 'Obliques': 'Abdominal',
    'Chest': 'Upper Body', 'Shoulders': 'Upper Body', 'Upper back': 'Upper Body',
    'Rotator cuffs': 'Upper Body', 'Lats': 'Upper Body', 'Biceps': 'Upper Body',
    'Triceps': 'Upper Body', 'Forearms': 'Upper Body'
  };
  function groupFor(e, groupName) { return GROUP_AREA[groupName] || groupOf(e); }

  function shortTitle(e) {
    var t = e.title || e.file || '';
    var pre = (e.category || '') + ' \u2014 ';
    if (e.category && t.indexOf(pre) === 0) return t.slice(pre.length);
    var i = t.indexOf('\u2014');
    return i >= 0 ? t.slice(i + 1).trim() : t;
  }

  function nextStep(entry, group) {
    var dates = parse('ladderDates:' + entry.file, {});
    var added = parse('ladderAdded:' + entry.file, {});
    var steps = (group.steps || []).concat(added[group.name] || []);
    for (var i = 0; i < steps.length; i++) {
      if (!dates[group.name + '|' + steps[i]]) return steps[i];
    }
    return null;
  }

  function latestProgress(file) {
    var all = parse('noteProgress:' + file, {});
    var out = [];
    Object.keys(all).forEach(function (text) {
      var arr = Array.isArray(all[text]) ? all[text].slice() : [];
      if (!arr.length) return;
      arr.sort(function (a, b) { return (a.d < b.d ? -1 : a.d > b.d ? 1 : 0); });
      var last = arr[arr.length - 1];
      if (last && last.t) out.push({ text: text });
    });
    return out;
  }

  function buildRows(loaded) {
    var rows = [];
    (loaded || []).forEach(function (item) {
      if (!item) return;
      var e = item.entry;
      if (item.notesEntry) {
        var stored = parseRaw('workoutNotes:' + e.file);
        if (!stored || !stored.length) {
          rows.push({ id: 'N|' + e.file, label: shortTitle(e), group: groupOf(e) });
        }
        latestProgress(e.file).forEach(function (lp) {
          rows.push({ id: 'P|' + e.file + '|' + lp.text, label: lp.text, group: groupOf(e) });
        });
        return;
      }
      if (!item.data || !Array.isArray(item.data.groups)) return;
      item.data.groups.forEach(function (g) {
        var label = g.name || shortTitle(e);
        var stl = shortTitle(e);
        if (stl && label.indexOf(stl) < 0 && g.name) label = stl + ' \u2014 ' + g.name;
        var added = parse('ladderAdded:' + e.file, {});
        var total = (g.steps || []).length + (added[g.name] || []).length;
        if (total && !nextStep(e, g)) return; // ladder finished: off his list
        rows.push({ id: 'L|' + e.file + '|' + g.name, label: label, group: groupFor(e, g.name) });
      });
    });
    return rows;
  }

  function applyEdits(rows) {
    var edits = parse('pendingEdits', {});
    var renames = (edits.renames && typeof edits.renames === 'object') ? edits.renames : {};
    var removed = (edits.removed && typeof edits.removed === 'object') ? edits.removed : {};
    var order = Array.isArray(edits.order) ? edits.order : [];
    var orderIdx = {};
    order.forEach(function (id, i) { orderIdx[id] = i; });
    var out = rows.filter(function (r) { return !removed[r.id]; }).map(function (r, i) {
      return { id: r.id, label: renames[r.id] || r.label, group: r.group, seq: i };
    });
    out.sort(function (a, b) {
      var ga = GROUPS.indexOf(a.group), gb = GROUPS.indexOf(b.group);
      if (ga !== gb) return ga - gb;
      var oa = orderIdx[a.id] !== undefined ? orderIdx[a.id] : Infinity;
      var ob = orderIdx[b.id] !== undefined ? orderIdx[b.id] : Infinity;
      if (oa !== ob) return oa - ob;
      return a.seq - b.seq;
    });
    return out;
  }

  // ----- notes storage -----
  function loadNotes() {
    var s = parse(NOTES_KEY, {});
    if (!s.byRow || typeof s.byRow !== 'object') s.byRow = {};
    if (!s.removed || typeof s.removed !== 'object') s.removed = {};
    return s;
  }
  function saveNotes(s) { try { localStorage.setItem(NOTES_KEY, JSON.stringify(s)); } catch (e) {} }
  function notesFor(rowId) {
    var s = loadNotes();
    var arr = Array.isArray(s.byRow[rowId]) ? s.byRow[rowId] : [];
    return arr.filter(function (n) { return n && !(typeof s.removed[n.id] === 'number' && s.removed[n.id] >= (n.ts || 0)); })
      .slice()
      .sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); }); // newest on top
  }

  // ----- the note page -----
  var openRow = null;
  function closePage() {
    openRow = null;
    notePage.hidden = true;
    notePage.innerHTML = '';
    bar.hidden = false;
    rebuild();
  }
  function openPage(row) {
    openRow = row;
    bar.hidden = true;
    notePage.hidden = false;
    notePage.innerHTML = '';

    var back = document.createElement('button');
    back.type = 'button';
    back.className = 'enp-back';
    back.textContent = '\u2190 Back';
    back.addEventListener('click', closePage);
    notePage.appendChild(back);

    var h = document.createElement('h3');
    h.textContent = row.label;
    notePage.appendChild(h);

    var addRow = document.createElement('div');
    addRow.className = 'enp-add';
    var input = document.createElement('input');
    input.type = 'text';
    input.placeholder = 'Type a note\u2026';
    input.maxLength = 500;
    var plus = document.createElement('button');
    plus.type = 'button';
    plus.textContent = '+';
    plus.title = 'Add note';
    addRow.appendChild(input);
    addRow.appendChild(plus);
    notePage.appendChild(addRow);

    var list = document.createElement('div');
    notePage.appendChild(list);

    function renderList() {
      list.innerHTML = '';
      var notes = notesFor(row.id);
      if (!notes.length) {
        var p = document.createElement('p');
        p.className = 'enp-empty';
        p.textContent = 'No notes yet.';
        list.appendChild(p);
        return;
      }
      notes.forEach(function (n) {
        var card = document.createElement('div');
        card.className = 'enp-note';
        var txt = document.createElement('p');
        txt.textContent = n.t;
        var del = document.createElement('button');
        del.type = 'button';
        del.textContent = '\u00d7';
        del.title = 'Delete note';
        del.addEventListener('click', function () {
          var s = loadNotes();
          s.removed[n.id] = Date.now();
          if (Array.isArray(s.byRow[row.id])) s.byRow[row.id] = s.byRow[row.id].filter(function (x) { return x.id !== n.id; });
          saveNotes(s);
          renderList();
        });
        card.appendChild(txt);
        card.appendChild(del);
        list.appendChild(card);
      });
    }
    function doAdd() {
      var v = input.value.trim();
      if (!v) return;
      var s = loadNotes();
      if (!Array.isArray(s.byRow[row.id])) s.byRow[row.id] = [];
      s.byRow[row.id].unshift({ id: 'en' + Date.now() + '-' + Math.random().toString(36).slice(2, 7), t: v, ts: Date.now() });
      saveNotes(s);
      input.value = '';
      renderList();
      input.focus();
    }
    plus.addEventListener('click', doAdd);
    input.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') doAdd(); });
    renderList();
    input.focus();
  }

  // ----- the tab bar -----
  var lastSig = null;
  function renderBar(rows) {
    var sig = rows.map(function (r) { return r.id + '|' + r.label; }).join(';;');
    if (sig === lastSig) return;
    lastSig = sig;
    bar.innerHTML = '';
    rows.forEach(function (r) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = r.label;
      b.addEventListener('click', function () { openPage(r); });
      bar.appendChild(b);
    });
    bar.hidden = rows.length === 0 || !notePage.hidden;
  }

  var loadedData = null;
  function rebuild() { if (loadedData) renderBar(applyEdits(buildRows(loadedData))); }

  fetch('index.json', { cache: 'no-store' })
    .then(function (r) { return r.json(); })
    .then(function (idx) {
      var entries = (idx.exams || idx || []).filter(function (e) { return e && (e.ladder || e.notes) && !/reference-weight\.json$/.test(e.file || ''); });
      var jobs = entries.map(function (e) {
        if (!e.ladder) return Promise.resolve({ entry: e, data: null, notesEntry: true });
        return fetch(e.file, { cache: 'no-store' })
          .then(function (r) { return r.json(); })
          .then(function (data) { return { entry: e, data: data }; })
          .catch(function () { return null; });
      });
      return Promise.all(jobs);
    })
    .then(function (loaded) { loadedData = loaded || []; rebuild(); })
    .catch(function () { loadedData = []; rebuild(); });

  // His logged data syncs in after load; keep the tabs matching it.
  setInterval(function () { if (notePage.hidden) rebuild(); }, 5000);
  window.addEventListener('focus', function () { if (notePage.hidden) rebuild(); });
})();
