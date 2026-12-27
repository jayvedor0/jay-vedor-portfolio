/* Shared engine for the interactive samples.
   Stage: small helpers (numbers that count, lifted cards, the "Jay" cursor, the
   detail sheet). Stage.board(): a drag and drop board that works with a mouse,
   touch (press and hold), arrow keys, and "Move to" buttons in each card. */
window.Stage = (function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)';

  function el(html) {
    var t = document.createElement('template');
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }

  // Numbers count to their new value instead of jumping
  function tween(node, to, fmt) {
    if (!node) return;
    fmt = fmt || String;
    var from = node._v === undefined ? to : node._v;
    node._v = to;
    cancelAnimationFrame(node._raf);
    if (reduce || from === to) { node.textContent = fmt(to); return; }
    var t0 = performance.now();
    (function step(now) {
      var k = clamp((now - t0) / 700, 0, 1), e = 1 - Math.pow(1 - k, 4);
      node.textContent = fmt(Math.round(from + (to - from) * e));
      if (k < 1) node._raf = requestAnimationFrame(step);
    })(t0);
  }

  // Scraps of coloured office paper
  function paper(x, y, n) {
    if (reduce) return;
    var colors = ['#ff5631', '#ffd27a', '#bcd4ff', '#ffb5c9', '#b4e6c8', '#ffffff'];
    for (var i = 0; i < (n || 26); i++) {
      var s = document.createElement('i');
      s.className = 'scrap';
      s.style.cssText = 'left:' + x + 'px;top:' + y + 'px;background:' + colors[i % 6] + ';width:' + (7 + Math.random() * 9) + 'px;height:' + (9 + Math.random() * 9) + 'px';
      document.body.appendChild(s);
      var a = Math.random() * Math.PI * 2, d = 70 + Math.random() * 150, dx = Math.cos(a) * d, dy = Math.sin(a) * d - 90, r = Math.random() * 720 - 360;
      s.animate([
        { transform: 'translate(-50%,-50%)', opacity: 1 },
        { transform: 'translate(' + dx + 'px,' + dy + 'px) rotate(' + r / 2 + 'deg)', opacity: 1, offset: 0.45, easing: 'cubic-bezier(0.5,0,0.9,0.6)' },
        { transform: 'translate(' + dx * 1.25 + 'px,' + (dy + 260) + 'px) rotate(' + r + 'deg)', opacity: 0 }
      ], { duration: 1100 + Math.random() * 500, easing: 'cubic-bezier(0.1,0.8,0.3,1)' }).onfinish = (function (n) { return function () { n.remove(); }; })(s);
    }
  }

  var live = el('<p class="sr-only" role="status"></p>');
  document.body.appendChild(live);
  function announce(t) { live.textContent = t; }

  var toastBox, toastTimer;
  function toast(text) {
    if (!toastBox) { toastBox = el('<p class="toast" aria-hidden="true"></p>'); document.body.appendChild(toastBox); }
    toastBox.textContent = text;
    toastBox.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastBox.classList.remove('is-on'); }, 3200);
    announce(text);
  }

  // Everything that is not the card slides to its new place
  function flip(nodes, change, hero) {
    var before = nodes.map(function (n) { return n.getBoundingClientRect(); });
    change();
    if (reduce) return;
    nodes.forEach(function (n, i) {
      if (n._flip) { n._flip.cancel(); n._flip = null; }
      var a = before[i], b = n.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top;
      if (!a.width || (!dx && !dy)) return;
      var frames = n === hero
        ? [{ transform: 'translate(' + dx + 'px,' + dy + 'px)', zIndex: 5 }, { transform: 'translate(' + dx / 2 + 'px,' + (dy / 2 - 26) + 'px) rotate(' + (dx < 0 ? 4 : -4) + 'deg) scale(1.04)', zIndex: 5 }, { transform: 'none', zIndex: 5 }]
        : [{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }];
      n._flip = n.animate(frames, { duration: n === hero ? 460 : 260, easing: EASE });
    });
  }

  // A lifted copy that trails the pointer and swings with its speed
  function lift(node, x, y) {
    var r = node.getBoundingClientRect(), c = node.cloneNode(true);
    c.classList.add('is-lifted');
    c.setAttribute('aria-hidden', 'true');
    c.inert = true;
    c.style.cssText = (node.getAttribute('style') || '') + ';position:fixed;left:0;top:0;margin:0;width:' + r.width + 'px;height:' + r.height + 'px;transform-origin:' + (x - r.left) + 'px ' + (y - r.top) + 'px';
    document.body.appendChild(c);
    var ox = x - r.left, oy = y - r.top, cx = x, cy = y, tilt = 0, raf, me = { x: x, y: y, node: c, onframe: null };
    (function loop() {
      var k = reduce ? 1 : 0.34, px = cx;
      cx += (me.x - cx) * k; cy += (me.y - cy) * k;
      tilt += ((reduce ? 0 : clamp((cx - px) * 0.7, -13, 13)) - tilt) * 0.18;
      c.style.transform = 'translate(' + (cx - ox) + 'px,' + (cy - oy) + 'px) rotate(' + tilt.toFixed(2) + 'deg) scale(1.03)';
      if (me.onframe) me.onframe();
      raf = requestAnimationFrame(loop);
    })();
    me.move = function (nx, ny) { me.x = nx; me.y = ny; };
    me.land = function (rect) {
      cancelAnimationFrame(raf);
      var end = 'translate(' + rect.left + 'px,' + rect.top + 'px)';
      c.style.transformOrigin = '0 0';
      if (reduce) { c.remove(); return Promise.resolve(); }
      var a = c.animate([{ transform: 'translate(' + (cx - ox) + 'px,' + (cy - oy) + 'px) rotate(' + tilt / 2 + 'deg)' }, { transform: end }], { duration: 200, easing: EASE });
      return a.finished.catch(function () {}).then(function () { c.remove(); });
    };
    return me;
  }

  // Page scrolls when a card is held near an edge
  function edge(scroller, x, y) {
    if (scroller) {
      var r = scroller.getBoundingClientRect();
      if (x > r.right - 56) scroller.scrollLeft += 9; else if (x < r.left + 56) scroller.scrollLeft -= 9;
    }
    if (y > innerHeight - 56) window.scrollBy({ top: 9, behavior: 'instant' });
    else if (y < 96) window.scrollBy({ top: -9, behavior: 'instant' });
  }

  /* Pointer handling shared by the boards and the calendar.
     o: pick(target) → node or null, start(node,x,y), move(x,y), end(cancelled) */
  function draggable(root, o) {
    var p = null, active = false, dragged = false;
    function begin() { active = true; dragged = true; document.documentElement.classList.add('is-dragging'); o.start(p.node, p.x, p.y); }
    function finish(cancel) {
      if (p) clearTimeout(p.timer);
      if (active) { active = false; document.documentElement.classList.remove('is-dragging'); o.end(cancel); setTimeout(function () { dragged = false; }, 0); }
      p = null;
    }
    root.addEventListener('pointerdown', function (e) {
      if (e.button || p) return;
      dragged = false;
      var node = o.pick(e.target);
      if (!node) return;
      p = { node: node, x: e.clientX, y: e.clientY, id: e.pointerId, touch: e.pointerType === 'touch' };
      if (p.touch) p.timer = setTimeout(function () { if (p) { if (navigator.vibrate) navigator.vibrate(12); begin(); } }, 260);
    });
    window.addEventListener('pointermove', function (e) {
      if (!p || e.pointerId !== p.id) return;
      if (active) { o.move(e.clientX, e.clientY); return; }
      if (Math.hypot(e.clientX - p.x, e.clientY - p.y) < 6) return;
      if (p.touch) { finish(true); return; }
      begin();
      o.move(e.clientX, e.clientY);
    });
    window.addEventListener('pointerup', function (e) { if (p && e.pointerId === p.id) finish(false); });
    window.addEventListener('pointercancel', function (e) { if (p && e.pointerId === p.id) finish(true); });
    window.addEventListener('keydown', function (e) { if (e.key === 'Escape' && active) finish(true); });
    root.addEventListener('touchmove', function (e) { if (active) e.preventDefault(); }, { passive: false });
    root.addEventListener('contextmenu', function (e) { if (p && p.touch) e.preventDefault(); });
    root.addEventListener('dragstart', function (e) { e.preventDefault(); });
    root.addEventListener('click', function (e) { if (dragged) { e.preventDefault(); e.stopPropagation(); } }, true);
  }

  // Detail sheet: one dialog for every card
  var sheet;
  function openSheet(html, bind) {
    if (!sheet) {
      sheet = el('<dialog class="sheet" aria-labelledby="sheet-title"><div class="sheet-in"></div><button type="button" class="sheet-x" aria-label="Close"><svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button></dialog>');
      document.body.appendChild(sheet);
      sheet.querySelector('.sheet-x').addEventListener('click', function () { sheet.close(); });
      sheet.addEventListener('click', function (e) { if (e.target === sheet) sheet.close(); });
    }
    sheet.querySelector('.sheet-in').innerHTML = html;
    if (bind) bind(sheet);
    if (!sheet.open) sheet.showModal();
    return sheet;
  }

  /* "Watch me run it": a cursor with Jay's name does the work with the same drag
     code a visitor uses. Any click on the board hands control back. */
  var cursor, bar, running = null;
  function glide(x, y, ms, on) {
    var x0 = cursor._x, y0 = cursor._y, t0 = performance.now(), run = running;
    return new Promise(function (done) {
      (function step(now) {
        var k = !run || run.stop ? 1 : clamp((now - t0) / ms, 0, 1), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        cursor._x = x0 + (x - x0) * e; cursor._y = y0 + (y - y0) * e - Math.sin(k * Math.PI) * 24;
        cursor.style.transform = 'translate(' + cursor._x + 'px,' + cursor._y + 'px)';
        if (on) on(cursor._x, cursor._y);
        if (k < 1) requestAnimationFrame(step); else done();
      })(t0);
    });
  }
  function inView(node) {
    var r = node.getBoundingClientRect(), top = 90, bottom = innerHeight - 110;
    if (r.top >= top && r.bottom <= bottom) return Promise.resolve();
    var y = Math.max(0, scrollY + r.top - top - 40);
    window.scrollTo({ top: y, behavior: reduce ? 'instant' : 'smooth' });
    return wait(reduce ? 0 : 520).then(function () { window.scrollTo({ top: y, behavior: 'instant' }); });
  }
  // Sideways scroll that is certain to have arrived before anything is measured
  function sideways(box, by) {
    var x = box.scrollLeft + by;
    box.scrollTo({ left: x, behavior: 'smooth' });
    return wait(420).then(function () { box.scrollTo({ left: x, behavior: 'instant' }); });
  }
  function show(root, button, steps, act, finale) {
    if (running) { running.stop = true; return; }
    if (!cursor) {
      cursor = el('<div class="jay" aria-hidden="true"><svg width="26" height="28" viewBox="0 0 26 28"><path d="M3 2l19 11.5-8.8 1.9L9 24z" fill="#1d0f18" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg><b>Jay</b></div>');
      bar = el('<div class="run"><span class="run-time"></span><p class="run-text"></p><button type="button" class="run-stop">Stop</button></div>');
      document.body.appendChild(cursor); document.body.appendChild(bar);
      bar.querySelector('button').addEventListener('click', function () { if (running) running.stop = true; });
    }
    var run = running = { stop: false }, label = button.textContent;
    var halt = function (e) { if (e.isTrusted) run.stop = true; };
    root.addEventListener('pointerdown', halt, true);
    button.textContent = 'Stop';
    document.documentElement.classList.add('is-running');
    var b = button.getBoundingClientRect();
    cursor._x = b.left + b.width / 2; cursor._y = b.top + b.height / 2;
    cursor.style.transform = 'translate(' + cursor._x + 'px,' + cursor._y + 'px)';
    function caption(time, text) {
      bar.querySelector('.run-time').textContent = time || '';
      bar.querySelector('.run-text').textContent = text;
      announce(text);
      if (!reduce) bar.querySelector('.run-text').animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: EASE });
    }
    bar.classList.add('is-on');
    if (!reduce) cursor.classList.add('is-on');
    var chain = Promise.resolve();
    steps.forEach(function (s) {
      chain = chain.then(function () {
        if (run.stop) return;
        caption(s.time, s.say);
        return Promise.resolve(act(s, run)).then(function () { return run.stop ? 0 : wait(s.hold || (reduce ? 1500 : 620)); });
      });
    });
    return chain.then(function () { if (!run.stop && finale) { caption(finale.time, finale.say); if (finale.fn) finale.fn(); return wait(3600); } }).catch(function (e) { console.error(e); }).then(function () {
      running = null;
      root.removeEventListener('pointerdown', halt, true);
      button.textContent = label;
      document.documentElement.classList.remove('is-running');
      cursor.classList.remove('is-on');
      bar.classList.remove('is-on');
    });
  }

  /* The board ------------------------------------------------------------- */
  function board(root, o) {
    var cards = [], cols = {}, held = null;
    root.classList.add('kb');
    root.style.setProperty('--cols', o.columns.length);
    root.innerHTML = '';
    o.columns.forEach(function (c) {
      var n = el('<section class="kb-col" aria-label="' + esc(c.title) + '"><h3 class="kb-title"><span>' + esc(c.title) + '</span><b class="kb-count">0</b></h3><ul class="kb-list" role="list"></ul><p class="kb-empty">' + esc(c.empty || 'Drop a card here') + '</p></section>');
      if (c.goal) n.classList.add('kb-col--goal');
      root.appendChild(n);
      cols[c.id] = { def: c, node: n, list: n.querySelector('ul'), count: n.querySelector('.kb-count') };
    });
    function nodes() { return cards.map(function (c) { return c.el; }); }
    function byEl(n) { return cards.find(function (c) { return c.el === n; }); }
    function get(id) { return cards.find(function (c) { return c.id === id; }); }

    function paint(c) {
      var had = c.el.contains(document.activeElement) && document.activeElement.className;
      c.el.innerHTML = o.render(c);
      c.el.style.setProperty('--tone', c.tone || 'var(--line)');
      if (had) { var f = c.el.querySelector('.' + had.split(' ')[0]); if (f) f.focus({ preventScroll: true }); }
    }
    function refresh() {
      o.columns.forEach(function (c) {
        var n = cards.filter(function (x) { return x.col === c.id; }).length;
        var k = cols[c.id];
        if (k.count.textContent !== String(n)) {
          k.count.textContent = n;
          if (!reduce) k.count.animate([{ transform: 'scale(1.45)' }, { transform: 'none' }], { duration: 300, easing: EASE });
        }
        k.node.classList.toggle('is-empty', !n);
      });
      if (o.stats) o.stats(cards);
    }
    function moved(c, from, quiet) {
      if (c.col !== from) {
        if (o.onMove) o.onMove(c, from, api);
        paint(c);
        if (!quiet) announce(c.title + ' moved to ' + cols[c.col].def.title);
        if (cols[c.col].def.goal) { var r = c.el.getBoundingClientRect(); paper(r.left + r.width / 2, r.top + 30, o.scraps || 22); }
      }
      refresh();
    }
    function moveTo(c, col, atEnd) {
      var from = c.col, list = cols[col].list, focus = c.el.contains(document.activeElement);
      flip(nodes(), function () { c.col = col; if (atEnd) list.appendChild(c.el); else list.insertBefore(c.el, list.firstChild); }, c.el);
      if (focus) c.el.querySelector('.kc-open').focus({ preventScroll: true });
      moved(c, from);
    }

    function locate(x, y) {
      var best = null, d = 1e9;
      o.columns.forEach(function (c) {
        var r = cols[c.id].node.getBoundingClientRect(), k = x < r.left ? r.left - x : x > r.right ? x - r.right : 0;
        if (k < d) { d = k; best = c.id; }
      });
      var list = cols[best].list, top = list.getBoundingClientRect().top, before = null;
      Array.prototype.some.call(list.children, function (n) {
        if (n !== held.card.el && y < top + n.offsetTop - list.offsetTop + n.offsetHeight / 2) { before = n; return true; }
        return false;
      });
      if (held.card.col === best && held.before === before) return;
      held.before = before;
      flip(nodes().filter(function (n) { return n !== held.card.el; }), function () { held.card.col = best; list.insertBefore(held.card.el, before); });
      o.columns.forEach(function (c) { cols[c.id].node.classList.toggle('is-over', c.id === best); });
    }
    function start(node, x, y) {
      var c = byEl(node);
      held = { card: c, from: c.col, next: node.nextSibling, before: undefined, copy: lift(node, x, y) };
      node.classList.add('is-ghost');
      root.classList.add('is-busy');
      held.copy.onframe = function () { if (held && !held.auto) edge(root, held.copy.x, held.copy.y); if (held) locate(held.copy.x, held.copy.y); };
    }
    function end(cancel) {
      var h = held, c = h.card;
      h.copy.onframe = null;
      held = null;
      if (cancel) flip(nodes(), function () { c.col = h.from; cols[h.from].list.insertBefore(c.el, h.next && h.next.parentNode === cols[h.from].list ? h.next : null); });
      o.columns.forEach(function (k) { cols[k.id].node.classList.remove('is-over'); });
      if (c.el._flip) { c.el._flip.cancel(); c.el._flip = null; }
      return h.copy.land(c.el.getBoundingClientRect()).then(function () {
        c.el.classList.remove('is-ghost');
        root.classList.remove('is-busy');
        moved(c, h.from);
      });
    }
    draggable(root, {
      pick: function (t) { return t.closest('.kc-quick') || running ? null : t.closest('.kc'); },
      start: start,
      move: function (x, y) { if (held) held.copy.move(x, y); },
      end: end
    });

    function open(c) {
      var move = '<div class="sheet-move" role="group" aria-label="Move to">' + o.columns.map(function (k) {
        return '<button type="button" data-to="' + k.id + '"' + (k.id === c.col ? ' aria-pressed="true"' : ' aria-pressed="false"') + '>' + esc(k.title) + '</button>';
      }).join('') + '</div>';
      openSheet(o.detail(c) + '<p class="sheet-label">Move to</p>' + move, function (s) {
        s.querySelectorAll('[data-to]').forEach(function (b) {
          b.addEventListener('click', function () { s.close(); if (b.dataset.to !== c.col) moveTo(c, b.dataset.to); });
        });
        if (o.bind) o.bind(c, s, api);
      });
    }
    root.addEventListener('click', function (e) {
      var n = e.target.closest('.kc');
      if (!n) return;
      var c = byEl(n);
      if (e.target.closest('.kc-quick')) { if (!running) o.quick(c, api); } else if (e.target.closest('.kc-open')) open(c);
    });
    root.addEventListener('keydown', function (e) {
      var n = e.target.closest('.kc');
      if (!n || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')) return;
      var c = byEl(n), i = o.columns.findIndex(function (k) { return k.id === c.col; }) + (e.key === 'ArrowRight' ? 1 : -1);
      e.preventDefault();
      if (o.columns[i]) moveTo(c, o.columns[i].id);
    });

    function reset() {
      if (running) running.stop = true;
      cards.forEach(function (c) { c.el.remove(); });
      cards = o.cards().map(function (c) {
        c.el = el('<li class="kc"></li>');
        paint(c);
        cols[c.col].list.appendChild(c.el);
        return c;
      });
      refresh();
      deal();
    }
    // Cards are dealt out from one pile
    function deal() {
      if (reduce) return;
      var b = root.getBoundingClientRect(), px = b.left + Math.min(b.width, innerWidth) / 2, py = b.top + 140;
      cards.forEach(function (c, i) {
        var r = c.el.getBoundingClientRect();
        c.el.animate([
          { transform: 'translate(' + (px - r.left - r.width / 2) + 'px,' + (py - r.top) + 'px) rotate(' + ((i * 37) % 24 - 12) + 'deg)' },
          { transform: 'none' }
        ], { duration: 620, delay: 90 + i * 32, easing: 'cubic-bezier(0.2,0.9,0.25,1)', fill: 'backwards' });
      });
    }
    // One step of the show: pick up a card, carry it over, put it down
    function perform(s, run) {
      var c = get(s.id);
      if (!c) return;
      if (reduce) { if (s.act) s.act(c, api); if (s.to && c.col !== s.to) moveTo(c, s.to); return; }
      var target = cols[s.to];
      root.classList.add('is-busy');
      return inView(c.el).then(function () {
        var r = c.el.getBoundingClientRect(), b = root.getBoundingClientRect();
        if (r.left < b.left || r.right > b.right) return sideways(root, c.el.closest('.kb-col').getBoundingClientRect().left - b.left - 18);
      }).then(function () {
        var r = c.el.getBoundingClientRect();
        return glide(r.left + r.width * 0.62, r.top + Math.min(r.height / 2, 60), 420);
      }).then(function () {
        if (run.stop) return;
        cursor.classList.add('is-grab');
        start(c.el, cursor._x, cursor._y);
        held.auto = true;
        var t = target.node.getBoundingClientRect(), b = root.getBoundingClientRect(), w = Promise.resolve();
        if (t.left < b.left || t.right > b.right) w = sideways(root, target.node.closest('.kb-col').getBoundingClientRect().left - b.left - 18);
        if (t.top < 60) w = w.then(function () { return inView(target.node.querySelector('.kb-title') || target.node); });
        return w.then(function () {
          var q = target.list.getBoundingClientRect();
          return glide(q.left + q.width * 0.55, clamp(q.top + 24, 110, innerHeight - 130), 560, function (x, y) { if (held) held.copy.move(x, y); });
        }).then(function () { return wait(run.stop ? 0 : 130); }).then(function () {
          if (!held) return;
          cursor.classList.remove('is-grab');
          if (run.stop) return end(true);
          if (s.act) s.act(c, api);
          return end(false);
        });
      }).then(function () { root.classList.remove('is-busy'); });
    }

    var api = { get: get, paint: paint, refresh: refresh, moveTo: moveTo, reset: reset, perform: perform, cards: function () { return cards; }, column: function (id) { return cols[id].node; } };
    reset();
    return api;
  }

  // Hooks up "Watch me run it" and "Start over" for a board
  function controls(api, root, steps, finale) {
    var watch = document.querySelector('[data-watch]'), again = document.querySelector('[data-reset]');
    if (again) again.addEventListener('click', function () { api.reset(); announce('Board reset'); });
    if (watch) watch.addEventListener('click', function () {
      if (running) { running.stop = true; return; }
      api.reset();
      wait(reduce ? 0 : 1000).then(function () { return inView(root.querySelector('.kb-title') || root); }).then(function () {
        show(root, watch, steps, api.perform, finale);
      });
    });
  }

  return {
    reduce: reduce, el: el, esc: esc, wait: wait, clamp: clamp, tween: tween, paper: paper, announce: announce, toast: toast,
    lift: lift, edge: edge, draggable: draggable, sheet: openSheet, show: show, glide: glide, inView: inView, sideways: sideways, board: board, controls: controls,
    cursor: function () { return cursor; }, busy: function () { return !!running; }, stop: function () { if (running) running.stop = true; }
  };
})();
