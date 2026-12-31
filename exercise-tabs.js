// Exercise tabs (Damoni, Dec 30, 2026, v2): Page 1 of the Workout
// Environment is blank except for this tab bar at the top. One tab
// per exercise name from his Workout Progress list — the same rows
// pending.js used to render (same index entries, same data files,
// same localStorage keys, same pending rule: a ladder group shows
// while it has an undated next step; a notes list shows when never
// added to, plus each note item that has progress). His front-page
// edit layer ('pendingEdits') is honored for names he renamed, rows
// he removed, and his saved order. Each tab is a link to that
// exercise's own page on the Workout site: ladder.html?ladder=<file>
// for ladder lists, notes.html?notes=<file> for note lists — the
// same "Open list" addresses workout-topics.js uses. His own added
// texts ('+ Add a text') have no page on the Workout site, so they
// get no tab. This file only reads his data; it never writes it.
(function () {
  var page1 = document.getElementById('pamphlet-page-1');
  if (!page1) return;
  var WORKOUT = 'https://damonigraham427-ship-it.github.io/workout/';

  var st = document.createElement('style');
  st.textContent =
    '#exercise-tabs{display:flex;flex-wrap:wrap;gap:0.25rem;justify-content:center;margin:0 0 1rem}' +
    '#exercise-tabs a{font-size:0.6rem;line-height:1.15;font-weight:700;padding:0.25rem 0.4rem;background:#fff;border:1.5px solid #1e3a8a;border-radius:6px;color:#1e3a8a;text-decoration:none;text-align:center}';
  document.head.appendChild(st);

  var bar = document.createElement('div');
  bar.id = 'exercise-tabs';
  page1.appendChild(bar);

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

  // Same grouping as the old Workout Progress list.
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
          rows.push({ id: 'N|' + e.file, label: shortTitle(e), group: groupOf(e), href: WORKOUT + 'notes.html?notes=' + encodeURIComponent(e.file) });
        }
        latestProgress(e.file).forEach(function (lp) {
          rows.push({ id: 'P|' + e.file + '|' + lp.text, label: lp.text, group: groupOf(e), href: WORKOUT + 'notes.html?notes=' + encodeURIComponent(e.file) });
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
        rows.push({ id: 'L|' + e.file + '|' + g.name, label: label, group: groupFor(e, g.name), href: WORKOUT + 'ladder.html?ladder=' + encodeURIComponent(e.file) });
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
      return { id: r.id, label: renames[r.id] || r.label, group: r.group, href: r.href, seq: i };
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

  var lastSig = null;
  function render(rows) {
    var sig = rows.map(function (r) { return r.id + '|' + r.label + '|' + r.href; }).join(';;');
    if (sig === lastSig) return;
    lastSig = sig;
    bar.innerHTML = '';
    rows.forEach(function (r) {
      var a = document.createElement('a');
      a.href = r.href;
      a.textContent = r.label;
      bar.appendChild(a);
    });
    bar.hidden = rows.length === 0;
  }

  var loadedData = null;
  function rebuild() { if (loadedData) render(applyEdits(buildRows(loadedData))); }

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
  setInterval(rebuild, 5000);
  window.addEventListener('focus', rebuild);
})();
