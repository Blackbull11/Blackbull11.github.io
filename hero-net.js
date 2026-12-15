/* ============================================================
   Hero: a live spiking network along the bottom of the first screen

   Neurons are scattered over the band, denser towards the bottom,
   and wired to their nearest neighbours plus a few longer fibres.
   Each is a leaky integrator: its potential v decays over TAU_M,
   and every spike that reaches it (after travelling the fibre at
   SPEED) adds W times the sender's synaptic resources. When v
   crosses the neuron's threshold it fires, resets, and stays
   refractory for REF. Each spike uses a share U of the sender's
   resources, which recover over TAU_REC (short-term depression):
   fresh synapses carry an avalanche across the band, spent ones
   stop it, and recovery sets up the next one. A few neurons fire
   on their own (rate MU), and the cursor fires the ones it passes.

   Same family of model as the Research figure (brain.js).
   No libraries. Paused off-screen and in background tabs.
   Reduced motion: one still frame.
   ============================================================ */
(function () {
  'use strict';

  /* ---------- Model ---------- */
  var TAU_M = 0.3;      // s, leak of the membrane potential
  var W = 0.85;         // jump a full-strength spike leaves in each target
  var TH_LO = 0.55, TH_HI = 1.35;   // firing thresholds, spread across neurons
  var REF = 0.35;       // s, refractory period
  var U = 0.6;          // share of a neuron's synaptic resources each spike uses
  var TAU_REC = 4;      // s, recovery of those resources
  var MU = 0.012;       // Hz, spontaneous firing rate per neuron
  var SPEED = 240;      // px per second along a fibre
  var STEP = 1 / 120;   // s, integration step
  var K = 4;            // nearest neighbours each neuron projects to
  var REACH = 120;      // px, longest local connection
  var LONG = 0.06;      // share of neurons with one extra long-range fibre
  var DENSITY = 1 / 1500;           // neurons per px² of band

  function Net(w, h, rnd) {
    rnd = rnd || Math.random;
    this.rnd = rnd;
    this.w = w; this.h = h;
    var n = Math.round(Math.max(60, Math.min(360, w * h * DENSITY)));
    this.n = n;
    var x = this.x = new Float32Array(n), y = this.y = new Float32Array(n);
    this.size = new Float32Array(n);
    this.th = new Float32Array(n);
    this.v = new Float32Array(n);
    this.res = new Float32Array(n);
    this.last = new Float64Array(n);
    var i, j, k, c;

    // Best-candidate sampling: an even spread with no clumps, and a depth bias,
    // so the band thins out towards the hero copy above it.
    var CELL = 40, gw = Math.ceil(w / CELL) + 1, grid = [];
    for (i = 0; i < n; i++) {
      var best = -1, bx = 0, by = 0;
      for (c = 0; c < 10; c++) {
        var cx = 6 + rnd() * (w - 12);
        var cy = 6 + Math.pow(rnd(), 0.62) * (h - 12);
        var dmin = 1e9, gx = Math.floor(cx / CELL), gy = Math.floor(cy / CELL);
        for (var ox = -2; ox <= 2; ox++) for (var oy = -2; oy <= 2; oy++) {
          var cell = grid[(gy + oy) * gw + gx + ox];
          if (!cell) continue;
          for (k = 0; k < cell.length; k++) {
            var dx = x[cell[k]] - cx, dy = y[cell[k]] - cy, d2 = dx * dx + dy * dy;
            if (d2 < dmin) dmin = d2;
          }
        }
        // deeper candidates get a bonus, so the depth bias survives the spreading
        var score = dmin * (0.55 + cy / h);
        if (score > best) { best = score; bx = cx; by = cy; }
      }
      x[i] = bx; y[i] = by;
      var key = Math.floor(by / CELL) * gw + Math.floor(bx / CELL);
      (grid[key] || (grid[key] = [])).push(i);
      this.size[i] = 1.1 + 1.3 * (by / h);
      this.th[i] = TH_LO + rnd() * (TH_HI - TH_LO);
      this.res[i] = 1;
      this.last[i] = -1e9;
    }

    // Wiring: each neuron projects to its K nearest neighbours within REACH, and
    // a few also send one long fibre. Stored flat: targets and delays per neuron.
    var tgt = [], del = [], off = new Int32Array(n + 1), maxD = 0;
    for (i = 0; i < n; i++) {
      off[i] = tgt.length;
      var near = [];
      for (j = 0; j < n; j++) {
        if (j === i) continue;
        var ex = x[j] - x[i], ey = y[j] - y[i], dd = ex * ex + ey * ey;
        if (dd < REACH * REACH) near.push([dd, j]);
      }
      near.sort(function (a, b) { return a[0] - b[0]; });
      for (k = 0; k < Math.min(K, near.length); k++) {
        tgt.push(near[k][1]); del.push(Math.sqrt(near[k][0]) / SPEED);
      }
      if (rnd() < LONG) {
        var far = Math.floor(rnd() * n), fx = x[far] - x[i], fy = y[far] - y[i];
        var fd = Math.sqrt(fx * fx + fy * fy);
        if (far !== i && fd > REACH && fd < 4 * REACH) { tgt.push(far); del.push(fd / SPEED); }
      }
    }
    off[n] = tgt.length;
    for (k = 0; k < del.length; k++) if (del[k] > maxD) maxD = del[k];
    // Fibres bow slightly to one side, like axons rather than a wire mesh; a
    // spike's travel time keeps the straight-line distance.
    var m = tgt.length, src = new Int32Array(m), qx = new Float32Array(m), qy = new Float32Array(m);
    for (i = 0; i < n; i++) {
      for (k = off[i]; k < off[i + 1]; k++) {
        j = tgt[k]; src[k] = i;
        var bend = (rnd() - 0.5) * 0.5;
        qx[k] = (x[i] + x[j]) / 2 - (y[j] - y[i]) * bend;
        qy[k] = (y[i] + y[j]) / 2 + (x[j] - x[i]) * bend;
      }
    }
    this.src = src; this.qx = qx; this.qy = qy;
    this.tgt = Int32Array.from(tgt);
    this.del = Float32Array.from(del);
    this.off = off;

    // Spikes in transit: a time wheel for delivery, and a list for drawing.
    this.NB = Math.ceil(maxD / STEP) + 2;
    this.wheel = [];
    for (k = 0; k < this.NB; k++) this.wheel.push([]);
    this.slot = 0;
    this.flight = [];
    this.t = 0;
    this.spikes = 0;
  }

  Net.prototype.fire = function (i) {
    var t = this.t, s = W * this.res[i];
    this.last[i] = t; this.v[i] = 0;
    this.res[i] *= 1 - U;
    this.spikes++;
    for (var k = this.off[i]; k < this.off[i + 1]; k++) {
      var d = this.del[k];
      var b = this.wheel[(this.slot + Math.max(1, Math.round(d / STEP))) % this.NB];
      b.push(this.tgt[k], s);
      this.flight.push(k, t, t + d);
    }
  };

  Net.prototype.step = function (dt) {
    var steps = Math.max(1, Math.round(dt / STEP)), leak = Math.exp(-STEP / TAU_M);
    var rec = STEP / TAU_REC, pSpont = MU * STEP;
    var n = this.n, v = this.v, res = this.res, last = this.last, th = this.th;
    for (var s = 0; s < steps; s++) {
      this.t += STEP;
      this.slot = (this.slot + 1) % this.NB;
      var bin = this.wheel[this.slot], t = this.t, i;
      for (var k = 0; k < bin.length; k += 2) {
        var j = bin[k];
        if (t - last[j] > REF) v[j] += bin[k + 1];
      }
      bin.length = 0;
      for (i = 0; i < n; i++) {
        v[i] *= leak;
        res[i] += (1 - res[i]) * rec;
        if (t - last[i] > REF && (v[i] >= th[i] || this.rnd() < pSpont)) this.fire(i);
      }
    }
    // forget the drawing record of spikes that have landed
    var f = this.flight, w = 0;
    for (var q = 0; q < f.length; q += 3) {
      if (f[q + 2] > this.t) { f[w] = f[q]; f[w + 1] = f[q + 1]; f[w + 2] = f[q + 2]; w += 3; }
    }
    f.length = w;
  };

  // Fire every neuron within rad of (px, py) that is not refractory.
  Net.prototype.kick = function (px, py, rad) {
    for (var i = 0; i < this.n; i++) {
      var dx = this.x[i] - px, dy = this.y[i] - py;
      if (dx * dx + dy * dy < rad * rad && this.t - this.last[i] > REF) this.fire(i);
    }
  };

  if (typeof module === 'object' && module.exports) { module.exports = Net; return; }

  /* ---------- Drawing ---------- */
  var box = document.getElementById('heroNet');
  var cv = box && box.querySelector('canvas');
  if (!cv || !cv.getContext) return;
  var ctx = cv.getContext('2d');
  var header = document.getElementById('top') || document.body;
  var REDUCE = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var INK = '12,34,51', OCEAN = '31,110,140';
  var GLOW = 0.28;      // s, how long a neuron stays lit after a spike
  var RING = 0.9;       // s, life of the ring a spike throws
  var TAIL = 12;        // px, length of a travelling spike's trail

  var net = null, edges = null, dpr = 1, W_ = 0, H_ = 0;

  function layout() {
    var w = box.clientWidth, h = box.clientHeight;
    if (!w || !h || (w === W_ && Math.abs(h - H_) < 0.2 * H_)) return;
    W_ = w; H_ = h;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    net = new Net(w, h);
    // fibres never move: draw them once
    edges = document.createElement('canvas');
    edges.width = cv.width; edges.height = cv.height;
    var e = edges.getContext('2d');
    e.scale(dpr, dpr);
    e.strokeStyle = 'rgba(' + INK + ',.055)';
    e.lineWidth = 0.7;
    e.beginPath();
    for (var k = 0; k < net.tgt.length; k++) {
      var i = net.src[k], j = net.tgt[k];
      e.moveTo(net.x[i], net.y[i]); e.quadraticCurveTo(net.qx[k], net.qy[k], net.x[j], net.y[j]);
    }
    e.stroke();
    // start mid-rhythm rather than from a silent, fully rested network
    for (var s = 0; s < 40; s++) net.step(0.1);
  }

  function draw() {
    var t = net.t, i, f = net.flight;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.drawImage(edges, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // spikes travelling down their fibres
    ctx.strokeStyle = 'rgba(' + OCEAN + ',.85)';
    ctx.lineWidth = 1.3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (var q = 0; q < f.length; q += 3) {
      var k = f[q], p = (t - f[q + 1]) / (f[q + 2] - f[q + 1]);
      if (p <= 0) continue;
      var a = net.src[k], b = net.tgt[k];
      var ax = net.x[a], ay = net.y[a], bx = net.x[b], by = net.y[b], cx = net.qx[k], cy = net.qy[k];
      var len = Math.sqrt((bx - ax) * (bx - ax) + (by - ay) * (by - ay)) || 1;
      var p0 = Math.max(0, p - TAIL / len), s;
      // the trail is the arc of the fibre the spike has just covered
      for (s = 0; s <= 3; s++) {
        var u = p0 + (p - p0) * s / 3, v1 = 1 - u;
        var px = v1 * v1 * ax + 2 * v1 * u * cx + u * u * bx, py = v1 * v1 * ay + 2 * v1 * u * cy + u * u * by;
        if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
    }
    ctx.stroke();

    // neurons: darker as they charge, lit and ringing when they fire
    for (i = 0; i < net.n; i++) {
      var age = t - net.last[i], x = net.x[i], y = net.y[i], r = net.size[i];
      var charge = Math.min(1, net.v[i] / net.th[i]);
      if (age < RING) {
        var u = age / RING;
        ctx.strokeStyle = 'rgba(' + OCEAN + ',' + (0.4 * (1 - u)).toFixed(3) + ')';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(x, y, r + 3 + 16 * u, 0, 6.2832); ctx.stroke();
      }
      var g = age < 4 * GLOW ? Math.exp(-age / GLOW) : 0;
      ctx.fillStyle = g > 0.02
        ? 'rgba(' + OCEAN + ',' + (0.45 + 0.55 * g).toFixed(3) + ')'
        : 'rgba(' + INK + ',' + (0.2 + 0.25 * (y / H_) + 0.35 * charge).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(x, y, r + 1.6 * g, 0, 6.2832); ctx.fill();
    }
  }

  /* ---------- Cursor: it fires the neurons it passes over; a tap fires a wider patch ---------- */
  function local(ev) {
    var b = cv.getBoundingClientRect(), x = ev.clientX - b.left, y = ev.clientY - b.top;
    return x >= 0 && x <= b.width && y >= 0 && y <= b.height ? [x, y] : null;
  }
  header.addEventListener('pointermove', function (ev) {
    var p = net && ev.pointerType === 'mouse' && local(ev);
    if (p) net.kick(p[0], p[1], 22);
  }, { passive: true });
  header.addEventListener('pointerdown', function (ev) {
    var p = net && local(ev);
    if (p) { net.kick(p[0], p[1], 40); if (REDUCE) draw(); }
  }, { passive: true });

  /* ---------- Loop: paused off-screen and in background tabs ---------- */
  var visible = true, running = false, prev = 0;
  function frame(now) {
    if (!visible || document.hidden) { running = false; return; }
    var dt = Math.min(0.05, prev ? (now - prev) / 1000 : 0);
    prev = now;
    if (dt > 0) net.step(dt);
    draw();
    requestAnimationFrame(frame);
  }
  function start() {
    if (running || REDUCE || !net) return;
    running = true; prev = 0;
    requestAnimationFrame(frame);
  }

  layout();
  if (!net) return;
  draw();
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      visible = es[0].isIntersecting;
      if (visible) start();
    }).observe(box);
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) start(); });
  window.addEventListener('resize', function () { layout(); draw(); }, { passive: true });
  start();
})();
