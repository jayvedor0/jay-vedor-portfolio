/* Outreach pipeline: reads the leads from the table in the page and turns them into a board. */
(function () {
  'use strict';
  var S = window.Stage, root = document.querySelector('[data-kanban]'), table = document.querySelector('[data-leads]');
  if (!S || !root || !table) return;

  function txt(row, sel) { var n = row.querySelector(sel); return n ? n.textContent.trim() : ''; }
  function tone(s) { return /Webinar/.test(s) ? 'var(--sky)' : /Cold/.test(s) ? 'var(--manila)' : /Email/.test(s) ? 'var(--pink)' : '#d9ccff'; }
  var leads = Array.prototype.map.call(table.tBodies[0].rows, function (r) {
    var g = r.dataset.group, tries = +txt(r, '[data-label="Attempts"]');
    return {
      id: txt(r, '.client').slice(-3), title: txt(r, '.client'), source: txt(r, '.matter'), tone: tone(txt(r, '.matter')),
      col: g === 'progress' ? (tries ? 'contacted' : 'new') : g, tries: tries, last: txt(r, '[data-label="Last touch"]'), next: txt(r, '[data-label="Next step"]')
    };
  });

  var stats = {};
  document.querySelectorAll('[data-stat]').forEach(function (n) { stats[n.dataset.stat] = n; });

  function touch(c) { c.tries += 1; c.last = 'Just now'; }
  function log(c, api) {
    touch(c);
    if (c.tries >= 4) { api.moveTo(c, 'closed'); S.toast(c.title + ' had four attempts and no reply, so it closes.'); return; }
    if (c.col === 'due' || c.col === 'new') api.moveTo(c, 'contacted'); else { api.paint(c); api.refresh(); }
    S.toast('Touch ' + c.tries + ' logged for ' + c.title + '.');
  }

  var api = S.board(root, {
    columns: [
      { id: 'new', title: 'New', empty: 'No new leads' },
      { id: 'due', title: 'Due today', empty: 'Everyone due today is handled' },
      { id: 'contacted', title: 'Contacted', empty: 'Nobody waiting' },
      { id: 'booked', title: 'Booked', goal: true, empty: 'Drop a booked lead here' },
      { id: 'closed', title: 'Closed', empty: 'Nobody closed yet' }
    ],
    scraps: 34,
    cards: function () { return leads.map(function (l) { return Object.assign({}, l); }); },
    render: function (c) {
      var dots = '';
      for (var i = 0; i < 4; i++) dots += '<i' + (i < c.tries ? ' class="on"' : '') + '></i>';
      var open = c.col !== 'booked' && c.col !== 'closed';
      return '<span class="kc-label">' + S.esc(c.source) + '</span><button type="button" class="kc-open">' + S.esc(c.title) + '</button><span class="kc-text">' + S.esc(c.next) + '</span>' +
        '<span class="kc-foot"><span class="kc-dots" role="img" aria-label="' + c.tries + ' of 4 touches">' + dots + '</span>' + (open ? '<button type="button" class="kc-quick" aria-label="Log a touch for ' + S.esc(c.title) + '">Log a touch</button>' : c.col === 'booked' ? '<span class="kc-stamp">Booked</span>' : '') + '</span>';
    },
    quick: log,
    onMove: function (c, from) {
      if (c.col === 'booked') c.next = 'Send confirmation and intake form';
      else if (c.col === 'closed') c.next = 'Archive; add to next newsletter list';
      else if (c.col === 'contacted' && from !== 'booked') c.next = c.tries > 2 ? 'Final call and closing email' : 'Second call and a text in two days';
    },
    detail: function (c) {
      return '<span class="kc-label" style="--tone:' + c.tone + '">' + S.esc(c.source) + '</span><h2 id="sheet-title">' + S.esc(c.title) + '</h2><dl class="sheet-facts"><div><dt>Touches</dt><dd>' + c.tries + ' of 4</dd></div><div><dt>Last touch</dt><dd>' + S.esc(c.last) + '</dd></div></dl><p class="sheet-label">Next step</p><p>' + S.esc(c.next) + '</p>' +
        (c.col !== 'booked' && c.col !== 'closed' ? '<button type="button" class="btn btn-primary" data-log>Log a touch</button>' : '');
    },
    bind: function (c, sheet, api) {
      var b = sheet.querySelector('[data-log]');
      if (b) b.addEventListener('click', function () { sheet.close(); log(c, api); });
    },
    stats: function (cards) {
      var n = function (k) { return cards.filter(function (c) { return c.col === k; }).length; };
      S.tween(stats.due, n('due'));
      S.tween(stats.booked, n('booked'));
      S.tween(stats.active, cards.length - n('closed'));
      S.tween(stats.touches, cards.reduce(function (s, c) { return s + c.tries; }, 0));
    }
  });

  S.controls(api, root, [
    { time: 'Lead 014', id: '014', to: 'booked', act: touch, say: 'Called about availability. They took a consultation.' },
    { time: 'Lead 003', id: '003', to: 'contacted', act: touch, say: 'Missed the webinar. Called, then sent the replay link.' },
    { time: 'Lead 007', id: '007', to: 'contacted', act: touch, say: 'Second call, then a text reminder.' },
    { time: 'Lead 021', id: '021', to: 'booked', act: touch, say: 'Offered two time slots by text. Booked one.' },
    { time: 'Lead 018', id: '018', to: 'contacted', act: touch, say: 'Follow-up email sent with the booking link.' },
    { time: 'Lead 011', id: '011', to: 'closed', act: touch, say: 'Fourth attempt, no reply. Closed instead of chased forever.' },
    { time: 'Lead 016', id: '016', to: 'contacted', act: touch, say: 'New lead qualified and called the same day.' }
  ], { time: 'Done', say: 'Everyone due today has been handled. Two more consultations booked.', fn: function () { S.paper(innerWidth / 2, innerHeight / 2, 60); } });
})();
