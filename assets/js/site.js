/* Shared behaviour: accessible mobile menu + one quiet reveal.
   Every page is fully usable without this file. */
(function () {
  'use strict';

  // Mobile menu (disclosure pattern)
  var toggle = document.querySelector('.menu-toggle');
  var nav = document.getElementById('site-nav');
  if (toggle && nav) {
    var setOpen = function (open) {
      toggle.setAttribute('aria-expanded', String(open));
      nav.classList.toggle('is-open', open);
    };
    toggle.addEventListener('click', function () {
      setOpen(toggle.getAttribute('aria-expanded') !== 'true');
    });
    nav.addEventListener('click', function (event) {
      if (event.target.closest('a')) setOpen(false);
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setOpen(false);
        toggle.focus();
      }
    });
    var desktop = window.matchMedia('(min-width: 48rem)');
    var onChange = function (e) { if (e.matches) setOpen(false); };
    if (desktop.addEventListener) desktop.addEventListener('change', onChange);
    else if (desktop.addListener) desktop.addListener(onChange);
  }

  // Reveal: only for a few marked blocks, never when reduced motion is requested
  var targets = document.querySelectorAll('[data-reveal]');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!targets.length || reduce || !('IntersectionObserver' in window)) return;
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        io.unobserve(entry.target);
      }
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });
  targets.forEach(function (el) {
    el.classList.add('reveal');
    io.observe(el);
  });
})();

/* Before and after slider: works with mouse, touch and arrow keys */
(function () {
  var box = document.querySelector('[data-compare]');
  if (!box) return;
  var range = box.querySelector('input'), touched = false;
  function set(v) { box.style.setProperty('--x', v + '%'); range.setAttribute('aria-valuetext', Math.round(v) + '% old, ' + Math.round(100 - v) + '% new'); }
  range.addEventListener('input', function () { touched = true; set(+range.value); });
  range.addEventListener('pointerdown', function () { touched = true; });
  // One sweep the first time it is seen: the old page gives way to the new one
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  range.value = 92; set(92);
  var io = new IntersectionObserver(function (es) {
    if (!es[0].isIntersecting) return;
    io.disconnect();
    var t0 = performance.now() + 500;
    requestAnimationFrame(function step(now) {
      if (touched) return;
      var k = Math.min(1, Math.max(0, (now - t0) / 1600)), e = 1 - Math.pow(1 - k, 4), v = 92 - 62 * e;
      range.value = v; set(v);
      if (k < 1) requestAnimationFrame(step);
    });
  }, { threshold: 0.55 });
  io.observe(box);
})();
