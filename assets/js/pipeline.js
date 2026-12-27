/* Outreach pipeline: a stack of lead cards. Swipe right to book, left for later,
   tap to log a call. Reads the leads from the table in the page. */
(function () {
  'use strict';
  var S = window.Stage, deck = document.querySelector('[data-deck]'), table = document.querySelector('[data-leads]');
  if (!S || !deck || !table) return;

  function txt(row, sel) { var n = row.querySelector(sel); return n ? n.textContent.trim() : ''; }
  var DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], TIMES = ['10 AM', '1 PM', '3 PM'];
  // Slots fill in this order, so the week does not fill up day by day
  var ORDER = ['0-0', '2-1', '3-0', '1-1', '4-0', '2-0', '0-2', '3-2', '1-0', '4-1', '0-1', '2-2', '3-1', '1-2', '4-2'];
  var STORY = {
    'Webinar no-show': 'Signed up for the webinar, then missed it.', 'Webinar registrant': 'Registered for the webinar.', 'Webinar attendee': 'Came to the webinar.',
    'Cold call': 'Started as a cold call.', 'Email outreach': 'First contacted by email.', 'LinkedIn outreach': 'First contacted on LinkedIn.'
  };
  // One flat drawing per kind of lead
  var ART = {
    webinar: ['var(--sky)', '<rect x="40" y="22" width="160" height="104" rx="12" fill="#1d0f18"/><rect x="50" y="32" width="140" height="84" rx="5" fill="#fff"/><path d="M106 54l34 20-34 20z" fill="#ff5631"/><path d="M96 126h48l8 20H88z" fill="#1d0f18"/>'],
    missed: ['var(--pink)', '<rect x="40" y="22" width="160" height="104" rx="12" fill="#1d0f18"/><rect x="50" y="32" width="140" height="84" rx="5" fill="#fff"/><path d="M92 92V76c0-8 12-8 12 0v8h32v-8c0-8 12-8 12 0v16M98 92v14M142 92v14M104 80V52h32v28" fill="none" stroke="#1d0f18" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/><path d="M96 126h48l8 20H88z" fill="#1d0f18"/>'],
    call: ['var(--manila)', '<g transform="rotate(-24 120 84)"><path d="M58 70c0-34 124-34 124 0v18c0 8-6 12-14 12h-14c-8 0-12-4-12-12V78c-14-5-30-5-44 0v10c0 8-4 12-12 12H72c-8 0-14-4-14-12z" fill="#1d0f18"/></g><path d="M176 118c10-6 17-14 21-25M188 134c15-9 25-21 31-37" fill="none" stroke="#ff5631" stroke-width="8" stroke-linecap="round"/>'],
    email: ['#ffc9b8', '<rect x="42" y="34" width="156" height="104" rx="10" fill="#fff" stroke="#1d0f18" stroke-width="7"/><path d="M46 42l74 56 74-56" fill="none" stroke="#1d0f18" stroke-width="7" stroke-linejoin="round"/><circle cx="194" cy="38" r="17" fill="#ff5631"/>'],
    chat: ['#d9ccff', '<path d="M44 28h108a12 12 0 0 1 12 12v44a12 12 0 0 1-12 12H84l-24 22V96H44a12 12 0 0 1-12-12V40a12 12 0 0 1 12-12z" fill="#1d0f18"/><path d="M176 62h20a12 12 0 0 1 12 12v44a12 12 0 0 1-12 12h-10v20l-22-20h-44a12 12 0 0 1-12-12v-8h56a12 12 0 0 0 12-12z" fill="#ff5631"/><path d="M58 52h80M58 72h52" stroke="#fff" stroke-width="7" stroke-linecap="round"/>']
  };
  function art(s) { return ART[/no-show/.test(s) ? 'missed' : /Webinar/.test(s) ? 'webinar' : /Cold/.test(s) ? 'call' : /Email/.test(s) ? 'email' : 'chat']; }

  var start = Array.prototype.map.call(table.tBodies[0].rows, function (r) {
    var g = r.dataset.group;
    return { id: txt(r, '.client').slice(-3), title: txt(r, '.client'), source: txt(r, '.matter'), due: g === 'due', at: g === 'booked' || g === 'closed' ? g : 'deck', tries: +txt(r, '[data-label="Attempts"]'), last: txt(r, '[data-label="Last touch"]'), next: txt(r, '[data-label="Next step"]') };
  });
  start.filter(function (l) { return l.at === 'booked'; }).forEach(function (l, i) { l.slot = ORDER[i]; });

  var leads, past = [], top = null, busy = false;
  var stats = {}, trays = {}, slots = {};
  document.querySelectorAll('[data-stat]').forEach(function (n) { stats[n.dataset.stat] = n; });
  document.querySelectorAll('[data-tray]').forEach(function (n) { trays[n.dataset.tray] = n; });
  var keys = document.querySelectorAll('.deck-keys button'), undoKey = document.querySelector('[data-do="undo"]');

  (function () {
    var html = '<span></span>' + DAYS.map(function (d) { return '<b>' + d + '</b>'; }).join('');
    TIMES.forEach(function (t, i) { html += '<b class="slot-time">' + t + '</b>' + DAYS.map(function (d, j) { return '<span class="slot" data-slot="' + j + '-' + i + '"></span>'; }).join(''); });
    var box = document.querySelector('[data-slots]');
    box.innerHTML = html;
    box.querySelectorAll('.slot').forEach(function (n) { slots[n.dataset.slot] = n; });
  })();
  function when(slot) { var p = slot.split('-'); return DAYS[p[0]] + ' at ' + TIMES[p[1]]; }

  function copy(list) { return list.map(function (l) { return Object.assign({}, l); }); }
  function queue() { return leads.filter(function (l) { return l.at === 'deck'; }); }
  function has(k) { return leads.filter(function (l) { return l.at === k; }).length; }
  function dots(n) { var h = ''; for (var i = 0; i < 4; i++) h += '<i' + (i < n ? ' class="on"' : '') + '></i>'; return h; }
  function tried(l) { return l.tries ? l.tries + (l.tries === 1 ? '\u00a0try' : '\u00a0tries') + ' so far, last ' + (/^[A-Z][a-z]{2}$/.test(l.last) ? 'on\u00a0' + l.last : l.last.toLowerCase()) + '.' : 'Nobody has called yet.'; }

  function face(l) {
    var a = art(l.source);
    return '<div class="lead-art" style="background:' + a[0] + '"><svg viewBox="0 0 240 160" aria-hidden="true">' + a[1] + '</svg><span class="lead-flag">' + (l.due ? 'Due today' : l.tries ? 'Waiting' : 'New') + '</span></div>' +
      '<div class="lead-body"><p class="lead-source">' + S.esc(l.source) + '</p><h2>' + S.esc(l.title) + '</h2><p class="lead-story">' + (STORY[l.source] || '') + ' <span data-tried>' + tried(l) + '</span></p>' +
      '<p class="lead-next"><b>Next step</b><span data-next>' + S.esc(l.next) + '</span></p><p class="lead-dots" role="img" aria-label="' + l.tries + ' of 4 tries">' + dots(l.tries) + '</p></div>' +
      '<span class="stamp stamp--book" aria-hidden="true">Booked</span><span class="stamp stamp--later" aria-hidden="true">Later</span>';
  }

  // The stack shows the top card and two behind it. Cards keep their node, so they slide up.
  var nodes = {};
  function stack() {
    var q = queue().slice(0, 3), keep = {};
    q.forEach(function (l, i) {
      var n = nodes[l.id];
      if (!n) { n = nodes[l.id] = S.el('<article class="lead"></article>'); n.innerHTML = face(l); deck.appendChild(n); }
      keep[l.id] = 1;
      n.dataset.pos = i; n.style.zIndex = 5 - i; n.style.transform = '';
      n.setAttribute('aria-hidden', i ? 'true' : 'false');
      pull(n, 0);
    });
    Object.keys(nodes).forEach(function (id) { if (!keep[id]) { nodes[id].remove(); delete nodes[id]; } });
    top = q[0] || null;
    deck.classList.toggle('is-empty', !top);
    var end = deck.querySelector('.deck-end');
    if (!top && !end) { end = S.el('<div class="deck-end"><h2>Stack cleared</h2><p></p></div>'); deck.appendChild(end); }
    if (end) { if (top) end.remove(); else end.querySelector('p').textContent = has('booked') + ' consultations booked, ' + has('later') + ' to follow up, ' + has('closed') + ' closed.'; }
    keys.forEach(function (b) { b.disabled = !top; });
    undoKey.disabled = !past.length;
  }
  function chips() {
    Object.keys(slots).forEach(function (k) {
      var l = leads.filter(function (x) { return x.at === 'booked' && x.slot === k; })[0], n = slots[k];
      if ((n.dataset.id || '') === (l ? l.id : '')) return;
      n.dataset.id = l ? l.id : '';
      n.innerHTML = l ? '<span class="slot-chip"><i>Lead </i>' + l.id + '</span>' : '';
      if (l && !S.reduce) n.firstChild.animate([{ transform: 'scale(0.4)' }, { transform: 'scale(1.12)', offset: 0.6 }, { transform: 'none' }], { duration: 340, easing: 'ease-out' });
    });
    Object.keys(trays).forEach(function (k) {
      var list = leads.filter(function (l) { return l.at === k; }).sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
      trays[k].innerHTML = list.map(function (l) { return '<li>' + S.esc(l.title) + (l.day ? '<span>' + l.day + '</span>' : '') + '</li>'; }).join('') || '<li class="is-none">Nobody yet</li>';
    });
  }
  function count() {
    S.tween(stats.due, queue().filter(function (l) { return l.due; }).length);
    S.tween(stats.booked, has('booked'));
    S.tween(stats.active, leads.length - has('closed'));
    S.tween(stats.touches, leads.reduce(function (s, l) { return s + l.tries; }, 0));
  }
  function all() { stack(); chips(); count(); }
  function reset() { leads = copy(start); past = []; busy = false; Object.keys(nodes).forEach(function (id) { nodes[id].remove(); }); nodes = {}; all(); }

  // How far the card is pulled decides which stamp shows
  function pull(n, x) {
    var k = S.clamp(Math.abs(x) / 110, 0, 1);
    n.querySelector('.stamp--book').style.opacity = x > 0 ? k : 0;
    n.querySelector('.stamp--later').style.opacity = x < 0 ? k : 0;
  }
  function place(n, x, y) { n.style.transform = 'translate(' + x + 'px,' + y + 'px) rotate(' + S.clamp(x * 0.055, -20, 20) + 'deg)'; pull(n, x); }

  // The card leaves the stack and shrinks into its slot or tray
  function fly(n, target, side) {
    if (S.reduce) return Promise.resolve();
    var from = getComputedStyle(n).transform, r = n.getBoundingClientRect(), t = target.getBoundingClientRect(), base = n.offsetWidth;
    var bx = r.left + r.width / 2, by = r.top + r.height / 2, c = n.cloneNode(true), box = deck.getBoundingClientRect();
    var mid = from === 'none' ? new DOMMatrix() : new DOMMatrix(from), cx = bx - mid.e, cy = by - mid.f;
    c.removeAttribute('data-pos');
    c.classList.add('is-flying');
    c.style.cssText = 'left:' + (cx - base / 2) + 'px;top:' + (cy - n.offsetHeight / 2) + 'px;width:' + base + 'px;height:' + n.offsetHeight + 'px';
    pull(c, side * 200);
    document.body.appendChild(c);
    n.style.visibility = 'hidden';
    var dx = t.left + t.width / 2 - cx, dy = t.top + t.height / 2 - cy, k = Math.max(0.1, Math.min(t.width / base, 0.3)), out = side * Math.max(150, box.width * 0.45);
    return c.animate([
      { transform: from === 'none' ? 'translate(0,0)' : from, opacity: 1, easing: 'cubic-bezier(0.2,0.7,0.4,1)' },
      { transform: 'translate(' + (mid.e + out) + 'px,' + (mid.f - 40) + 'px) rotate(' + side * 14 + 'deg)', opacity: 1, offset: 0.42, easing: 'cubic-bezier(0.6,0,0.6,1)' },
      { transform: 'translate(' + dx + 'px,' + dy + 'px) rotate(0deg) scale(' + k + ')', opacity: 0.9 }
    ], { duration: 620 }).finished.catch(function () {}).then(function () { c.remove(); });
  }

  function remember() { past.push(copy(leads)); if (past.length > 30) past.shift(); }
  function send(l, to, side, target, say) {
    var n = nodes[l.id], from = leads;
    busy = true;
    l.at = to; l.order = past.length;
    var flight = fly(n, target, side);
    n.remove(); delete nodes[l.id];
    stack(); count();
    return flight.then(function () {
      busy = false;
      if (leads !== from) return;
      chips();
      if (to === 'booked') { var r = target.getBoundingClientRect(); S.paper(r.left + r.width / 2, r.top + r.height / 2, 18); }
      S.toast(say);
    });
  }
  function book() {
    var l = top;
    if (!l || busy) return Promise.resolve();
    remember();
    l.slot = ORDER.filter(function (k) { return !leads.some(function (x) { return x.at === 'booked' && x.slot === k; }); })[0];
    return send(l, 'booked', 1, slots[l.slot], l.title + ' is booked for ' + when(l.slot) + '.');
  }
  function later() {
    var l = top;
    if (!l || busy) return Promise.resolve();
    remember();
    l.day = l.tries < 1 ? 'Call tomorrow' : l.tries < 2 ? 'In 2 days' : 'In 3 days';
    return send(l, 'later', -1, trays.later, l.title + ' moves to follow up. ' + l.day + '.');
  }
  function log() {
    var l = top;
    if (!l || busy) return Promise.resolve();
    remember();
    l.tries += 1; l.last = 'just now';
    l.next = l.tries === 1 ? 'Second call and a text in two days' : l.tries === 2 ? 'Final call in three days' : 'One more try, then close it';
    var n = nodes[l.id], d = n.querySelector('.lead-dots');
    n.querySelector('[data-tried]').textContent = tried(l);
    n.querySelector('[data-next]').textContent = l.next;
    d.innerHTML = dots(l.tries); d.setAttribute('aria-label', l.tries + ' of 4 tries');
    if (!S.reduce) {
      d.children[l.tries - 1].animate([{ transform: 'scale(2.4)' }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(0.2,0.7,0.2,1)' });
      n.querySelector('.lead-art svg').animate([0, -9, 8, -6, 4, 0].map(function (a) { return { transform: 'rotate(' + a + 'deg)' }; }), { duration: 460 });
    }
    count(); undoKey.disabled = false;
    if (l.tries < 4) { S.toast('Call logged for ' + l.title + '. Try ' + l.tries + ' of 4.'); return Promise.resolve(); }
    busy = true;
    return S.wait(S.reduce ? 0 : 480).then(function () { return send(l, 'closed', -1, trays.closed, 'Four tries and no reply, so ' + l.title + ' is closed.'); });
  }
  function undo() {
    if (!past.length || busy) return;
    leads = past.pop();
    Object.keys(nodes).forEach(function (id) { nodes[id].remove(); }); nodes = {};
    all(); S.announce('Last move undone');
  }
  var DO = { book: book, later: later, log: log, undo: undo };

  // Swiping. Up and down still scrolls the page (touch-action: pan-y on the card).
  var p = null;
  deck.addEventListener('pointerdown', function (e) {
    var n = top && nodes[top.id];
    if (!n || busy || e.button || p || S.busy() || !n.contains(e.target)) return;
    p = { n: n, id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, t: e.timeStamp, vx: 0, lx: e.clientX };
    n.setPointerCapture(e.pointerId);
  });
  deck.addEventListener('pointermove', function (e) {
    if (!p || e.pointerId !== p.id) return;
    var dx = e.clientX - p.x, dy = e.clientY - p.y, dt = Math.max(1, e.timeStamp - p.t);
    if (!p.on && Math.hypot(dx, dy) < 6) return;
    if (!p.on) { p.on = true; p.n.classList.add('is-held'); }
    p.vx = 0.7 * (e.clientX - p.lx) / dt + 0.3 * p.vx; p.lx = e.clientX; p.t = e.timeStamp; p.dx = dx;
    place(p.n, dx, dy * 0.35);
  });
  function drop(e) {
    if (!p || e.pointerId !== p.id) return;
    var q = p, go = e.type === 'pointerup' && (Math.abs(q.dx) > 95 || (Math.abs(q.vx) > 0.55 && Math.abs(q.dx) > 30 && q.vx * q.dx > 0));
    p = null;
    q.n.classList.remove('is-held');
    if (!q.on) { if (e.type === 'pointerup') log(); return; }
    if (go) { (q.dx > 0 ? book : later)(); return; }
    q.n.style.transform = ''; pull(q.n, 0);
  }
  deck.addEventListener('pointerup', drop);
  deck.addEventListener('pointercancel', drop);
  deck.addEventListener('keydown', function (e) {
    var f = { ArrowRight: book, ArrowLeft: later, Enter: log }[e.key];
    if (f && !S.busy()) { e.preventDefault(); if (!e.repeat) f(); }
  });
  document.querySelectorAll('[data-do]').forEach(function (b) {
    b.addEventListener('click', function () { if (!S.busy()) { DO[b.dataset.do](); if (b.disabled) deck.focus({ preventScroll: true }); } });
  });

  // "Watch me": the cursor taps and swipes the same cards --------------------------
  function perform(s, run) {
    var chain = S.inView(deck).then(function () { return S.wait(S.reduce ? 0 : 60); });
    s.moves.forEach(function (m) {
      chain = chain.then(function () {
        if (run.stop || !top) return;
        var n = nodes[top.id], r = deck.getBoundingClientRect(), x = r.left + r.width * 0.55, y = r.top + r.height * 0.55;
        return S.glide(x, y, S.reduce ? 0 : 420).then(function () {
          if (run.stop) return;
          var c = S.cursor();
          c.classList.add('is-grab');
          if (m === 'log') return S.wait(110).then(function () { c.classList.remove('is-grab'); return log(); }).then(function () { return S.wait(S.reduce ? 700 : 620); });
          if (S.reduce) { c.classList.remove('is-grab'); return DO[m](); }
          n.classList.add('is-held');
          return S.glide(x + (m === 'book' ? 150 : -150), y, 460, function (cx, cy) { place(n, cx - x, (cy - y) * 0.35); }).then(function () {
            c.classList.remove('is-grab'); n.classList.remove('is-held');
            if (run.stop) { n.style.transform = ''; pull(n, 0); return; }
            return DO[m]();
          });
        });
      });
    });
    return chain;
  }
  reset();
  S.controls({ reset: reset, perform: perform }, deck, [
    { time: 'Lead 003', moves: ['log', 'later'], say: 'Missed the webinar. Called, sent the replay link, next try in two days.' },
    { time: 'Lead 007', moves: ['log', 'later'], say: 'Second call and a text reminder. No answer yet.' },
    { time: 'Lead 011', moves: ['log'], say: 'Fourth try, no reply. Closed instead of chased forever.' },
    { time: 'Lead 014', moves: ['log', 'book'], say: 'Called about availability. They took a consultation.' },
    { time: 'Lead 018', moves: ['log', 'later'], say: 'Follow-up email sent with the booking link.' },
    { time: 'Lead 021', moves: ['log', 'book'], say: 'Offered two time slots by text. Booked one.' }
  ], { time: 'Done', say: 'Everyone due today is handled. Two more consultations booked.', fn: function () { S.paper(innerWidth / 2, innerHeight / 2, 60); } });
})();
