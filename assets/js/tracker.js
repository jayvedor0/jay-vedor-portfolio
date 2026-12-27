/* Client & Billing Operations Tracker
   Reads the accounts from the table in the page and turns them into a board. Every
   figure comes from the spreadsheet's own formula:
   Amount needed = MAX(Required - Trust + Outstanding + WIP, 0), less any deposit
   a visitor records here. */
(function () {
  'use strict';
  var S = window.Stage, root = document.querySelector('[data-kanban]'), table = document.querySelector('[data-accounts]');
  if (!S || !root || !table) return;

  var money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  var fmt = function (v) { return money.format(v); };
  var COL = { 'Action Needed': 'action', Attention: 'attention', Good: 'good' };
  var TONE = { action: 'var(--accent)', attention: 'var(--sky)', good: 'var(--mint)', paid: 'var(--mint)' };

  var accounts = Array.prototype.map.call(table.tBodies[0].rows, function (row) {
    var d = row.dataset, a = {
      title: row.querySelector('.client').textContent, matter: row.querySelector('.matter').textContent, next: row.querySelector('[data-label="Next action"]').textContent,
      col: COL[d.status], trust: +d.trust, required: +d.required, open: +d.outstanding + +d.wip, paid: 0
    };
    a.id = a.title.slice(-3);
    if (row.querySelector('[data-needed]').textContent.trim() !== fmt(needed(a))) console.warn('Tracker: amount mismatch for', a.title);
    return a;
  });

  function gap(a) { return Math.max(a.required - a.trust + a.open, 0); }
  function needed(a) { return Math.max(gap(a) - (a.paid || 0), 0); }
  function covered(a) { return S.clamp((a.trust - a.open + (a.paid || 0)) / a.required, 0, 1); }

  var stats = {};
  document.querySelectorAll('[data-stat]').forEach(function (n) { stats[n.dataset.stat] = n; });

  function bar(a) { return '<span class="kc-bar" style="--p:' + covered(a).toFixed(3) + '"><i></i></span>'; }

  var api = S.board(root, {
    columns: [
      { id: 'action', title: 'Action needed', empty: 'Nobody needs action' },
      { id: 'attention', title: 'Attention', empty: 'Nothing to review' },
      { id: 'good', title: 'Good', empty: 'Drop an account here' },
      { id: 'paid', title: 'Replenished', goal: true, empty: 'Drop an account here to record its deposit' }
    ],
    scraps: 18,
    cards: function () { return accounts.map(function (a) { return Object.assign({}, a, { tone: TONE[a.col] }); }); },
    render: function (c) {
      var n = needed(c);
      return '<span class="kc-row"><button type="button" class="kc-open">' + S.esc(c.title) + '</button><span class="kc-pct">' + Math.round(covered(c) * 100) + '%</span></span>' + bar(c) +
        '<span class="kc-foot"><span class="kc-money">' + (n ? '<b>' + fmt(n) + '</b> needed' : '<b>' + fmt(c.paid) + '</b> recorded') + '</span>' + (n ? '<button type="button" class="kc-quick" aria-label="Record a deposit of ' + fmt(n) + ' for ' + S.esc(c.title) + '">Record</button>' : '<span class="kc-stamp">Covered</span>') + '</span>';
    },
    quick: function (c, api) { api.moveTo(c, 'paid'); },
    onMove: function (c, from) {
      if (c.col === 'paid') c.paid = gap(c); else if (from === 'paid') c.paid = 0;
      c.tone = TONE[c.col];
    },
    detail: function (c) {
      var n = needed(c);
      return '<span class="kc-label" style="--tone:' + c.tone + '">' + S.esc(c.matter) + '</span><h2 id="sheet-title">' + S.esc(c.title) + '</h2>' +
        '<dl class="sheet-facts"><div><dt>Trust balance</dt><dd data-bal>' + fmt(c.trust + c.paid) + '</dd></div><div><dt>Required</dt><dd>' + fmt(c.required) + '</dd></div><div><dt>Open billing</dt><dd>' + fmt(c.open) + '</dd></div><div><dt>Needed</dt><dd data-need>' + fmt(n) + '</dd></div></dl>' + bar(c) +
        '<p class="sheet-label">Next action</p><p>' + (n ? S.esc(c.next) : 'Covered. No action required') + '</p>' +
        (n ? '<label class="sheet-label" for="deposit">Try a deposit: <output data-out>$0</output></label><input type="range" id="deposit" min="0" max="' + n + '" value="0" step="any"><button type="button" class="btn btn-primary" data-pay>Record the full ' + fmt(n) + '</button>' : '');
    },
    bind: function (c, sheet, api) {
      var r = sheet.querySelector('#deposit');
      if (!r) return;
      var val = function () { return +r.value; };
      var draw = function () {
        var v = Math.round(val()), t = Object.assign({}, c, { paid: c.paid + v });
        r.style.setProperty('--v', v / r.max);
        r.setAttribute('aria-valuetext', fmt(v));
        sheet.querySelector('[data-pay]').textContent = v && v < r.max ? 'Record ' + fmt(v) : 'Record the full ' + fmt(+r.max);
        sheet.querySelector('[data-out]').textContent = fmt(v);
        sheet.querySelector('[data-bal]').textContent = fmt(t.trust + t.paid);
        sheet.querySelector('[data-need]').textContent = fmt(needed(t));
        sheet.querySelector('.kc-bar').style.setProperty('--p', covered(t));
      };
      r.addEventListener('input', draw);
      draw();
      sheet.querySelector('[data-pay]').addEventListener('click', function () {
        var v = Math.round(val()) || +r.max;
        sheet.close();
        if (v >= needed(c)) { api.moveTo(c, 'paid'); return; }
        c.paid += v;
        api.paint(c); api.refresh();
        S.toast(fmt(v) + ' recorded for ' + c.title + '. ' + fmt(needed(c)) + ' still needed.');
      });
    },
    stats: function (cards) {
      S.tween(stats.needed, cards.reduce(function (s, c) { return s + needed(c); }, 0), fmt);
      S.tween(stats.recorded, cards.reduce(function (s, c) { return s + c.paid; }, 0), fmt);
      S.tween(stats.action, cards.filter(function (c) { return c.col === 'action'; }).length);
      S.tween(stats.clients, cards.length);
    }
  });

  var order = accounts.filter(function (a) { return a.col === 'action'; }).sort(function (a, b) { return needed(b) - needed(a); });
  S.controls(api, root, order.map(function (a, i) {
    return { time: a.title, id: a.id, to: 'paid', say: [
      'Largest gap first. Request sent, ' + fmt(needed(a)) + ' recorded.',
      'Open billing explained in the follow-up. ' + fmt(needed(a)) + ' in.',
      'Replenishment received: ' + fmt(needed(a)) + '.',
      'Request answered the same day. ' + fmt(needed(a)) + ' recorded.',
      'Balance was down to ' + fmt(a.trust) + '. Now it is covered.',
      'Last urgent account is back to its target.'][i] };
  }), { time: 'Done', say: 'No account needs urgent action. The rest are on watch.', fn: function () { S.paper(innerWidth / 2, innerHeight / 2, 60); } });
})();
