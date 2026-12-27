/* Executive workspace: Monday as a board. Fictional tasks. */
(function () {
  'use strict';
  var S = window.Stage, root = document.querySelector('[data-kanban]');
  if (!S || !root) return;

  var TONE = { High: 'var(--accent)', Medium: 'var(--manila)', Routine: 'var(--sky)' };
  var data = [
    ['billing', 'inbox', 'High', 'Client follow-up about a billing question', 'Needs a response before 11:00. Draft the reply and confirm the account notes.', ['Read the whole thread', 'Check the account notes', 'Draft the reply']],
    ['reschedule', 'inbox', 'Medium', 'Founder needs a consultation rescheduled', 'Two calendar conflicts. Propose alternate slots and protect the focus block.', ['Find two open times', 'Send both options', 'Update the invite']],
    ['update', 'inbox', 'Medium', 'Team weekly update', 'Collect status notes and prepare the Monday summary.', ['Collect the status notes', 'Write the summary']],
    ['overnight', 'today', 'High', 'Review overnight inbox', 'Triage urgent items and flag them.', ['Flag what is urgent', 'File the rest']],
    ['followups', 'today', 'Medium', 'Confirm client follow-ups', 'Update CRM notes and next-contact dates.', ['Update the CRM notes', 'Set the next-contact dates']],
    ['brief', 'today', 'Medium', 'Prepare leadership brief', 'Pull blockers, decisions, and items needing approval.', ['List the blockers', 'List what needs approval']],
    ['handoff', 'today', 'Routine', 'End-of-day handoff', 'Record completed work and open loops.', ['Write down what is done', 'Write down what is open']],
    ['newsletter', 'waiting', 'Routine', 'Newsletter draft', 'Sent for approval. Goes out once it is signed off.', ['Send the draft', 'Get the sign-off']],
    ['quote', 'waiting', 'Routine', 'Vendor quote', 'Requested on Friday. Nudge on Wednesday if there is no reply.', ['Request the quote', 'Compare the prices']]
  ];

  var stats = {};
  document.querySelectorAll('[data-stat]').forEach(function (n) { stats[n.dataset.stat] = n; });
  var fill = document.querySelector('[data-day]');

  var api = S.board(root, {
    columns: [
      { id: 'inbox', title: 'Inbox', empty: 'Inbox zero' },
      { id: 'today', title: 'Today', empty: 'Nothing left for today' },
      { id: 'waiting', title: 'Waiting on others', empty: 'Nobody owes a reply' },
      { id: 'done', title: 'Done', goal: true, empty: 'Drop finished work here' }
    ],
    scraps: 14,
    cards: function () {
      return data.map(function (d) { return { id: d[0], col: d[1], level: d[2], tone: TONE[d[2]], title: d[3], text: d[4], list: d[5].map(function (t) { return { t: t, on: false }; }) }; });
    },
    render: function (c) {
      var on = c.list.filter(function (i) { return i.on; }).length;
      return '<span class="kc-label">' + c.level + '</span><button type="button" class="kc-open">' + S.esc(c.title) + '</button><span class="kc-text">' + S.esc(c.text) + '</span>' +
        '<span class="kc-foot"><span class="kc-steps">' + on + ' of ' + c.list.length + ' steps</span>' + (c.col === 'done' ? '<span class="kc-stamp">Done</span>' : '<button type="button" class="kc-quick" aria-label="Mark done: ' + S.esc(c.title) + '">Mark done</button>') + '</span>';
    },
    quick: function (c, api) { api.moveTo(c, 'done'); },
    onMove: function (c, from) {
      if (c.col === 'done') c.list.forEach(function (i) { i.on = true; });
      else if (from === 'done') c.list.forEach(function (i) { i.on = false; });
    },
    detail: function (c) {
      return '<span class="kc-label" style="--tone:' + c.tone + '">' + c.level + '</span><h2 id="sheet-title">' + S.esc(c.title) + '</h2><p>' + S.esc(c.text) + '</p><p class="sheet-label">Steps</p><ul class="sheet-steps">' +
        c.list.map(function (i, n) { return '<li><label><input type="checkbox" data-i="' + n + '"' + (i.on ? ' checked' : '') + '><span>' + S.esc(i.t) + '</span></label></li>'; }).join('') + '</ul>';
    },
    bind: function (c, sheet, api) {
      sheet.querySelectorAll('[data-i]').forEach(function (b) { b.addEventListener('change', function () { c.list[+b.dataset.i].on = b.checked; api.paint(c); }); });
    },
    stats: function (cards) {
      var n = function (f) { return cards.filter(f).length; }, done = n(function (c) { return c.col === 'done'; });
      S.tween(stats.open, cards.length - done);
      S.tween(stats.high, n(function (c) { return c.level === 'High' && c.col !== 'done'; }));
      S.tween(stats.waiting, n(function (c) { return c.col === 'waiting'; }));
      S.tween(stats.done, done);
      if (fill) fill.style.setProperty('--done', done / cards.length);
    }
  });

  S.controls(api, root, [
    { time: '8:10 AM', id: 'overnight', to: 'done', say: 'Overnight inbox sorted. Three emails need a person.' },
    { time: '8:40 AM', id: 'billing', to: 'today', say: 'The billing question goes first. It needs a reply before 11:00.' },
    { time: '9:30 AM', id: 'reschedule', to: 'waiting', say: 'Two new times offered. The focus block stays protected.' },
    { time: '10:20 AM', id: 'billing', to: 'done', say: 'Reply sent and the account notes are updated.' },
    { time: '11:15 AM', id: 'followups', to: 'done', say: 'CRM notes and next-contact dates are current.' },
    { time: '1:30 PM', id: 'reschedule', to: 'done', say: 'They picked a time. Invite updated.' },
    { time: '2:10 PM', id: 'newsletter', to: 'done', say: 'Newsletter approved and scheduled.' },
    { time: '2:45 PM', id: 'update', to: 'done', say: 'Status notes collected, summary written.' },
    { time: '3:40 PM', id: 'brief', to: 'done', say: 'Leadership brief is ready to read.' },
    { time: '4:50 PM', id: 'handoff', to: 'done', say: 'Handoff written, so tomorrow starts clear.' }
  ], { time: '5:00 PM', say: 'One vendor quote still open, with a nudge set for Wednesday.', fn: function () { S.paper(innerWidth / 2, innerHeight / 2, 60); } });
})();
