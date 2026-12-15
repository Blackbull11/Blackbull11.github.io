/* ============================================================
   Andrea Signoretti, portfolio interactions
   intro (once per session) · nav voyage boat + active link
   (the hero's spiking network lives in hero-net.js)
   No libraries. Transform/opacity only. rAF-throttled.
   ============================================================ */
(function () {
  'use strict';
  var root = document.documentElement;
  root.classList.add('js');
  var REDUCE = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var IO = 'IntersectionObserver' in window;

  /* ---------- Preloader: title card, one wave passage, then fade out ----------
     Played once per browser session: an inline script in <head> adds .seen to
     <html> when the flag is already set, and the CSS hides the panel at once. */
  var pre = document.getElementById('preloader');
  if (pre && root.classList.contains('seen')) { pre.parentNode.removeChild(pre); pre = null; }
  try { sessionStorage.setItem('intro', '1'); } catch (e) {}
  if (pre) {
    var plVid = pre.querySelector('.pl-video');
    var revealed = false;
    var hide = function () {
      pre.style.display = 'none';
      if (plVid) { plVid.pause(); plVid.removeAttribute('src'); plVid.load(); }
    };
    var reveal = function () {
      if (revealed) return; revealed = true;
      if (REDUCE) { hide(); return; }
      pre.classList.add('done');
      pre.addEventListener('transitionend', function (e) {
        if (e.target === pre && e.propertyName === 'opacity') hide();
      });
      setTimeout(hide, 1000);            // fallback if transitionend is missed
    };

    /* Fade the footage in only once it can actually paint, so a slow decode
       shows plain paper rather than a black frame. The video is muted +
       playsinline, but a blocked play() must not strand the panel: the
       mist fill stands in and the timers below still run. */
    if (plVid) {
      var showVid = function () { plVid.classList.add('ready'); };
      if (plVid.readyState >= 2) showVid();
      else plVid.addEventListener('loadeddata', showVid, { once: true });
    }

    /* The title card holds for TITLE ms (name in, rule drawn), then the
       footage starts underneath it and the incoming wave wipes the card away.
       FRONT is the leading edge of the wave's body, measured off the clip:
       [clip seconds, fraction of the video's width]. The crest's foam runs
       about BAND of the width ahead of the body, so the card is fully clear
       behind the body and fully opaque ahead of the foam. The wave has swept
       off the frame by PASS seconds of clip time (the rest of the clip is
       blank sky before it loops), so the panel fades out there. */
    var TITLE = 1500, PASS = 1.2, BAND = 0.2;
    var FRONT = [[0.17, 0], [0.2, 0.08], [0.267, 0.2], [0.367, 0.32], [0.4, 0.4],
                 [0.5, 0.55], [0.633, 0.72], [0.7, 0.85], [0.833, 0.98], [0.867, 1]];
    var plTitle = pre.querySelector('.pl-title');
    var frontAt = function (t) {
      if (t <= FRONT[0][0]) return FRONT[0][1];
      for (var i = 1; i < FRONT.length; i++) {
        if (t < FRONT[i][0]) {
          var a = FRONT[i - 1], b = FRONT[i];
          return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]);
        }
      }
      return FRONT[FRONT.length - 1][1];
    };
    var wipe = function (t) {
      if (!plTitle || t < FRONT[0][0]) return;
      // map the clip's x onto the panel the way object-fit:cover does
      var pw = pre.clientWidth, ph = pre.clientHeight;
      var ratio = plVid.videoWidth && plVid.videoHeight ? plVid.videoWidth / plVid.videoHeight : 16 / 9;
      var dw = Math.max(pw, ph * ratio), x = (pw - dw) / 2 + frontAt(t) * dw;
      // on a portrait screen the cropped clip is far wider than the panel, so
      // cap the band or it spans the whole screen and reads as a plain fade
      var band = Math.min(BAND * dw, 0.35 * pw);
      plTitle.style.setProperty('--wipe-a', x.toFixed(1) + 'px');
      plTitle.style.setProperty('--wipe-b', (x + band).toFixed(1) + 'px');
    };

    setTimeout(function () {
      if (!plVid) { reveal(); return; }
      var plPlay = plVid.play();
      if (plPlay && plPlay.catch) plPlay.catch(reveal);
      var watch = function () {
        if (revealed) return;
        wipe(plVid.currentTime);
        if (plVid.currentTime >= PASS || plVid.ended) reveal();
        else requestAnimationFrame(watch);
      };
      requestAnimationFrame(watch);
    }, TITLE);
    setTimeout(reveal, TITLE + PASS * 1000 + 1500);   // hard safety: never trap the page
  }

  /* ---------- Voyage: the boat under the nav links + active link ----------
     One stop per nav link, in link order. The boat's x is piecewise linear in
     scroll: it is halfway between two links exactly when the next section reaches
     the reading line, so the link it is nearest is always the active one. The
     footer is too short to ever reach that line, so the last stop is pulled up to
     land just before the page bottoms out.

     What it sails over is a sea rather than a curve: three sharp-crested swells of
     unrelated lengths, so the course never visibly repeats, laid flat at each port
     (a link) and building to full height mid-passage. Its height is a tiny physics
     model: the water can only push the hull up and gravity brings it back down.
     On a slow scroll it hugs the surface; on a brisk one the crests fall away
     faster than gravity can follow, so it launches, flies nose-up, tips over and
     lands with a splash. The sea itself is never drawn. */
  var navList = document.querySelector('.nav-links ul');
  var navLinks = [].slice.call(document.querySelectorAll('.nav-links a'));
  var targets = navLinks.map(function (a) { return document.getElementById(a.getAttribute('href').slice(1)); });
  var voyage = document.querySelector('.voyage');
  var vBoat = document.getElementById('voyageBoat');
  var vSplash = document.getElementById('voyageSplash');
  if (voyage && vBoat && vSplash && navLinks.length > 1 && targets.every(Boolean)) {
    var N = navLinks.length, stopX = [], trackW = 0, activeIdx = -2, V_TAU = Math.PI * 2;
    // Heights are px above the calm-water line, pointing up.
    var SWELLS = [{ a: 2.6, len: 88, ph: 0.0 },     // lengths share no common period
                  { a: 0.8, len: 53, ph: 1.7 },
                  { a: 0.35, len: 37, ph: 4.1 }];
    var PEAK = 1.6;        // > 1 pinches the crests and flattens the troughs
    var CALM = 0.2;        // share of the swell left in port
    var GRAVITY = 400;     // px/s²: a crest only throws the boat once the scroll outruns this
    var CEILING = 9;       // highest the boat may fly, so the mast clears the link underline
    var MAX_PITCH = 18;    // deg
    var HULL_HALF = 9;     // px: half the hull's length at its 25px drawn width
    var SPLASH_AT = 35;    // px/s of closing speed (a ~1.5px drop) that throws spray on landing

    var measureVoyage = function () {
      var vr = voyage.getBoundingClientRect();
      trackW = vr.width;
      var listShown = navList && navList.offsetWidth > 0;
      navLinks.forEach(function (a, k) {
        if (listShown) { var r = a.getBoundingClientRect(); stopX[k] = r.left + r.width / 2 - vr.left; }
        else stopX[k] = trackW * (k + 0.5) / N;   // links folded into the menu: spread evenly
      });
    };

    // Scroll position -> x along the track; also moves the active link.
    var courseX = function () {
      var vh = window.innerHeight, y = window.scrollY, k;
      var maxY = document.documentElement.scrollHeight - vh;
      var probe = vh * 0.45;                  // the reading line, from the viewport top
      // Scroll offset at which each target reaches the reading line.
      var at = targets.map(function (el) { return el.getBoundingClientRect().top + y - probe; });
      at[N - 1] = Math.min(at[N - 1], maxY - Math.min(vh * 0.3, Math.max(0, maxY - at[N - 2]) / 2));
      for (k = N - 2; k >= 0; k--) at[k] = Math.min(at[k], at[k + 1] - 1);

      var act = -1;
      for (k = 0; k < N; k++) if (y >= at[k]) act = k;
      if (act !== activeIdx) {
        activeIdx = act;
        navLinks.forEach(function (a, i) {
          a.classList.toggle('active', i === act);
          if (i === act) a.setAttribute('aria-current', 'location');
          else a.removeAttribute('aria-current');
        });
      }

      // Keyframes (scroll -> x): the track's start at the top of the page, the midpoint
      // before each link as its section takes over, the last link at the bottom.
      var ks = [0], kx = [0];
      for (k = 0; k < N; k++) { ks.push(at[k]); kx.push(((k ? stopX[k - 1] : 0) + stopX[k]) / 2); }
      ks.push(Math.max(maxY, ks[N])); kx.push(stopX[N - 1]);
      for (k = 0; k < ks.length - 1; k++) {
        if (y < ks[k + 1]) {
          var span = ks[k + 1] - ks[k];
          return span > 0 ? kx[k] + (kx[k + 1] - kx[k]) * Math.max(0, (y - ks[k]) / span) : kx[k + 1];
        }
      }
      return kx[kx.length - 1];
    };

    var seaAt = function (x) {
      var h = 0, i, s, c;
      for (i = 0; i < SWELLS.length; i++) {
        s = SWELLS[i];
        c = (1 + Math.cos(x / s.len * V_TAU + s.ph)) / 2;
        h += s.a * (2 * Math.pow(c, PEAK) - 1);
      }
      // how far through the passage between the two neighbouring ports (track start, then links)
      var p0 = 0, p1 = stopX[0];
      for (i = 0; i < N - 1 && x > stopX[i]; i++) { p0 = stopX[i]; p1 = stopX[i + 1]; }
      var u = p1 > p0 ? Math.min(1, Math.max(0, (x - p0) / (p1 - p0))) : 0;
      // squared, so the sea flattens smoothly into each port: a kink there would drop
      // the water out from under the hull and launch it even on the slowest scroll
      var e = Math.sin(Math.PI * u);
      return h * (CALM + (1 - CALM) * e * e);
    };

    var splash = function (x, hs) {
      vSplash.style.transform = 'translate(' + x.toFixed(1) + 'px,' + (-hs).toFixed(1) + 'px)';
      vSplash.classList.remove('go');
      void vSplash.offsetWidth;               // restart the spray animation
      vSplash.classList.add('go');
    };

    var h = 0, v = 0, air = false, pitch = 0, lastX = null, lastHs = 0, lastT = 0, running = false;
    var tick = function (now) {
      var dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
      lastT = now;
      if (!trackW) { running = false; return; }
      var x = courseX();
      var hs = seaAt(x);
      var dx = lastX === null ? 0 : x - lastX;
      var target;

      // A reduced-motion reader, the first frame, or a jump in position (resize, a
      // restored scroll) just sets the boat down on the water.
      if (REDUCE || lastX === null || Math.abs(dx) > 40) {
        h = hs; v = 0; air = false;
      } else {
        var vs = (hs - lastHs) / dt;           // how fast the water under the hull is rising
        v -= GRAVITY * dt;
        h += v * dt;
        if (h > CEILING) { h = CEILING; v = Math.min(v, 0); }
        // on (or pushed up by) the water; the hair of slack stops float noise on a slow
        // scroll from flickering it between sailing and flying
        if (h <= hs + 0.15) {
          if (air && vs - v > SPLASH_AT) splash(x, hs);
          h = hs; v = Math.max(v, vs); air = false;
        } else air = true;
      }

      if (air) {
        // nose along the flight path; atan (not atan2) keeps it sensible sailing astern too
        target = dx ? Math.atan(-v * dt / dx) * 180 / Math.PI : (v > 0 ? -MAX_PITCH : MAX_PITCH);
      } else {
        // the water's slope averaged under the whole hull, so short chop rocks it less
        // than the long swell does
        target = Math.atan(-(seaAt(x + HULL_HALF) - seaAt(x - HULL_HALF)) / (2 * HULL_HALF)) * 180 / Math.PI;
      }
      target = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, target));
      pitch = REDUCE ? target : pitch + (target - pitch) * Math.min(1, dt * (air ? 6 : 18));

      vBoat.style.transform = 'translate(' + x.toFixed(1) + 'px,' + (-h).toFixed(2) + 'px) rotate(' +
        pitch.toFixed(2) + 'deg)';

      var settled = !air && dx === 0 && Math.abs(target - pitch) < 0.1;
      lastX = x; lastHs = hs;
      if (settled) running = false;
      else requestAnimationFrame(tick);
    };
    var sail = function () {
      if (running) return;
      running = true;
      lastT = performance.now();
      requestAnimationFrame(tick);
    };
    var refitVoyage = function () { measureVoyage(); lastX = null; sail(); };
    window.addEventListener('scroll', sail, { passive: true });
    window.addEventListener('resize', refitVoyage, { passive: true });
    window.addEventListener('load', refitVoyage);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(refitVoyage);   // link widths
    measureVoyage();
    sail();
  }

  /* Close mobile menu on link click */
  var menu = document.querySelector('.nav-menu');
  if (menu) {
    menu.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () { menu.removeAttribute('open'); });
    });
  }

})();
