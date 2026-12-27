/* Client & Billing Operations Tracker: a desk of replenishment requests.
   Each account is an invoice worked with rubber stamps, in the order the job runs:
   invoice, follow-up, call on the third attempt, then the attorney's decision
   (billing hold or a deadline). Accounts come from the table in the page and
   Amount needed = MAX(Required - Trust + Outstanding + WIP, 0), as in the spreadsheet. */
(function () {
  'use strict';
  var S = window.Stage, root = document.querySelector('[data-bench]'), table = document.querySelector('[data-accounts]');
  if (!S || !root || !table) return;

  var money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  var fmt = function (v) { return money.format(v); };
  var COL = { 'Action Needed': 'action', Attention: 'attention', Good: 'good' };
  // label on the tool, ink on the paper, tool colour, ink colour, place on the paper, turn
  var STAMPS = {
    sent: ['Invoice', 'Invoice sent', 'var(--sky)', '#1f4fd8', 25, 75, -7],
    chase: ['Follow-up', 'Followed up', 'var(--manila)', '#8a5300', 72, 79, 5],
    call: ['Call', 'Called', 'var(--pink)', '#a3195b', 34, 90, -4],
    hold: ['Billing hold', 'Billing hold', 'var(--accent)', '#c22a10', 50, 45, -12],
    due: ['Deadline', 'Deadline Fri', '#d9ccff', '#4b2fa8', 50, 45, -10],
    paid: ['Paid', 'Paid', 'var(--mint)', '#1d6f45', 52, 42, -14]
  };
  var TRIES = ['sent', 'chase', 'call'];

  var start = Array.prototype.map.call(table.tBodies[0].rows, function (row) {
    var d = row.dataset, a = {
      title: row.querySelector('.client').textContent, matter: row.querySelector('.matter').textContent, next: row.querySelector('[data-label="Next action"]').textContent,
      col: COL[d.status], trust: +d.trust, required: +d.required, open: +d.outstanding + +d.wip, end: '', inks: []
    };
    a.id = a.title.slice(-3);
    a.need = Math.max(a.required - a.trust + a.open, 0);
    if (row.querySelector('[data-needed]').textContent.trim() !== fmt(a.need)) console.warn('Tracker: amount mismatch for', a.title);
    // The next action in the sheet says how far each request already is
    a.tries = /Escalate/.test(a.next) ? 3 : /billing follow-up/.test(a.next) ? 1 : 0;
    TRIES.slice(0, a.tries).forEach(function (k) { a.inks.push(ink(k)); });
    return a;
  });
  function ink(k, x, y) { var s = STAMPS[k]; return { kind: k, x: x === undefined ? s[4] : x, y: y === undefined ? s[5] : y, r: s[6] }; }

  var accounts, now, busy = false;
  var stats = {};
  document.querySelectorAll('[data-stat]').forEach(function (n) { stats[n.dataset.stat] = n; });

  root.innerHTML = '<svg width="0" height="0" aria-hidden="true" style="position:absolute"><filter id="ink-edge"><feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="2.6"/></filter></svg>' +
    '<div class="rack" role="group" aria-label="Accounts, most urgent first"></div>' +
    '<div class="bench-main"><div class="paper-spot"><article class="paper" aria-live="off"></article></div>' +
    '<div class="tools" role="group" aria-label="Stamps">' + Object.keys(STAMPS).map(function (k) { return '<button type="button" class="tool" data-kind="' + k + '" style="--c:' + STAMPS[k][2] + '"><span class="tool-grip"></span><span class="tool-base">' + STAMPS[k][0] + '</span></button>'; }).join('') + '</div>' +
    '<div class="brief"></div></div>';
  var rack = root.querySelector('.rack'), paper = root.querySelector('.paper'), brief = root.querySelector('.brief'), main = root.querySelector('.bench-main'), tools = {};
  root.querySelectorAll('.tool').forEach(function (n) { tools[n.dataset.kind] = n; });

  function first() { return accounts.filter(function (a) { return a.col === 'action' && !a.end; })[0]; }

  // Why a stamp cannot be used yet, or '' when it can
  function why(k, a) {
    if (a.end === 'paid') return a.title + ' has already paid.';
    var i = TRIES.indexOf(k);
    if (i >= 0) {
      if (a.end) return 'The attorney has already decided on this one.';
      if (i < a.tries) return ['The invoice is already out.', 'The follow-up is already sent.', 'The call is already made.'][i];
      if (i > a.tries) return a.tries ? 'The call is the third attempt. Follow up first.' : 'Send the invoice first.';
      return '';
    }
    if (k === 'paid') return a.tries ? '' : 'Send the invoice first.';
    if (a.tries < 3) return 'That decision comes after three attempts.';
    return a.end === k ? 'That is already decided.' : '';
  }

  function mini(a) {
    var n = a.node, tag = { paid: 'Paid', hold: 'On hold', due: 'Due Fri' }[a.end], dots = '';
    for (var i = 0; i < 3; i++) dots += '<i' + (i < a.tries ? ' class="on"' : '') + '></i>';
    n.dataset.state = a.end || a.col;
    n.setAttribute('aria-pressed', a === now);
    n.setAttribute('aria-label', a.title + ', ' + fmt(a.need) + ', ' + (tag || a.tries + ' of 3 attempts made'));
    n.innerHTML = '<b>' + a.id + '</b><span>' + (tag || fmt(a.need)) + '</span><em>' + dots + '</em>';
  }
  function inkNode(m) {
    var s = STAMPS[m.kind], big = TRIES.indexOf(m.kind) < 0;
    return S.el('<span class="ink' + (big ? ' ink--big' : '') + '" style="--i:' + s[3] + ';left:' + m.x + '%;top:' + m.y + '%;--r:' + m.r + 'deg">' + s[1] + '</span>');
  }
  function sheet(a, slide) {
    paper.innerHTML = '<header><p>Trust replenishment request</p><h2>' + S.esc(a.title) + '</h2><p>' + S.esc(a.matter) + '</p></header>' +
      '<dl><div><dt>Required trust</dt><dd>' + fmt(a.required) + '</dd></div><div><dt>Trust balance</dt><dd>' + fmt(a.trust) + '</dd></div><div><dt>Open billing</dt><dd>' + fmt(a.open) + '</dd></div><div class="paper-due"><dt>Amount due</dt><dd>' + fmt(a.need) + '</dd></div></dl>';
    a.inks.forEach(function (m) { paper.appendChild(inkNode(m)); });
    if (slide && !S.reduce) paper.animate([{ transform: 'translate(-26px,46px) rotate(-7deg)', opacity: 0 }, { transform: 'rotate(-1.2deg)', opacity: 1 }], { duration: 340, easing: 'cubic-bezier(0.2,0.8,0.2,1)' });
  }
  function talk(a) {
    var amt = fmt(a.need), step = a.end && a.end !== 'paid' ? 3 : a.tries, h, p, note = '';
    if (a.end === 'paid') { h = 'Paid'; p = 'The ' + amt + ' is in. After open billing, the trust account is back to ' + fmt(a.required) + '.'; }
    else if (a.end === 'hold') { h = 'On billing hold'; p = 'The attorney chose a billing hold. I confirm it to the client in writing and keep watching for the ' + amt + '.'; }
    else if (a.end === 'due') { h = 'Deadline set for Friday'; p = 'The attorney gave the client until Friday. I confirm the date in writing and check for the ' + amt + ' that day.'; }
    else if (a.tries === 3) { h = 'Three attempts, no payment'; p = 'I bring the history to the attorney, who decides: a billing hold, or a set deadline.'; }
    else if (!a.tries && a.col !== 'action') { h = a.col === 'good' ? 'No request due yet' : 'On watch'; p = 'Next action: ' + a.next + '.'; }
    else {
      h = ['First attempt: send the invoice', 'Second attempt: follow up', 'Third attempt: call'][a.tries];
      note = ['Your trust balance is ' + fmt(a.trust) + ', and the required balance is ' + fmt(a.required) + '. The attached invoice for ' + amt + ' brings it back up' + (a.open ? ', including ' + fmt(a.open) + ' of open billing' : '') + '.',
        'I am following up on the invoice for ' + amt + '. When can we expect it, and do you have any questions about it?',
        'I am calling about the ' + amt + ' invoice and my follow-up. Is anything holding up the payment?'][a.tries];
    }
    var more = first();
    brief.innerHTML = '<ol class="path">' + ['Invoice', 'Follow-up', 'Call', a.end === 'paid' ? 'Paid' : 'Decision'].map(function (t, i) { return '<li' + (i < step || (a.end && i === 3) ? ' class="on"' : i === step && !a.end ? ' class="now"' : '') + '>' + t + '</li>'; }).join('') + '</ol>' +
      '<h2>' + h + '</h2>' + (p ? '<p>' + S.esc(p) + '</p>' : '<blockquote><b>' + (a.tries === 2 ? 'What I say' : 'What I write') + '</b>' + S.esc(note) + '</blockquote>') +
      (a.end && more ? '<button type="button" class="btn bench-next">Next account: ' + more.id + '</button>' : '');
    Object.keys(tools).forEach(function (k) {
      var off = !!why(k, a);
      tools[k].setAttribute('aria-disabled', off);
      tools[k].classList.toggle('is-next', !off && (k === TRIES[a.tries] || (a.tries === 3 && !a.end && k !== 'paid')) && (a.col === 'action' || a.tries > 0));
    });
  }
  function count() {
    S.tween(stats.needed, accounts.reduce(function (s, a) { return s + (a.end === 'paid' ? 0 : a.need); }, 0), fmt);
    S.tween(stats.recorded, accounts.reduce(function (s, a) { return s + (a.end === 'paid' ? a.need : 0); }, 0), fmt);
    S.tween(stats.action, accounts.filter(function (a) { return a.col === 'action' && !a.end; }).length);
  }
  function select(a) {
    var old = now; now = a;
    if (old) mini(old);
    mini(a); sheet(a, old !== a); talk(a);
    var r = a.node.getBoundingClientRect(), b = rack.getBoundingClientRect();
    if (r.left < b.left || r.right > b.right) rack.scrollTo({ left: rack.scrollLeft + r.left - b.left - 40, behavior: S.reduce ? 'instant' : 'smooth' });
  }
  function reset() {
    accounts = start.map(function (a) { return Object.assign({}, a, { inks: a.inks.slice() }); });
    now = null; busy = false; rack.innerHTML = '';
    accounts.forEach(function (a) { a.node = S.el('<button type="button" class="mini"></button>'); a.node.addEventListener('click', function () { if (!S.busy() && !busy) select(a); }); rack.appendChild(a.node); mini(a); });
    rack.scrollLeft = 0;
    // Open on a request that is still at the beginning
    select(accounts.filter(function (a) { return a.col === 'action' && !a.tries; })[0]);
    count();
  }

  // Stamping ---------------------------------------------------------------------
  function mark(k, x, y) {
    var a = now, m = ink(k, x, y);
    if (TRIES.indexOf(k) < 0) a.inks = a.inks.filter(function (q) { return TRIES.indexOf(q.kind) >= 0; });
    a.inks.push(m);
    if (TRIES.indexOf(k) >= 0) a.tries += 1; else a.end = k;
    sheet(a); mini(a); talk(a); count();
    if (!S.reduce) {
      var i = paper.lastElementChild;
      i.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 120 });
      paper.animate([{ transform: 'rotate(-1.2deg) translateY(0)' }, { transform: 'rotate(-0.4deg) translateY(7px) scale(0.988)' }, { transform: 'rotate(-1.2deg) translateY(0)' }], { duration: 240, easing: 'ease-out' });
    }
    if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(18);
    if (k === 'paid') { var r = paper.getBoundingClientRect(); S.paper(r.left + r.width / 2, r.top + r.height * 0.42, 26); }
    S.toast({
      sent: 'Invoice for ' + fmt(a.need) + ' sent to ' + a.title + '.', chase: 'Second attempt logged for ' + a.title + '.', call: 'Third attempt logged. No payment yet.',
      hold: a.title + ' is on billing hold.', due: a.title + ' has until Friday.', paid: fmt(a.need) + ' received from ' + a.title + '.'
    }[k]);
  }
  // The tool comes down on the paper at x, y (percent), leaves its ink and goes back
  function press(k, x, y, travel) {
    if (busy) return Promise.resolve();
    var s = STAMPS[k], t = tools[k];
    if (x === undefined) { x = s[4]; y = s[5]; }
    if (S.reduce) { mark(k, x, y); return Promise.resolve(); }
    busy = true;
    var r = t.getBoundingClientRect(), p = paper.getBoundingClientRect(), c = t.cloneNode(true);
    c.classList.add('is-stamping'); c.setAttribute('aria-hidden', 'true'); c.inert = true;
    c.style.cssText += ';left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px';
    document.body.appendChild(c); t.classList.add('is-away');
    var to = 'translate(' + (p.left + p.width * x / 100 - r.left - r.width / 2) + 'px,' + (p.top + p.height * y / 100 - r.bottom + 14) + 'px)';
    var up = to + ' translateY(-54px) scale(1.12) rotate(' + s[6] / 2 + 'deg)';
    return c.animate([{ transform: travel ? 'none' : up, easing: 'cubic-bezier(0.3,0,0.3,1)' }, { transform: up, offset: travel ? 0.72 : 0.3, easing: 'cubic-bezier(0.7,0,1,0.6)' }, { transform: to }], { duration: travel ? 420 : 170, fill: 'forwards' }).finished.then(function () {
      mark(k, x, y);
      return c.animate([{ transform: to }, { transform: to, offset: 0.25 }, { transform: 'none' }], { duration: 430, easing: 'cubic-bezier(0.3,0,0.2,1)' }).finished;
    }).catch(function () {}).then(function () { c.remove(); t.classList.remove('is-away'); busy = false; });
  }
  function spot(x, y) {
    var r = paper.getBoundingClientRect();
    return x > r.left - 10 && x < r.right + 10 && y > r.top - 10 && y < r.bottom + 30 ? [S.clamp((x - r.left) / r.width * 100, 20, 80), S.clamp((y - r.top) / r.height * 100, 10, 93)] : null;
  }

  // Click a stamp, or drag it onto the paper
  var held = null;
  S.draggable(root.querySelector('.tools'), {
    pick: function (t) { var n = t.closest('.tool'); return n && !busy && !S.busy() && n.getAttribute('aria-disabled') !== 'true' ? n : null; },
    start: function (n, x, y) { held = { n: n, up: S.lift(n, x, y) }; n.classList.add('is-away'); },
    move: function (x, y) { held.up.move(x, y); held.x = x; held.y = y; paper.classList.toggle('is-over', !!spot(x, y)); },
    end: function (cancel) {
      var h = held, at = !cancel && h.x !== undefined && spot(h.x, h.y); held = null;
      paper.classList.remove('is-over');
      if (at) { h.up.land(h.up.node.getBoundingClientRect()); h.up.node.remove(); press(h.n.dataset.kind, at[0], at[1], false); }
      else h.up.land(h.n.getBoundingClientRect()).then(function () { h.n.classList.remove('is-away'); });
    }
  });
  root.addEventListener('click', function (e) {
    if (e.target.closest('.bench-next')) { var a = first(); if (a && !busy) { select(a); a.node.focus({ preventScroll: true }); } return; }
    var t = e.target.closest('.tool');
    if (!t || busy || S.busy()) return;
    var no = why(t.dataset.kind, now);
    if (no) { S.toast(no); return; }
    press(t.dataset.kind, undefined, undefined, true);
  });

  // "Watch me": the cursor picks up the same stamps ----------------------------------
  function perform(s, run) {
    var a = accounts.filter(function (x) { return x.id === s.id; })[0], c = S.cursor();
    var chain = S.inView(main).then(function () {
      if (now === a) return;
      var r = a.node.getBoundingClientRect();
      if (r.top < 70 || S.reduce) { select(a); return S.wait(200); }
      return S.glide(r.left + r.width / 2, r.top + r.height / 2, 340).then(function () { if (!run.stop) { select(a); return S.wait(200); } });
    });
    s.stamps.forEach(function (k) {
      chain = chain.then(function () {
        if (run.stop) return;
        if (S.reduce) return press(k).then(function () { return S.wait(500); });
        var r = tools[k].getBoundingClientRect(), up;
        return S.glide(r.left + r.width / 2, r.top + r.height * 0.4, 330).then(function () {
          if (run.stop) return;
          var p = paper.getBoundingClientRect(), v = STAMPS[k];
          c.classList.add('is-grab');
          up = S.lift(tools[k], r.left + r.width / 2, r.top + r.height * 0.4); tools[k].classList.add('is-away');
          return S.glide(p.left + p.width * v[4] / 100, p.top + p.height * v[5] / 100 - 46, 400, up.move).then(function () {
            c.classList.remove('is-grab'); up.land(up.node.getBoundingClientRect()); up.node.remove();
            if (run.stop) { tools[k].classList.remove('is-away'); return; }
            return press(k, undefined, undefined, false).then(function () { return S.wait(160); });
          });
        });
      });
    });
    return chain;
  }
  reset();
  S.controls({ reset: reset, perform: perform }, main, [
    { time: 'Client 011', id: '011', stamps: ['hold'], say: 'Three attempts, no payment. The attorney chose a billing hold.' },
    { time: 'Client 008', id: '008', stamps: ['chase', 'paid'], say: 'Invoice already out. One follow-up, and $4,600 came in.' },
    { time: 'Client 005', id: '005', stamps: ['sent', 'chase', 'call', 'due'], say: 'Invoice, follow-up, then a call. The attorney set a deadline for Friday.' },
    { time: 'Client 014', id: '014', stamps: ['sent', 'paid'], say: 'Paid from the first invoice.' },
    { time: 'Client 018', id: '018', stamps: ['sent', 'chase', 'paid'], say: 'Balance was down to $250. Paid after the follow-up.' },
    { time: 'Client 002', id: '002', stamps: ['sent', 'paid'], say: 'Last one. Sent and paid.' }
  ], { time: 'Done', say: 'Four paid, one on hold, one with a deadline. Nobody was forgotten.', fn: function () { S.paper(innerWidth / 2, innerHeight / 2, 60); } });
})();
