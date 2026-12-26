/* Homepage motion. Nothing here is needed to read the page: with reduced motion
   or no JavaScript the content is laid out normally and stays still. */
(function () {
  'use strict';
  var root = document.documentElement;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  // Copy button (works with or without motion)
  var copy = $('[data-copy]');
  if (copy && navigator.clipboard) {
    copy.hidden = false;
    copy.addEventListener('click', function () {
      navigator.clipboard.writeText(copy.dataset.copy).then(function () {
        copy.textContent = 'Copied';
        setTimeout(function () { copy.textContent = 'Copy my email'; }, 1800);
      });
    });
  }

  var hero = $('[data-hero]'), header = $('.site-header');
  var past = function () { header.classList.toggle('is-past', hero.getBoundingClientRect().bottom < 60); };
  addEventListener('scroll', past, { passive: true });
  past();

  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  root.classList.add('motion');

  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var ramp = function (v, a, b) { return clamp((v - a) / (b - a), 0, 1); };
  var ease = function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var seed = 11;
  var rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  /* 1. Papers ------------------------------------------------------------- */
  var TYPES = [
    ['mail', 'Inbox', ['Re: invoice question', 'Can we move Thu?', 'Docs to review', 'Following up again', 'New consultation', 'Is this still on?', 'Quick question', 'Sorry, one more']],
    ['cal', 'Calendar', ['Mediation, Tue 10', 'Client call, 2:30', 'Board prep, Wed', 'Double-booked', 'Team stand-up', 'Consult, Fri 1:00', 'Hearing, 9:00', 'Focus block']],
    ['bill', 'Billing', ['Invoice, 30 days', 'Trust is low', 'Replenish $4,600', 'Payment received', 'Unbilled time', 'Retainer due', 'Balance: $1,140', 'Send statement']],
    ['call', 'Calls', ['Call back, line 2', 'Missed call (3)', 'No-show, try again', 'Voicemail, 1:12', 'Webinar lead', 'Left a message', 'Booked for Mon', 'Ask about Friday']]
  ];
  var W = 190, H = 128;
  var stage = $('.stage'), box = $('[data-papers]'), text = $('[data-hero-copy]');
  var portrait = $('[data-portrait]'), out = $('[data-out]'), outIn = out.firstElementChild;
  var sortBtn = $('[data-sort]'), see = $('[data-see]'), plate = $('[data-plate]'), intro = [$('.hero-lead'), $('.hero-actions')];
  var papers = [], labels = [], vw, vh, outW, small, drop = 0, h1 = $('h1', text), pointer = { x: -999, y: -999, vx: 0, vy: 0 };

  function build() {
    box.textContent = ''; papers = []; labels = [];
    var per = small ? 4 : 8;
    TYPES.forEach(function (t, c) {
      var l = document.createElement('div');
      l.className = 'pile-label'; l.textContent = t[1];
      box.appendChild(l); labels.push(l);
      for (var r = 0; r < per; r++) {
        var el = document.createElement('div');
        el.className = 'paper paper--' + t[0];
        el.innerHTML = '<b></b><i></i><i></i>';
        el.firstChild.textContent = t[2][r];
        box.appendChild(el);
        papers.push({ el: el, c: c, r: r, ox: 0, oy: 0, vx: 0, vy: 0, d: rnd(), ph: rnd() * 6.28 });
      }
    });
  }

  function layout() {
    var wasSmall = small;
    vw = stage.clientWidth; vh = stage.clientHeight; small = vw < 768 || vw / vh < 0.85;
    if (small !== wasSmall) build();
    out.style.width = ''; outIn.style.transform = ''; outW = outIn.offsetWidth;
    var tb = text.offsetTop + text.offsetHeight;
    var hb = h1.offsetTop + h1.offsetHeight;
    var hh = h1.offsetHeight;
    // On wide screens the head comes up in front of the headline
    var pw = small ? Math.min(vw * 1.16, vh - hb - 20 - (H + 132) * (vw - 52) / 4 / W) : Math.min(vh - hb + hh * 0.34, vw * 0.52);
    pw = Math.max(pw, 200);
    portrait.style.width = pw + 'px';
    // On tall screens the headline drops to meet the portrait
    drop = small ? 0 : Math.max(0, vh - pw + hh * 0.34 - hb);
    var hd = hb + drop;

    // Sorted: four piles, two each side of the portrait (one row above it on phones)
    var pad = small ? 14 : Math.max(24, vw * 0.03), gap = small ? 8 : 16;
    var mid = small ? 0 : pw * 0.86;
    var colW = small ? (vw - pad * 2 - gap * 3) / 4 : Math.min(230, (vw - mid - pad * 2 - gap * 2) / 4);
    var s = colW / W, per = small ? 4 : 8;
    var top = small ? hb + 44 : hd + Math.max(44, vh * 0.06);
    var step = small ? 44 * s : Math.min(66 * s, (vh - top + 12 - H * s) / (per - 1));
    if (!small) top = Math.max(top, vh + 12 - H * s - step * (per - 1));
    var side = (vw - mid) / 2;
    var x = function (c) {
      if (small) return pad + c * (colW + gap);
      var inner = colW * 2 + gap, l = Math.max(pad, (side - inner) * 0.6);
      return c < 2 ? l + c * (colW + gap) : vw - l - inner + (c - 2) * (colW + gap);
    };
    labels.forEach(function (l, c) { l.style.transform = 'translate(' + x(c) + 'px,' + (top - (small ? 22 : 32)) + 'px)'; });

    // Loose: spread on a jittered grid, thinned where the words are
    var ms = small ? clamp(vw / 620, 0.62, 1) : clamp(vw / 1350, 0.8, 1.15);
    var cols = small ? 4 : 8, rows = Math.ceil(papers.length / cols);
    var order = papers.map(function (p, i) { return i; }).sort(function (a, b) { return papers[a].d - papers[b].d; });
    order.forEach(function (pi, i) {
      var p = papers[pi];
      var gx = (i % cols + 0.5 + (rnd() - 0.5) * 0.9) / cols, gy = (Math.floor(i / cols) + 0.5 + (rnd() - 0.5) * 0.9) / rows;
      var cx = gx * vw, cy = lerp(60, vh, gy);
      // push papers out of the paragraph and button area
      var ty0 = hb - 10, ty1 = tb + 24, half = Math.min(300, vw * 0.5);
      if (cy > ty0 - 50 && cy < ty1 + 50 && Math.abs(cx - vw / 2) < half + 90) {
        if (small) cy = ty1 + 60 + rnd() * (vh - ty1 - 80);
        else cx = cx < vw / 2 ? rnd() * Math.max(40, vw / 2 - half - 90) : vw - rnd() * Math.max(40, vw / 2 - half - 90);
      }
      p.mx = cx; p.my = cy; p.ms = ms * lerp(0.85, 1.12, rnd());
      p.mr = (rnd() - 0.5) * 80; p.tx = (rnd() - 0.5) * 60; p.ty = (rnd() - 0.5) * 70;
      p.sx = x(p.c) + colW / 2; p.sy = top + p.r * step + H * s / 2; p.ss = s;
      p.el.style.zIndex = 10 + p.r;
    });
  }

  var shown = 0, start = performance.now(), last = start, heroOn = true, drag = null;
  function progress() {
    var r = hero.getBoundingClientRect();
    return clamp(-r.top / (r.height - vh), 0, 1);
  }
  function frame(now) {
    if (!heroOn) return;
    var dt = Math.min(2, (now - last) / 16.67); last = now;
    shown += (progress() - shown) * (1 - Math.pow(0.86, dt));
    var t = (now - start) / 1000;
    papers.forEach(function (p) {
      var k = ease(ramp(shown, 0.06 + p.d * 0.24, 0.42 + p.d * 0.24));
      var fall = 1 - Math.pow(1 - ramp(t, p.d * 0.7, p.d * 0.7 + 0.9), 3);
      var loose = 1 - k;
      if (drag !== p) {
        var px = lerp(p.mx, p.sx, k) + p.ox - pointer.x, py = lerp(p.my, p.sy, k) + p.oy - pointer.y;
        var d = Math.sqrt(px * px + py * py) || 1, reach = small ? 0 : 170;
        if (d < reach) { var f = (1 - d / reach) * 5 * loose * dt; p.vx += px / d * f + pointer.vx * 0.03 * loose; p.vy += py / d * f + pointer.vy * 0.03 * loose; }
        p.vx += -p.ox * 0.02 * dt; p.vy += -p.oy * 0.02 * dt;
        var damp = Math.pow(0.9, dt); p.vx *= damp; p.vy *= damp;
        p.ox += p.vx * dt; p.oy += p.vy * dt;
      }
      var arc = Math.sin(k * Math.PI);
      var cx = lerp(p.mx, p.sx, k) + p.ox + Math.sin(t * 0.7 + p.ph) * 7 * loose;
      var cy = lerp(p.my, p.sy, k) + p.oy + Math.cos(t * 0.6 + p.ph) * 9 * loose - arc * 70 - (1 - fall) * vh * 1.2;
      var s = lerp(p.ms, p.ss, k) * (1 + arc * 0.18);
      p.el.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0) rotateX(' + (p.tx * (arc * 1.6 + loose * 0.35)).toFixed(1) + 'deg) rotateY(' + (p.ty * (arc * 1.6 + loose * 0.35)).toFixed(1) + 'deg) rotate(' + (p.mr * loose + (1 - fall) * 120 + p.vx * 1.4).toFixed(1) + 'deg) scale(' + s.toFixed(3) + ') translate(-50%,-50%)';
    });
    pointer.vx *= 0.8; pointer.vy *= 0.8;

    // "without" loses its "out"
    var o = ease(ramp(shown, 0.36, 0.54));
    out.style.width = (outW * (1 - o)).toFixed(1) + 'px';
    outIn.style.transform = 'translateY(' + (o * vh) + 'px) rotate(' + (o * 70) + 'deg)';
    outIn.style.opacity = o < 0.95 ? 1 : 0;
    var up = ramp(shown, 0.5, 0.8); up = 1 - Math.pow(1 - up, 3);
    portrait.style.transform = 'translate(-50%,' + ((1 - up) * 105).toFixed(2) + '%)';
    h1.style.transform = drop ? 'translateY(' + (drop * up).toFixed(1) + 'px)' : '';
    var lab = ramp(shown, 0.66, 0.78);
    labels.forEach(function (l) { l.style.opacity = lab; });
    var gone = ramp(shown, 0.34, 0.46);
    text.style.zIndex = gone < 1 ? 60 : 4; // words above the papers, then behind the portrait
    intro.forEach(function (el) { el.style.opacity = 1 - gone; el.style.visibility = gone === 1 ? 'hidden' : ''; });
    var pl = ramp(shown, 0.72, 0.88); pl = 1 - Math.pow(1 - pl, 3);
    plate.style.transform = 'translate(-50%,' + ((1 - pl) * 180) + '%)';
    plate.style.visibility = pl > 0.02 ? 'visible' : 'hidden';
    requestAnimationFrame(frame);
  }

  sortBtn.hidden = false; see.hidden = true;
  sortBtn.addEventListener('click', function () {
    var from = scrollY, to = hero.offsetTop + (hero.offsetHeight - vh) * 0.9, t0 = performance.now(), go = true;
    var stop = function () { go = false; };
    addEventListener('wheel', stop, { once: true, passive: true });
    addEventListener('touchstart', stop, { once: true, passive: true });
    addEventListener('keydown', stop, { once: true });
    (function run(n) {
      var k = clamp((n - t0) / 2600, 0, 1);
      if (!go) return;
      scrollTo({ top: lerp(from, to, k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2), behavior: 'instant' });
      if (k < 1) requestAnimationFrame(run); else setTimeout(function () { $('a', plate).focus({ preventScroll: true }); }, 350);
    })(t0);
  });

  stage.addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse') return;
    var r = stage.getBoundingClientRect(), nx = e.clientX - r.left, ny = e.clientY - r.top;
    if (pointer.x > -900) { pointer.vx = nx - pointer.x; pointer.vy = ny - pointer.y; }
    if (drag) { drag.ox += pointer.vx; drag.oy += pointer.vy; drag.vx = pointer.vx; drag.vy = pointer.vy; }
    pointer.x = nx; pointer.y = ny;
  });
  stage.addEventListener('pointerleave', function () { pointer.x = pointer.y = -999; drag = null; });
  stage.addEventListener('pointerdown', function (e) {
    var el = e.target.closest && e.target.closest('.paper');
    if (!el || e.pointerType !== 'mouse') return;
    e.preventDefault();
    drag = papers.filter(function (p) { return p.el === el; })[0];
  });
  addEventListener('pointerup', function () { drag = null; });

  /* 2. Reveals ------------------------------------------------------------ */
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -12% 0px' });
  $$('.big-list > div, [data-rise], .timeline li').forEach(function (el) { io.observe(el); });

  // The "who I work best with" sentence inks in word by word
  var fit = $('.fit-main');
  fit.innerHTML = fit.textContent.trim().split(/\s+/).map(function (w) { return '<span class="word">' + w + '</span>'; }).join(' ');
  var words = $$('.word', fit);

  /* 3. Scroll-linked: request steps, folder screenshots, words -------------- */
  var follow = $('[data-follow]'), shots = $$('.folder-shot'), queued = false;
  function onScroll() {
    queued = false;
    var h = innerHeight, r = follow.getBoundingClientRect();
    if (r.bottom > 0 && r.top < h) {
      var k = clamp(-r.top / (r.height - h), 0, 1);
      follow.dataset.step = r.top > h * 0.35 ? 0 : clamp(Math.floor(k * 4.2) + 1, 1, 4);
    }
    shots.forEach(function (el) {
      var b = el.parentNode.getBoundingClientRect();
      if (b.top > h * 1.2 || b.bottom < 0) return;
      var q = 1 - ramp(b.top, h * 0.12, h * 0.95);
      el.style.transform = q === 1 ? '' : 'perspective(1100px) translateY(' + ((1 - q) * 70) + 'px) rotateX(' + ((1 - q) * 38) + 'deg) scale(' + (0.9 + q * 0.1) + ')';
    });
    var f = fit.getBoundingClientRect(), on = ramp(h * 0.86 - f.top, 0, f.height + h * 0.3) * words.length;
    words.forEach(function (w, i) { w.classList.toggle('is-on', i < on); });
  }
  addEventListener('scroll', function () { if (!queued) { queued = true; requestAnimationFrame(onScroll); } }, { passive: true });

  /* 4. Tool badges -------------------------------------------------------- */
  var pit = $('[data-pit]'), balls = [], pitOn = false, still = 0, held = null, pw, ph, pp = { x: -999, y: -999 };
  function pitSize() { pw = pit.clientWidth; ph = pit.clientHeight; still = 0; }
  function pitFrame() {
    if (!pitOn) return;
    var moving = 0;
    for (var n = 0; n < 2; n++) {
      balls.forEach(function (b) {
        if (b === held) { b.vx = (pp.x - b.x) * 0.3; b.vy = (pp.y - b.y) * 0.3; }
        else { b.vy += 0.32; }
        b.vx *= 0.99; b.vy *= 0.99; b.x += b.vx; b.y += b.vy;
        if (b.x < b.r) { b.x = b.r; b.vx *= -0.4; }
        if (b.x > pw - b.r) { b.x = pw - b.r; b.vx *= -0.4; }
        if (b.y > ph - b.r) { b.y = ph - b.r; b.vy *= -0.32; b.vx *= 0.94; }
      });
      for (var i = 0; i < balls.length; i++) for (var j = i + 1; j < balls.length; j++) {
        var a = balls[i], c = balls[j], dx = c.x - a.x, dy = c.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 1, o = a.r + c.r - d;
        if (o > 0) {
          dx /= d; dy /= d;
          a.x -= dx * o / 2; a.y -= dy * o / 2; c.x += dx * o / 2; c.y += dy * o / 2;
          var v = (c.vx - a.vx) * dx + (c.vy - a.vy) * dy;
          if (v < 0) { v *= 0.62; a.vx += dx * v; a.vy += dy * v; c.vx -= dx * v; c.vy -= dy * v; }
        }
      }
    }
    balls.forEach(function (b) {
      var m = Math.abs(b.x - b.lx) + Math.abs(b.y - b.ly); moving = Math.max(moving, m); b.lx = b.x; b.ly = b.y;
      b.a = lerp(b.a, clamp(b.vx * 5, -28, 28), 0.08);
      b.el.style.transform = 'translate(' + (b.x - b.r).toFixed(1) + 'px,' + (b.y - b.r).toFixed(1) + 'px) rotate(' + b.a.toFixed(1) + 'deg)';
    });
    still = moving < 0.35 && !held ? still + 1 : 0;
    if (still > 90) { pitOn = false; return; }
    requestAnimationFrame(pitFrame);
  }
  function wake() { still = 0; if (!pitOn) { pitOn = true; requestAnimationFrame(pitFrame); } }
  function pitStart() {
    pit.classList.add('is-live'); pitSize();
    balls = $$('.tool', pit).map(function (el, i) {
      var r = el.offsetWidth / 2;
      return { el: el, r: r, x: r + rnd() * (pw - 2 * r), y: -r - i * r * 0.9, vx: (rnd() - 0.5) * 5, vy: 0, a: (rnd() - 0.5) * 40, lx: 0, ly: 0 };
    });
    balls.forEach(function (b) { b.el.style.transform = 'translate(' + b.x + 'px,-300px)'; });
  }
  pitStart();
  var pitSeen = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { pitSeen.disconnect(); wake(); } }, { threshold: 0.35 });
  pitSeen.observe(pit);
  pit.addEventListener('pointermove', function (e) {
    var r = pit.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    var dx = x - pp.x, dy = y - pp.y; pp.x = x; pp.y = y;
    if (held) { wake(); return; }
    if (e.pointerType !== 'mouse' || Math.abs(dx) + Math.abs(dy) > 300) return;
    balls.forEach(function (b) {
      var d = Math.sqrt((b.x - x) * (b.x - x) + (b.y - y) * (b.y - y));
      if (d < b.r) { b.vx += dx * 0.25; b.vy += dy * 0.25 - 0.6; wake(); }
    });
  });
  pit.addEventListener('pointerdown', function (e) {
    var el = e.target.closest('.tool'); if (!el || e.pointerType !== 'mouse') return;
    e.preventDefault(); held = balls.filter(function (b) { return b.el === el; })[0]; wake();
  });
  addEventListener('pointerup', function () { held = null; });
  pit.addEventListener('pointerleave', function () { held = null; });

  /* 5. Email letters lift under the pointer --------------------------------- */
  var mail = $('[data-letters]');
  mail.setAttribute('aria-label', mail.textContent);
  mail.innerHTML = mail.textContent.split('').map(function (c) { return '<span class="letter" aria-hidden="true">' + c + '</span>'; }).join('');
  var letters = $$('.letter', mail);
  mail.addEventListener('pointermove', function (e) {
    letters.forEach(function (l) {
      var c = l.offsetLeft + l.offsetWidth / 2 + mail.offsetParent.getBoundingClientRect().left;
      var k = Math.max(0, 1 - Math.abs(e.clientX - c) / 190);
      l.style.transform = 'translateY(' + (-k * k * 34).toFixed(1) + 'px) rotate(' + ((e.clientX < c ? 1 : -1) * k * 5).toFixed(1) + 'deg)';
    });
  });
  mail.addEventListener('pointerleave', function () { letters.forEach(function (l) { l.style.transform = ''; }); });

  /* Start ----------------------------------------------------------------- */
  var ready = function () { layout(); onScroll(); last = performance.now(); requestAnimationFrame(frame); };
  new IntersectionObserver(function (es) {
    var was = heroOn; heroOn = es[0].isIntersecting;
    if (heroOn && !was) { last = performance.now(); requestAnimationFrame(frame); }
  }).observe(hero);
  var lw = innerWidth;
  addEventListener('resize', function () {
    if (innerWidth === lw && matchMedia('(pointer: coarse)').matches) return; // phone address bar
    lw = innerWidth; layout(); pitSize(); wake(); onScroll();
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(ready); else ready();
})();
