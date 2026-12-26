/* The current time in New York beside the current time in Bacolod. Hidden without JavaScript. */
(function () {
  'use strict';
  var el = document.querySelector('[data-clocks]');
  if (!el || !window.Intl) return;
  var at = function (zone) {
    return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: zone }).format(new Date());
  };
  var tick = function () {
    el.textContent = at('Asia/Manila') + ' here, ' + at('America/New_York') + ' in New York';
    el.hidden = false;
  };
  tick();
  setInterval(tick, 15000);
})();
