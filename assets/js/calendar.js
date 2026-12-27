/* Executive calendar: a week that starts with three problems. Drag to fix them, or
   watch it get fixed. Also builds the inbox board and the template copy buttons. */
(function () {
  'use strict';
  Array.prototype.forEach.call(document.querySelectorAll('[data-copy]'), function (btn) {
    btn.addEventListener('click', function () {
      var src = document.getElementById(btn.getAttribute('data-copy'));
      if (!src || !navigator.clipboard) return;
      navigator.clipboard.writeText(src.textContent.trim()).then(function () {
        var label = btn.textContent;
        btn.textContent = 'Copied';
        setTimeout(function () { btn.textContent = label; }, 1500);
      }).catch(function () {});
    });
  });

  var S = window.Stage, root = document.querySelector('[data-week]');
  if (!S || !root) return;

  var DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], START = 8 * 60, ROWS = 40;
  // day, start (minutes), length, kind, title, id (only the ones with a story)
  var data = [
    [0, 540, 60, 'focus', 'Focus block'], [2, 540, 60, 'focus', 'Focus block'], [4, 540, 60, 'focus', 'Focus block'],
    [0, 660, 30, 'internal', 'Team stand-up'], [1, 660, 30, 'internal', 'Team stand-up'], [2, 660, 30, 'internal', 'Team stand-up'], [3, 660, 30, 'internal', 'Team stand-up'], [4, 660, 30, 'internal', 'Team stand-up'],
    [0, 780, 60, 'external', 'Client consultation'], [0, 900, 30, 'external', 'Vendor call'],
    [1, 600, 60, 'internal', 'Board prep'], [1, 840, 60, 'external', 'Client consultation'], [1, 960, 30, 'internal', '1:1 with ops'],
    [2, 720, 60, 'external', 'Lunch with partner'], [2, 900, 60, 'external', 'Hiring interview'],
    [3, 780, 90, 'internal', 'Strategy session'],
    [4, 840, 30, 'internal', 'Weekly review'], [4, 960, 30, 'internal', 'End-of-week handoff'],
    [1, 840, 45, 'external', 'Vendor demo', 'demo'], [2, 540, 45, 'external', 'Partner call', 'partner'], [3, 900, 45, 'external', 'Interview', 'interview']
  ];
  var KIND = { focus: 'Focus block', internal: 'Internal', external: 'External' };

  function clock(m) { m = (m + 1440) % 1440; var h = Math.floor(m / 60), n = m % 60; return (h % 12 || 12) + (n ? ':' + (n < 10 ? '0' : '') + n : '') + (h < 12 ? ' AM' : ' PM'); }
  function et(e) { return clock(e.at) + ' to ' + clock(e.at + e.len) + ' ET'; }
  function pht(e) { return clock(e.at + 720) + ' to ' + clock(e.at + e.len + 720) + ' PHT'; }

  // Build the week
  var html = '<div class="wk-scroll"><div class="wk"><div class="wk-times"><div class="wk-head"><span>ET</span><span>PHT</span></div><div class="wk-body">';
  for (var h = 0; h < 10; h++) html += '<div class="wk-hour"><b>' + clock(START + h * 60) + '</b><span>' + clock(START + h * 60 + 720) + '</span></div>';
  html += '</div></div>';
  DAYS.forEach(function (d) { html += '<section class="wk-day" aria-label="' + d + '"><h3 class="wk-head">' + d.slice(0, 3) + '<span>' + d.slice(3) + '</span></h3><div class="wk-body"></div></section>'; });
  root.innerHTML = html + '</div></div>';
  var scroller = root.querySelector('.wk-scroll'), bodies = Array.prototype.slice.call(root.querySelectorAll('.wk-day .wk-body'));
  var slot = S.el('<div class="wk-slot" aria-hidden="true"><b></b><span></span></div>');
  var events = [], held = null, cleared = false;
  var stats = {};
  document.querySelectorAll('[data-stat]').forEach(function (n) { stats[n.dataset.stat] = n; });

  function hit(a, b) { return a !== b && a.day === b.day && a.at < b.at + b.len && b.at < a.at + a.len; }
  function problems() {
    var out = [];
    events.forEach(function (a, i) {
      events.forEach(function (b, j) { if (j > i && hit(a, b)) out.push([a, b]); });
      if (a.id === 'interview' && a.day === 3) out.push([a]);
    });
    return out;
  }
  function refuse(e, day, at) {
    var t = { day: day, at: at, len: e.len };
    if (e.kind !== 'focus' && events.some(function (f) { return f.kind === 'focus' && f !== e && hit(t, f); })) return '9 to 10 AM is a focus block, so it stays protected. Try 10 AM.';
    if (e.kind === 'external' && (at < 600 || at + e.len > 1020)) return 'External meetings go between 10 AM and 5 PM ET.';
    if (e.id === 'interview' && day === 3) return 'The candidate can’t make Thursday. Any other day works.';
    return '';
  }
  function place(e) {
    e.el.style.setProperty('--at', (e.at - START) / 15);
    e.el.style.setProperty('--len', e.len / 15);
  }
  function draw() {
    var bad = problems(), flat = [].concat.apply([], bad);
    events.forEach(function (e) {
      var mates = events.filter(function (o) { return o === e || hit(o, e); }), wrong = flat.indexOf(e) > -1;
      if (e.el.parentNode !== bodies[e.day]) bodies[e.day].appendChild(e.el);
      place(e);
      e.el.style.setProperty('--w', mates.length);
      e.el.style.setProperty('--i', mates.indexOf(e));
      e.el.classList.toggle('is-short', e.len < 45);
      e.el.classList.toggle('is-tight', mates.length > 1);
      e.el.classList.toggle('is-bad', wrong && e.kind !== 'focus');
      e.el.setAttribute('aria-label', e.title + ', ' + DAYS[e.day] + ', ' + et(e) + (wrong ? ', conflict' : ''));
    });
    S.tween(stats.conflicts, bad.length);
    S.tween(stats.meetings, events.filter(function (e) { return e.kind !== 'focus'; }).length);
    document.querySelectorAll('[data-fix]').forEach(function (n) {
      var e = events.find(function (x) { return x.id === n.dataset.fix; });
      n.classList.toggle('is-fixed', flat.indexOf(e) < 0);
    });
    document.querySelector('.stage').classList.toggle('is-clear', !bad.length);
    if (!bad.length && !cleared) { cleared = true; S.toast('Week sorted. No conflicts left.'); S.paper(innerWidth / 2, innerHeight / 2, 60); }
    if (bad.length) cleared = false;
  }
  function shake(e) { if (!S.reduce) e.el.animate([0, -7, 7, -5, 5, 0].map(function (x) { return { transform: 'translateX(' + x + 'px)' }; }), { duration: 340 }); }

  function commit(e, day, at) {
    if (e.day === day && e.at === at) return true;
    var no = refuse(e, day, at);
    if (no) { S.toast(no); shake(e); return false; }
    var before = e.el.getBoundingClientRect(), focus = document.activeElement === e.el;
    e.day = day; e.at = at;
    draw();
    if (focus) e.el.focus({ preventScroll: true });
    var clash = events.filter(function (o) { return hit(o, e); })[0];
    S.announce(e.title + ' moved to ' + DAYS[day] + ', ' + et(e) + (clash ? '. It now overlaps ' + clash.title : ''));
    if (clash) S.toast(e.title + ' now overlaps ' + clash.title + '.');
    return before;
  }

  function reset() {
    S.stop();
    events.forEach(function (e) { e.el.remove(); });
    cleared = false;
    events = data.map(function (d, i) {
      var e = { day: d[0], at: d[1], len: d[2], kind: d[3], title: d[4], id: d[5] };
      e.el = S.el('<button type="button" class="ev ev--' + e.kind + '"><strong>' + e.title + '</strong><span class="ev-time"></span></button>');
      e.el._e = e;
      bodies[e.day].appendChild(e.el);
      if (!S.reduce) e.el.animate([{ opacity: 0, transform: 'translateY(-26px) rotate(' + (i % 2 ? 3 : -3) + 'deg)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 80 + i * 26, easing: 'cubic-bezier(0.2,0.9,0.25,1)', fill: 'backwards' });
      return e;
    });
    draw();
    times();
  }
  function times() { events.forEach(function (e) { e.el.querySelector('.ev-time').textContent = clock(e.at) + ' to ' + clock(e.at + e.len); }); }

  // Dragging: the copy follows the hand, the outline snaps to quarter hours
  function start(node, x, y) {
    var e = node._e, r = node.getBoundingClientRect();
    held = { e: e, oy: y - r.top, copy: S.lift(node, x, y), day: e.day, at: e.at };
    node.classList.add('is-ghost');
    held.copy.onframe = function () { if (held) { if (!held.auto) S.edge(scroller, held.copy.x, held.copy.y); track(held.copy.x, held.copy.y); } };
  }
  function track(x, y) {
    var day = 0, d = 1e9;
    bodies.forEach(function (b, i) { var r = b.getBoundingClientRect(), k = Math.abs(x - (r.left + r.width / 2)); if (k < d) { d = k; day = i; } });
    var r = bodies[day].getBoundingClientRect(), q = Math.round((y - held.oy - r.top) / (r.height / ROWS));
    held.day = day;
    held.at = START + S.clamp(q, 0, ROWS - held.e.len / 15) * 15;
    var t = { at: held.at, len: held.e.len };
    if (slot.parentNode !== bodies[day]) bodies[day].appendChild(slot);
    slot.style.setProperty('--at', (held.at - START) / 15);
    slot.style.setProperty('--len', held.e.len / 15);
    slot.classList.toggle('is-no', !!refuse(held.e, day, held.at));
    held.copy.node.querySelector('.ev-time').textContent = clock(t.at) + ' ET, ' + clock(t.at + 720) + ' PHT';
    slot.children[0].textContent = clock(t.at) + ' ET';
    slot.children[1].textContent = clock(t.at + 720) + ' PHT';
  }
  function end(cancel) {
    var g = held, e = g.e;
    held = null;
    g.copy.onframe = null;
    slot.remove();
    if (!cancel) { commit(e, g.day, g.at); times(); }
    return g.copy.land(e.el.getBoundingClientRect()).then(function () { e.el.classList.remove('is-ghost'); });
  }
  S.draggable(root, {
    pick: function (t) {
      var n = t.closest('.ev');
      return !n || S.busy() || n._e.kind === 'focus' ? null : n;
    },
    start: start,
    move: function (x, y) { if (held) held.copy.move(x, y); },
    end: end
  });

  // Click a meeting: details and the next open times
  function openTimes(e) {
    var out = [];
    for (var n = 0; n < 5 && out.length < 3; n++) {
      var day = (e.day + n) % 5;
      for (var at = 600; at + e.len <= 1020; at += 30) {
        var t = { day: day, at: at, len: e.len };
        if (refuse(e, day, at) || (day === e.day && at === e.at) || events.some(function (o) { return o !== e && hit(t, o); })) continue;
        out.push(t);
        break;
      }
    }
    return out;
  }
  root.addEventListener('click', function (ev) {
    var n = ev.target.closest('.ev');
    if (!n || S.busy()) return;
    var e = n._e;
    if (e.kind === 'focus') { shake(e); S.toast('Focus blocks are protected. Meetings work around them.'); return; }
    var free = openTimes(e), note = e.id === 'interview' && e.day === 3 ? '<p>The candidate wrote that they can’t make Thursday.</p>' : '';
    S.sheet('<span class="kc-label" style="--tone:' + (e.kind === 'external' ? 'var(--sky)' : 'var(--mint)') + '">' + KIND[e.kind] + '</span><h2 id="sheet-title">' + e.title + '</h2>' + note +
      '<dl class="sheet-facts"><div><dt>' + DAYS[e.day] + ', Eastern</dt><dd>' + clock(e.at) + '</dd></div><div><dt>Philippines</dt><dd>' + clock(e.at + 720) + '</dd></div><div><dt>Length</dt><dd>' + e.len + ' min</dd></div></dl><p class="sheet-label">Next open times</p><div class="sheet-move">' +
      free.map(function (t, i) { return '<button type="button" data-n="' + i + '">' + DAYS[t.day].slice(0, 3) + ', ' + clock(t.at) + '</button>'; }).join('') + '</div>', function (s) {
      s.querySelectorAll('[data-n]').forEach(function (b) { b.addEventListener('click', function () { s.close(); slide(e, free[+b.dataset.n].day, free[+b.dataset.n].at); }); });
    });
  });
  function slide(e, day, at) {
    var a = commit(e, day, at);
    times();
    if (!a || a === true || S.reduce) return;
    var b = e.el.getBoundingClientRect();
    e.el.animate([{ transform: 'translate(' + (a.left - b.left) + 'px,' + (a.top - b.top) + 'px)', zIndex: 9 }, { transform: 'none', zIndex: 9 }], { duration: 420, easing: 'cubic-bezier(0.2,0.8,0.2,1)' });
  }
  root.addEventListener('keydown', function (ev) {
    var n = ev.target.closest('.ev'), k = { ArrowUp: [0, -15], ArrowDown: [0, 15], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[ev.key];
    if (!n || !k || n._e.kind === 'focus') return;
    ev.preventDefault();
    var e = n._e, day = e.day + k[0], at = e.at + k[1];
    if (day < 0 || day > 4 || at < START || at + e.len > START + ROWS * 15) return;
    slide(e, day, at);
  });

  // The show
  function perform(s, run) {
    var e = events.find(function (x) { return x.id === s.id; }), c = S.cursor();
    if (S.reduce) { slide(e, s.day, s.at); return; }
    var side = function (node) {
      var r = node.getBoundingClientRect(), b = scroller.getBoundingClientRect();
      if (r.left >= b.left && r.right <= b.right) return Promise.resolve();
      return S.sideways(scroller, r.left - b.left - 60);
    };
    return S.inView(e.el).then(function () { return side(e.el); }).then(function () {
      var r = e.el.getBoundingClientRect();
      return S.glide(r.left + r.width * 0.6, r.top + r.height / 2, 560);
    }).then(function () {
      if (run.stop) return;
      c.classList.add('is-grab');
      start(e.el, c._x, c._y);
      held.auto = true;
      return S.wait(180).then(function () { return side(bodies[s.day]); }).then(function () {
        var b = bodies[s.day].getBoundingClientRect(), y = b.top + (s.at - START) / 15 * (b.height / ROWS) + held.oy;
        return S.glide(b.left + b.width * 0.6, y, 950, function (x, yy) { if (held) held.copy.move(x, yy); }).then(function () { if (held) held.copy.move(b.left + b.width * 0.6, y); return S.wait(260); });
      }).then(function () { c.classList.remove('is-grab'); return end(run.stop); });
    });
  }
  var watch = document.querySelector('[data-watch]');
  document.querySelector('[data-reset]').addEventListener('click', reset);
  watch.addEventListener('click', function () {
    if (S.busy()) { S.stop(); return; }
    reset();
    S.wait(S.reduce ? 0 : 1100).then(function () { return S.inView(root.querySelector('.wk-head')); }).then(function () {
      S.show(root, watch, [
        { time: 'Tuesday', id: 'demo', day: 3, at: 600, hold: 1300, say: 'Vendor demo landed on a client meeting. The client stays, the demo moves to Thursday.' },
        { time: 'Wednesday', id: 'partner', day: 2, at: 600, hold: 1300, say: 'Partner call is inside a focus block. I offered 10 AM instead.' },
        { time: 'Thursday', id: 'interview', day: 4, at: 690, hold: 1300, say: 'Candidate can’t make Thursday. Friday after stand-up works.' }
      ], perform, { time: 'Done', say: 'Three conflicts, three new invites, focus time untouched.' });
    });
  });
  reset();

  /* Inbox board, read from the table in the page */
  var inbox = document.querySelector('[data-kanban]'), table = document.querySelector('[data-mail]');
  if (!inbox || !table) return;
  var TONE = { urgent: 'var(--accent)', delegate: 'var(--manila)', waiting: 'var(--pink)', filed: 'var(--mint)' };
  var mail = Array.prototype.map.call(table.tBodies[0].rows, function (r, i) {
    return { id: 'm' + i, col: r.dataset.group, title: r.querySelector('.client').textContent, from: r.querySelector('.matter').textContent, when: r.querySelector('[data-label="Received"]').textContent, text: r.querySelector('[data-label="Action taken"]').textContent };
  });
  S.board(inbox, {
    columns: [
      { id: 'urgent', title: 'Reply today', empty: 'All replies sent' },
      { id: 'delegate', title: 'Delegated', empty: 'Nothing handed over' },
      { id: 'waiting', title: 'Waiting', empty: 'Nobody owes a reply' },
      { id: 'filed', title: 'Filed', goal: true, empty: 'Drop an email here to file it' }
    ],
    scraps: 12,
    cards: function () { return mail.map(function (m) { return Object.assign({ tone: TONE[m.col] }, m); }); },
    render: function (c) {
      return '<span class="kc-row"><span class="kc-label">' + S.esc(c.from) + '</span><span class="kc-when">' + S.esc(c.when) + '</span></span><button type="button" class="kc-open">' + S.esc(c.title) + '</button><span class="kc-text">' + S.esc(c.text) + '</span>' +
        (c.col === 'filed' ? '' : '<span class="kc-foot"><span></span><button type="button" class="kc-quick" aria-label="File: ' + S.esc(c.title) + '">File it</button></span>');
    },
    quick: function (c, api) { api.moveTo(c, 'filed'); },
    onMove: function (c) { c.tone = TONE[c.col]; },
    detail: function (c) { return '<span class="kc-label" style="--tone:' + c.tone + '">' + S.esc(c.from) + '</span><h2 id="sheet-title">' + S.esc(c.title) + '</h2><p>' + S.esc(c.text) + '</p><p class="kc-when">Received: ' + S.esc(c.when) + '</p>'; }
  });
})();
