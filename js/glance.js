// glance.js: globes, scroll animations and clicks.
// Each part is its own block, so one failing leaves the others working.
// Check with `node --check js/glance.js` after edits.

// ---- Quality on slow computers ------------------------------------------------
// When frames keep taking longer than SLOW_MS, a globe switches to low quality:
// pixel ratio 1, no grid, and the coarse map files (geo/*-low.js) while it turns.
var GL_QUALITY = { SLOW_MS: 22, STRIKES: 3, DPR_MAX: 1.5 };
function glQuality() {
  var q = { low: false, strikes: 0 };
  q.dpr = function () { return q.low ? 1 : Math.min(window.devicePixelRatio || 1, GL_QUALITY.DPR_MAX); };
  q.time = function (ms) {
    if (q.low) return false;
    q.strikes = ms > GL_QUALITY.SLOW_MS ? q.strikes + 1 : 0;
    if (q.strikes >= GL_QUALITY.STRIKES) { q.low = true; return true; }   // true: resize needed
    return false;
  };
  return q;
}

// ---- Hero globe ----------------------------------------------------------------
// Canvas with d3-geo: national waters as the sphere, high seas and land on top.
// Drag to turn (glides on after letting go); no zoom, no auto-spin. On touch
// screens the globe takes swipes in every direction (touch-action none in glance.css).
(function () {
  'use strict';
  var d3 = window.d3, topo = window.topojson;
  if (!d3 || !d3.geoOrthographic || !topo) return;

  var COL = {
    abnj: '#2f6fae',                     // high seas
    nat:  '#cfe1f2',                     // within 200 nautical miles
    land: '#f4f6f8', landLine: '#b9c6d3',
    grat: 'rgba(255,255,255,0.22)', edge: '#c9d6e3'
  };
  var BASE = [30, -12];                  // start: centred on the Atlantic, 12 degrees north
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function setup(canvas) {
    if (canvas.__glGlobe) return;
    canvas.__glGlobe = true;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;
    // precision 0: no resampling, much faster
    var proj = d3.geoOrthographic().clipAngle(90).precision(0).rotate([BASE[0], BASE[1], 0]);
    var path = d3.geoPath(proj, ctx);
    var grat = d3.geoGraticule10();
    var sphere = { type: 'Sphere' };
    var hs = null, land = null, hsLow = null, landLow = null, size = 0, dpr = 1, shade = null;
    var rot = [BASE[0], BASE[1]], vel = [0, 0];
    var raf = 0, q = glQuality();

    function resize() {
      var w = canvas.clientWidth;
      if (!w) return false;
      dpr = q.dpr();
      if (w !== size || canvas.width !== Math.round(w * dpr)) {
        size = w;
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(w * dpr);
        shade = null;
      }
      proj.scale(w / 2 - 1).translate([w / 2, w / 2]);
      return true;
    }

    // moving: the globe is still turning (coarse shapes on a slow computer)
    function draw(moving) {
      if (!size) return;
      var t0 = performance.now();
      var coarse = moving && q.low && hsLow && landLow;
      var h = coarse ? hsLow : hs, l = coarse ? landLow : land;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      // national waters as the base, high seas on top
      ctx.beginPath(); path(sphere); ctx.fillStyle = h ? COL.nat : COL.abnj; ctx.fill();
      if (h) {
        // 'evenodd': island EEZs are holes; 'nonzero' sometimes filled them at the rim
        ctx.beginPath(); path(h);
        ctx.fillStyle = COL.abnj; ctx.fill('evenodd');
        // a thin outline keeps narrow strips of high seas from flickering
        ctx.strokeStyle = COL.abnj; ctx.lineWidth = 0.8; ctx.lineJoin = 'round'; ctx.stroke();
      }
      // the grid needs resampling to curve near the rim
      if (!q.low) {
        proj.precision(0.3);
        ctx.beginPath(); path(grat); ctx.strokeStyle = COL.grat; ctx.lineWidth = 0.6; ctx.stroke();
        proj.precision(0);
      }
      if (l) {
        ctx.beginPath(); path(l);
        ctx.fillStyle = COL.land; ctx.fill('evenodd');      // same for lakes
        ctx.strokeStyle = COL.landLine; ctx.lineWidth = 0.5; ctx.stroke();
      }
      // soft light from the upper left (made once per size)
      if (!shade) {
        shade = ctx.createRadialGradient(size * 0.36, size * 0.3, size * 0.05, size / 2, size / 2, size / 2);
        shade.addColorStop(0, 'rgba(255,255,255,0.20)');
        shade.addColorStop(0.65, 'rgba(255,255,255,0)');
        shade.addColorStop(1, 'rgba(0,30,70,0.20)');
      }
      ctx.beginPath(); ctx.arc(size / 2, size / 2, size / 2 - 1, 0, 2 * Math.PI);
      ctx.fillStyle = shade; ctx.fill();
      ctx.strokeStyle = COL.edge; ctx.lineWidth = 1; ctx.stroke();
      if (land && !coarse && q.time(performance.now() - t0)) resize();
    }

    // One frame: glide, draw, stop when still
    function frame() {
      raf = 0;
      var more = false;
      if (!drag && (Math.abs(vel[0]) > 0.01 || Math.abs(vel[1]) > 0.01)) {
        rot = [rot[0] + vel[0], Math.max(-80, Math.min(80, rot[1] + vel[1]))];
        vel = [vel[0] * 0.92, vel[1] * 0.92];
        more = true;
      }
      proj.rotate([rot[0], rot[1], 0]);
      draw(more || drag);
      if (more) raf = window.requestAnimationFrame(frame);
    }
    function kick() { if (!raf) raf = window.requestAnimationFrame(frame); }

    // ---- pointer: drag and glide
    var drag = null, last = null;
    canvas.style.cursor = 'grab';
    canvas.addEventListener('pointerdown', function (e) {
      if (drag !== null) return;
      drag = e.pointerId;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      vel = [0, 0];
      last = [e.clientX, e.clientY, performance.now()];
      canvas.classList.add('is-drag');
    });
    canvas.addEventListener('pointermove', function (e) {
      if (e.pointerId !== drag) return;
      var now = performance.now(), dx = (e.clientX - last[0]) / glZoom(), dy = (e.clientY - last[1]) / glZoom();
      var deg = 180 / Math.PI / proj.scale();                // the surface follows the pointer
      rot = [rot[0] + dx * deg, Math.max(-80, Math.min(80, rot[1] - dy * deg))];
      var dt = Math.max(8, now - last[2]);
      vel = [dx * deg * 16 / dt, -dy * deg * 16 / dt];
      last = [e.clientX, e.clientY, now];
      kick();
    });
    function up(e) {
      if (e.pointerId !== drag) return;
      drag = null;
      canvas.classList.remove('is-drag');
      // glide on only if the pointer was still moving when let go
      if (reduce || e.type === 'pointercancel' || performance.now() - last[2] >= 80) vel = [0, 0];
      kick();                                                 // final frame in full detail
    }
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);

    function refresh() { if (resize()) draw(); }
    window.addEventListener('resize', refresh);
    if ('ResizeObserver' in window) new ResizeObserver(refresh).observe(canvas);

    // without the map files the globe is a plain blue sphere
    var G = window.GL_GEO || {};
    try {
      if (G.highseas) hs = topo.feature(G.highseas, G.highseas.objects.highseas);
      if (G.land) land = topo.feature(G.land, G.land.objects.land);
      if (G.highseasLow) hsLow = topo.feature(G.highseasLow, G.highseasLow.objects.highseas);
      if (G.landLow) landLow = topo.feature(G.landLow, G.landLow.objects.land);
    } catch (e) { hs = land = hsLow = landLow = null; }
    refresh();
    window.requestAnimationFrame(function () { canvas.classList.add('is-ready'); });
  }

  function scanGlobe() {
    document.querySelectorAll('.gl-shell .gl-hero-canvas').forEach(setup);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scanGlobe);
  else scanGlobe();
})();

// ---- Actors globe --------------------------------------------------------------
// Country shapes from geo/countries-mid.js, data from data/glance_data.js. Small
// states get a dot. Drag to turn, zoom with wheel, pinch or +/-, click a country
// to fly there and show its card (build.js: GLANCE.renderCard), click again or
// double click to zoom out.
(function () {
  'use strict';
  var d3 = window.d3, topo = window.topojson;
  if (!d3 || !d3.geoOrthographic || !topo) return;

  var OCEAN = '#dcebf7', NODATA = '#eef1f4', LINE = '#ffffff';
  var BOUVET = [3.36, -54.42], WATERMARK = 'Emil Wieringa Hildebrand';
  var KMIN = 1, KMAX = 8;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function wrap(a) { return ((a + 180) % 360 + 360) % 360 - 180; }
  // Simplifying the maps collapsed some outlines to a line or point, which d3's
  // clipping can read as the whole world (a dark flash while turning). Drop such
  // rings and turn inside-out polygons round.
  function fixRings(fs) {
    function ok(ring) {
      var seen = {}, n = 0;
      ring.forEach(function (c) { var key = c[0].toFixed(6) + ',' + c[1].toFixed(6); if (!seen[key]) { seen[key] = 1; n++; } });
      return n >= 3 && d3.geoArea({ type: 'Polygon', coordinates: [ring] }) > 1e-12;
    }
    fs.forEach(function (f) {
      var g = f.geometry;
      if (!g || (g.type !== 'Polygon' && g.type !== 'MultiPolygon')) return;
      var polys = (g.type === 'MultiPolygon' ? g.coordinates : [g.coordinates])
        .filter(function (pp) { return pp.length && ok(pp[0]); })
        .map(function (pp) {
          pp = [pp[0]].concat(pp.slice(1).filter(ok));
          if (d3.geoArea({ type: 'Polygon', coordinates: pp }) > 2 * Math.PI) pp.forEach(function (ring) { ring.reverse(); });
          return pp;
        });
      f.geometry = polys.length ? { type: 'MultiPolygon', coordinates: polys } : null;
    });
    return fs;
  }

  function setup(root) {
    if (root.__glG) return;
    root.__glG = true;
    var canvas = root.querySelector('.gl-g-canvas');
    var tipEl = root.querySelector('.gl-g-tip');
    var ctx = canvas && canvas.getContext('2d');
    if (!ctx) return;
    var GL = window.GLANCE || {};
    var rows = (GL.data && GL.data.countries) || [];
    var pkgCols = GL.pkgCols || {};
    var byNum = {};
    var maxLog = { nat: 0, grp: 0 };
    rows.forEach(function (r) {
      byNum[r.isonum] = r;
      maxLog.nat = Math.max(maxLog.nat, Math.log((r.n || 0) + 1));
      maxLog.grp = Math.max(maxLog.grp, Math.log((r.ng || r.n || 0) + 1));
    });
    // scope: 'nat' national capacity only, 'grp' including blocs
    var scope = 'grp';                                  // country blocs on by default
    var on = root.querySelector('.gl-g-scope .is-active');
    if (on && on.getAttribute('data-scope') === 'nat') scope = 'nat';
    GL.scope = scope;
    function val(r) { return !r ? 0 : (scope === 'grp' ? (r.ng || 0) : (r.n || 0)); }
    function pkgOf(r) { return scope === 'grp' ? r.pkg_g : r.pkg; }
    var view = 'pkg';                                   // 'rat' ratification, 'pkg' main package (default), 'n' statements
    var onV = root.querySelector('.gl-g-view .is-active');
    if (onV) view = onV.getAttribute('data-view') || 'pkg';
    var ratCols = GL.ratCols || { rat: '#1d3f6e', sig: '#e2c48f' };
    function ratOf(r) { return !r ? null : (r.rat ? 'rat' : (r.sig ? 'sig' : null)); }
    // drawn: every signatory in the ratification view, otherwise every country with statements
    function shown(r) { return view === 'rat' ? !!ratOf(r) : !!val(r); }

    var proj = d3.geoOrthographic().clipAngle(90).precision(0);
    var path = d3.geoPath(proj, ctx);
    var grat = d3.geoGraticule10();
    var sphere = { type: 'Sphere' };
    var feats = [], featsLow = [], dots = [];
    var size = 0, dpr = 1, base = 1;
    var rot = [-10, -15], k = 1, kT = 1, sel = null, hover = null;
    var ZOOM_MS = 110;                                  // how quickly the zoom catches up with its target
    var vel = [0, 0], raf = 0, anim = null, q = glQuality();

    function colour(r) {
      if (view === 'rat') { var st = ratOf(r); return st ? ratCols[st] : NODATA; }
      if (!r || !val(r)) return NODATA;
      if (view === 'n') {
        var t = maxLog[scope] ? Math.log(val(r) + 1) / maxLog[scope] : 0;
        return GL.statCol ? GL.statCol(t) : '#5d7fa3';
      }
      var pk = pkgOf(r);
      return (pk && pkgCols[pk]) || GL.noPkgCol || '#6f747a';
    }

    function resize() {
      var w = canvas.clientWidth;
      if (!w) return false;
      dpr = q.dpr();
      if (w !== size || canvas.width !== Math.round(w * dpr)) {
        size = w;
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(w * dpr);
      }
      base = w / 2 - 2;
      return true;
    }
    function apply() { proj.scale(base * k).translate([size / 2, size / 2]).rotate([rot[0], rot[1], 0]); }

    function visible(lonlat) {
      return d3.geoDistance(lonlat, [-rot[0], -rot[1]]) < Math.PI / 2 - 0.02;
    }

    // moving: turning or zooming (coarse shapes, no outlines on a slow computer)
    function draw(moving) {
      if (!size) return;
      var t0 = performance.now();
      var coarse = moving && q.low && featsLow.length > 0;
      apply();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      ctx.beginPath(); path(sphere); ctx.fillStyle = OCEAN; ctx.fill();
      if (!q.low) {
        proj.precision(0.3);
        ctx.beginPath(); path(grat); ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 0.6; ctx.stroke();
        proj.precision(0);
      }
      (coarse ? featsLow : feats).forEach(function (f) {
        ctx.beginPath(); path(f);
        ctx.fillStyle = colour(f.__r); ctx.fill();
        ctx.strokeStyle = LINE; ctx.lineWidth = 0.5; ctx.stroke();
      });
      [hover, sel].forEach(function (h, i) {
        if (!h || !h.__f || coarse) return;
        ctx.beginPath(); path(h.__f);
        ctx.strokeStyle = i ? '#002F62' : '#006AB4'; ctx.lineWidth = i ? 2 : 1.2; ctx.stroke();
      });
      // dots for states too small to see (or not on the map)
      var R = proj.scale(), rr = 3 + Math.min(3, k * 0.6);
      dots.forEach(function (d) {
        var tiny = !d.__f || d.__f.__sr * R * R < 30;
        if (!tiny || !shown(d) || !visible(d.pt)) { d.__xy = null; return; }
        var xy = proj(d.pt);
        d.__xy = xy;
        ctx.beginPath(); ctx.arc(xy[0], xy[1], d === sel ? rr + 2 : rr, 0, 2 * Math.PI);
        ctx.fillStyle = colour(d); ctx.fill();
        ctx.lineWidth = d === sel ? 2 : 1.2;
        ctx.strokeStyle = d === sel ? '#002F62' : (d === hover ? '#006AB4' : '#ffffff');
        ctx.stroke();
      });
      // watermark on Bouvet Island (not in the 50m map, so a speck is drawn too)
      if (visible(BOUVET)) {
        // grows with zoom: almost invisible at k = 1
        var bxy = proj(BOUVET), zt = Math.min(1, (k - 1) / 4);
        var fs = 5.5 + zt * 4, al = 0.07 + zt * 0.13;
        ctx.beginPath(); ctx.arc(bxy[0], bxy[1], 0.8 + zt * 0.8, 0, 2 * Math.PI);
        ctx.fillStyle = 'rgba(160,174,190,' + (0.35 + zt * 0.35) + ')'; ctx.fill();
        ctx.font = 'italic 400 ' + fs.toFixed(1) + 'px "Onest", sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        ctx.fillStyle = 'rgba(0,47,98,' + al.toFixed(3) + ')';
        ctx.fillText(WATERMARK, bxy[0], bxy[1] + 3);
      }
      ctx.beginPath(); path(sphere); ctx.strokeStyle = '#c9d6e3'; ctx.lineWidth = 1; ctx.stroke();
      if (feats.length && !coarse && q.time(performance.now() - t0)) resize();
    }

    // one loop for glide, fly and zoom; idle when nothing moves
    var lastTs = null;
    function loop(ts) {
      raf = 0;
      var more = false;
      var dt = lastTs === null ? 16 : Math.min(64, ts - lastTs);
      lastTs = ts;
      if (anim) {
        var t = Math.min(1, (performance.now() - anim.t0) / anim.dur), e = ease(t);
        rot = [anim.r0[0] + anim.dr[0] * e, anim.r0[1] + anim.dr[1] * e];
        k = anim.k0 + (anim.k1 - anim.k0) * e;
        kT = k;
        if (t < 1) more = true; else anim = null;
      } else {
        if (Math.abs(vel[0]) > 0.01 || Math.abs(vel[1]) > 0.01) {
          rot = [rot[0] + vel[0], Math.max(-80, Math.min(80, rot[1] + vel[1]))];
          vel = [vel[0] * 0.92, vel[1] * 0.92];
          more = true;
        }
        // smooth zoom: ease towards the target
        if (Math.abs(kT - k) > 0.002) {
          k += (kT - k) * (reduce ? 1 : 1 - Math.exp(-dt / ZOOM_MS));
          more = true;
        } else {
          k = kT;
        }
      }
      if (!more) lastTs = null;
      draw(more || (pts && Object.keys(pts).length > 0));
      if (more) raf = window.requestAnimationFrame(loop);
    }
    function kick() { if (!raf) raf = window.requestAnimationFrame(loop); }
    function animate(r1, k1, dur) {
      vel = [0, 0];
      var dr = [wrap(r1[0] - rot[0]), r1[1] - rot[1]];
      anim = { t0: performance.now(), dur: reduce ? 1 : dur, r0: rot.slice(), dr: dr, k0: k, k1: k1 };
      kick();
    }
    function zoomTo(k1) { anim = null; kT = Math.max(KMIN, Math.min(KMAX, k1)); kick(); }

    // under the pointer: dots first, then shapes
    function pick(x, y) {
      var best = null, bd = 9;
      dots.forEach(function (d) {
        if (!d.__xy) return;
        var dd = Math.hypot(d.__xy[0] - x, d.__xy[1] - y);
        if (dd < bd) { bd = dd; best = d; }
      });
      if (best) return best;
      apply();
      var ll = proj.invert([x, y]);
      if (!ll || !visible(ll)) return null;
      for (var i = 0; i < feats.length; i++) {
        if (feats[i].__r && d3.geoContains(feats[i], ll)) return feats[i].__r;   // also states with no statements
      }
      return null;
    }

    // back to the whole globe (keeps the current turn)
    function zoomOut() { animate(rot, 1, 700); }
    function deselect() {
      sel = null;
      if (GL.renderCard) GL.renderCard(null);
    }

    function choose(r) {
      if (r === sel) { deselect(); zoomOut(); return; }      // clicked again: deselect and zoom out
      sel = r;
      var c = r.__f && !r.pt ? d3.geoCentroid(r.__f) : (r.pt || [0, 0]);
      var k1 = r.__f ? Math.max(1.6, Math.min(5, 0.35 / Math.sqrt(Math.max(r.__f.__sr, 1e-6)))) : 5;
      if (r.__f && r.__f.__sr > 0.3) k1 = 1.4;                  // very large countries
      animate([-c[0], Math.max(-70, Math.min(70, -c[1]))], k1, 900);
      if (GL.renderCard) GL.renderCard(r);
    }

    function showTip(r, x, y) {
      if (!r) { tipEl.style.display = 'none'; return; }
      var LT = window.GLT;
      function escH(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
      var t = '<b>' + escH(LT ? LT.country(r.iso2, r.name) : r.name) + '</b><br>' +
        (r.none ? (LT ? LT.t('No statements') : 'No statements') : (LT ? LT.p('statements', val(r)) : val(r).toLocaleString('en-GB') + ' statements'));
      if (view === 'rat') {
        var rs = ratOf(r), rl = rs === 'rat' ? 'Ratified' : rs === 'sig' ? 'Signed, not yet ratified' : 'Not signed';
        t += '<br>' + (LT ? LT.t(rl) : rl);
      }
      if (!r.none && view === 'pkg' && val(r)) {               // name the colour, never colour alone
        var pk = pkgOf(r), pkn = (pk && GL.pkgShort && GL.pkgShort[pk]) || (LT ? LT.t('none') : 'none');
        t += '<br>' + (LT ? LT.t('Main package: {pkg}', { pkg: pkn }) : 'Main package: ' + pkn);
      }
      tipEl.innerHTML = t;
      tipEl.style.display = 'block';
      tipEl.style.left = x + 'px';
      tipEl.style.top = y + 'px';
    }

    // ---- pointer: drag, glide, click, pinch
    var pts = {}, last = null, moved = 0, pinch0 = null, lastClick = null;
    canvas.addEventListener('pointerdown', function (e) {
      pts[e.pointerId] = [e.clientX, e.clientY];
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      anim = null; vel = [0, 0]; moved = 0;
      last = [e.clientX, e.clientY, performance.now()];
      var ids = Object.keys(pts);
      if (ids.length === 2) {
        var a = pts[ids[0]], b = pts[ids[1]];
        pinch0 = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), k: kT };
      }
      canvas.classList.add('is-drag');
    });
    canvas.addEventListener('pointermove', function (e) {
      var r = glRect(canvas), x = e.clientX / r.z - r.left, y = e.clientY / r.z - r.top;
      if (!pts[e.pointerId]) {                                // hover
        var h = pick(x, y);
        if (h !== hover) { hover = h; kick(); }
        canvas.style.cursor = h ? 'pointer' : 'grab';
        showTip(h, x, y);
        return;
      }
      pts[e.pointerId] = [e.clientX, e.clientY];
      var ids = Object.keys(pts);
      if (ids.length === 2 && pinch0) {
        var a = pts[ids[0]], b = pts[ids[1]];
        kT = Math.max(KMIN, Math.min(KMAX, pinch0.k * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch0.d));
        kick();
        return;
      }
      var now = performance.now(), dx = (e.clientX - last[0]) / glZoom(), dy = (e.clientY - last[1]) / glZoom();
      moved += Math.abs(dx) + Math.abs(dy);
      var deg = 180 / Math.PI / (base * k);                  // the surface follows the pointer
      rot = [rot[0] + dx * deg, Math.max(-80, Math.min(80, rot[1] - dy * deg))];
      var dt = Math.max(8, now - last[2]);
      vel = [dx * deg * 16 / dt, -dy * deg * 16 / dt];
      last = [e.clientX, e.clientY, now];
      showTip(null);
      kick();
    });
    function up(e) {
      if (!pts[e.pointerId]) return;
      delete pts[e.pointerId];
      if (Object.keys(pts).length < 2) pinch0 = null;
      if (Object.keys(pts).length) return;
      canvas.classList.remove('is-drag');
      kick();                                                 // final frame in full detail
      if (moved < 5) {                                        // a click, not a drag
        vel = [0, 0];
        var now = performance.now();
        if (lastClick && now - lastClick.t < 320 &&
            Math.hypot(e.clientX - lastClick.x, e.clientY - lastClick.y) < 12) {
          // double click: zoom back out; undo what the first click did to the selection
          sel = lastClick.prevSel;
          if (GL.renderCard) GL.renderCard(sel);
          lastClick = null;
          zoomOut();
          return;
        }
        lastClick = { t: now, x: e.clientX, y: e.clientY, prevSel: sel };
        var r = glRect(canvas), h = pick(e.clientX / r.z - r.left, e.clientY / r.z - r.top);
        if (h) choose(h);
        else if (sel) { deselect(); zoomOut(); }              // click in the water: deselect and zoom out
      } else if (!reduce && performance.now() - last[2] < 80) {
        kick();                                               // glide on
      } else {
        vel = [0, 0];
      }
    }
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('pointerleave', function () { if (hover) { hover = null; kick(); } showTip(null); });
    // wheel and pinch zoom the globe; the page does not scroll over it
    canvas.addEventListener('wheel', function (e) {
      var dy = e.deltaY;
      if (e.deltaMode === 1) dy *= 33;                       // lines (Firefox) to pixels
      else if (e.deltaMode === 2) dy *= size || 400;          // pages to pixels
      e.preventDefault();
      if (!dy) return;
      if (anim) { kT = k; anim = null; }
      // pinch deltas are small: stronger factor; one wheel notch is about x1.2
      var f = e.ctrlKey ? 0.01 : 0.0018;
      kT = Math.max(KMIN, Math.min(KMAX, kT * Math.exp(-dy * f)));
      kick();
    }, { passive: false });

    root.querySelector('.gl-g-zin').addEventListener('click', function () { zoomTo(kT * 1.6); });
    root.querySelector('.gl-g-zout').addEventListener('click', function () { zoomTo(kT / 1.6); });
    root.querySelector('.gl-g-reset').addEventListener('click', function () { animate([-10, -15], 1, 700); });
    var section = root.closest('.gl-actors');
    var leg = document.getElementById('gl-g-legend');
    if (leg) leg.setAttribute('data-view', view);
    root.querySelectorAll('.gl-g-view button').forEach(function (b) {
      b.addEventListener('click', function () {
        view = b.getAttribute('data-view') || 'pkg';
        root.querySelectorAll('.gl-g-view button').forEach(function (o) { o.classList.toggle('is-active', o === b); });
        if (leg) leg.setAttribute('data-view', view);
        kick();
      });
    });
    root.querySelectorAll('.gl-g-scope button').forEach(function (b) {
      b.addEventListener('click', function () {
        scope = b.getAttribute('data-scope') === 'grp' ? 'grp' : 'nat';
        GL.scope = scope;
        root.querySelectorAll('.gl-g-scope button').forEach(function (o) { o.classList.toggle('is-active', o === b); });
        if (section) section.classList.toggle('is-grp', scope === 'grp');
        if (GL.renderCard) GL.renderCard(sel);
        kick();
      });
    });

    function refresh() { if (resize()) draw(); }
    window.addEventListener('resize', refresh);
    if ('ResizeObserver' in window) new ResizeObserver(refresh).observe(canvas);
    refresh();

    var t = (window.GL_GEO || {}).countries;
    if (!t) { canvas.classList.add('is-ready'); return; }
    try {
      // Antarctica is broken in the simplified country files: drawn from the land
      // layer instead (polygons south of 55S), in the no-data grey.
      var noAnt = function (f) { return f.id !== '010'; };
      feats = fixRings(topo.feature(t, t.objects.countries).features.filter(noAnt));
      var land = (window.GL_GEO || {}).land;
      if (land && land.objects && land.objects.land) {
        var lf = topo.feature(land, land.objects.land), lp = [];
        (lf.features || [lf]).forEach(function (f) {
          var g = f.geometry, ps = !g ? [] : (g.type === 'MultiPolygon' ? g.coordinates : [g.coordinates]);
          ps.forEach(function (pp) { var b = d3.geoBounds({ type: 'Polygon', coordinates: pp }); if (b[1][1] < -55) lp.push(pp); });
        });
        if (lp.length) feats.push({ type: 'Feature', id: 'ata', __sr: 1, geometry: { type: 'MultiPolygon', coordinates: lp } });
      }
      feats.forEach(function (f) {
        if (f.id === 'ata') return;
        f.__sr = d3.geoArea(f);
        var r = f.id !== undefined ? byNum[f.id] : null;
        if (r) { f.__r = r; r.__f = f; }
      });
      var tl = (window.GL_GEO || {}).countriesLow;
      if (tl) {
        featsLow = fixRings(topo.feature(tl, tl.objects.countries).features.filter(noAnt));
        var ata = feats.filter(function (f) { return f.id === 'ata'; })[0];
        if (ata) featsLow.push(ata);
        featsLow.forEach(function (f) { f.__r = f.id !== undefined ? byNum[f.id] || null : null; });
      }
      rows.forEach(function (r) {
        if (r.point_lon !== null && r.point_lon !== undefined) {
          r.pt = [r.point_lon, r.point_lat];
        } else if (r.__f && r.__f.geometry) {
          // centre of the largest polygon (an island, for archipelagos)
          var g = r.__f.geometry, polys = g.type === 'MultiPolygon' ? g.coordinates : [g.coordinates], best = null, ba = -1;
          polys.forEach(function (pp) { var a = d3.geoArea({ type: 'Polygon', coordinates: pp }); if (a > ba) { ba = a; best = pp; } });
          r.pt = d3.geoCentroid({ type: 'Polygon', coordinates: best });
        }
        if (r.pt) dots.push(r);
      });
    } catch (e) { feats = []; dots = []; }
    canvas.classList.add('is-ready');
    refresh();
  }

  function scan() { document.querySelectorAll('.gl-shell .gl-globe').forEach(setup); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scan);
  else scan();
})();

// ---- Clicks, reveal animations and the meeting overview ----------------------
// Content is only hidden once `gl-anim` is on <html>; with reduced motion nothing is.
(function () {
  'use strict';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var anim = !reduce && ('IntersectionObserver' in window);
  if (anim) document.documentElement.classList.add('gl-anim');

  function fmt(n) { return window.GLT ? window.GLT.fmt(n) : Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

  // ---- Package cards ------------------------------------------------------------
  // Click a card: the cards move under the intro and its text shows on the right.
  // Click it again to go back. Animated with FLIP; reduced motion just jumps.
  function flipMove(cards, change) {
    var first = cards.map(function (c) { return glRect(c); });
    change();
    if (reduce) return;
    cards.forEach(function (c, i) {
      var last = glRect(c);
      var dx = first[i].left - last.left, dy = first[i].top - last.top;
      var sx = first[i].width / Math.max(1, last.width), sy = first[i].height / Math.max(1, last.height);
      c.style.transition = 'none';
      c.style.transformOrigin = '0 0';
      c.style.transform = 'translate(' + dx + 'px,' + dy + 'px) scale(' + sx + ',' + sy + ')';
    });
    void document.body.offsetWidth;                     // apply the start position before animating
    cards.forEach(function (c, i) {
      c.style.transition = 'transform 0.55s cubic-bezier(0.22, 1, 0.36, 1)';
      c.style.transitionDelay = (i * 30) + 'ms';
      c.style.transform = '';
    });
  }
  document.addEventListener('click', function (e) {
    var t = e.target;
    var pkg = t && t.closest ? t.closest('.gl-shell .gl-pkg') : null;
    if (!pkg) return;
    var sec = pkg.closest('section');
    if (!sec) return;
    var grid = sec.querySelector('.gl-pkgs'), slotL = sec.querySelector('.gl-pkg-slot-l'), slotR = sec.querySelector('.gl-pkg-slot-r');
    var cards = Array.prototype.slice.call(sec.querySelectorAll('.gl-pkg'));
    var k = pkg.getAttribute('data-k');
    var open = sec.classList.contains('is-open');
    var closing = open && pkg.classList.contains('is-active');
    function mark(key) {
      cards.forEach(function (p) {
        var on = p.getAttribute('data-k') === key;
        p.classList.toggle('is-active', on);
        p.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      sec.querySelectorAll('.gl-pkg-text, .gl-pkg-igc').forEach(function (p) { p.classList.toggle('is-active', p.getAttribute('data-k') === key); });
      var h = sec.querySelector('.gl-pkg-h'), name = pkg.querySelector('.gl-pkg-name');
      if (h && name && key) h.textContent = name.textContent;
      var on = key && sec.querySelector('.gl-pkg[data-k="' + key + '"]');
      if (on) sec.style.setProperty('--pk', on.style.getPropertyValue('--pk'));   // the panel's line in its colour
    }
    if (closing) {
      flipMove(cards, function () { mark(null); sec.classList.remove('is-open'); if (slotR && grid) slotR.appendChild(grid); });
    } else if (!open) {
      flipMove(cards, function () { mark(k); sec.classList.add('is-open'); if (slotL && grid) slotL.appendChild(grid); });
    } else {
      mark(k);
    }
  });

  // ---- Click pop-ups: one open at a time; click outside or Esc closes -----------
  function closePops(except) {
    document.querySelectorAll('.gl-shell .gl-pop.is-open').forEach(function (p) {
      if (p === except) return;
      p.classList.remove('is-open');
      var b = p.querySelector('.gl-pop-btn');
      if (b) b.setAttribute('aria-expanded', 'false');
    });
  }
  document.addEventListener('click', function (e) {
    var t = e.target;
    var btn = t && t.closest ? t.closest('.gl-shell .gl-pop-btn') : null;
    if (btn) {
      var pop = btn.closest('.gl-pop');
      if (pop.classList.contains('gl-pop-hover')) return;   // hover pop-ups: a click does nothing
      var open = !pop.classList.contains('is-open');
      closePops(pop);
      pop.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      return;
    }
    if (t && t.closest && t.closest('.gl-pop-box a')) { closePops(null); return; }
    if (!(t && t.closest && t.closest('.gl-pop-box'))) closePops(null);
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closePops(null); });

  // ---- Reveal and count up ------------------------------------------------------
  // Leaving the bottom of the screen resets an element; leaving the top keeps it.
  function counts(root) { return root.querySelectorAll('.gl-count[data-to]'); }
  function countUp(root) {
    counts(root).forEach(function (el) {
      if (el.__glCounted) return;
      el.__glCounted = true;
      var to = parseFloat(el.getAttribute('data-to'));
      if (!isFinite(to) || to <= 0) return;
      var run = (el.__glRun = (el.__glRun || 0) + 1);
      var t0 = null, dur = 1400;
      function step(ts) {
        if (el.__glRun !== run) return;
        if (t0 === null) t0 = ts;
        var p = Math.min(1, (ts - t0) / dur);
        el.textContent = fmt(to * (1 - Math.pow(1 - p, 3)));
        if (p < 1) window.requestAnimationFrame(step);
        else el.textContent = fmt(to);
      }
      window.requestAnimationFrame(step);
    });
  }
  function resetCounts(root) {
    counts(root).forEach(function (el) {
      el.__glRun = (el.__glRun || 0) + 1;
      el.__glCounted = false;
      el.textContent = '0';
    });
  }
  function finishCounts(root) {
    counts(root).forEach(function (el) {
      el.__glRun = (el.__glRun || 0) + 1;
      el.__glCounted = true;
      var to = parseFloat(el.getAttribute('data-to'));
      if (isFinite(to)) el.textContent = fmt(to);
    });
  }
  if (anim) {
    // A section's .gl-reveal elements fade in one after the other when it comes
    // into view.
    var STEP = 0.12, MAX_DELAY = 0.8;
    var revealsOf = function (sec) { return Array.prototype.slice.call(sec.querySelectorAll('.gl-reveal')); };
    var showSection = function (sec) {
      var i = 0;
      revealsOf(sec).forEach(function (el) {
        if (el.classList.contains('is-in')) return;
        var d = Math.min(i * STEP, MAX_DELAY); i++;
        el.style.transitionDelay = d + 's';
        el.classList.add('is-in');
        window.setTimeout(function () { countUp(el); }, d * 1000);
        window.setTimeout(function () { el.style.transitionDelay = ''; }, d * 1000 + 800);
      });
    };
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var sec = en.target, r = en.boundingClientRect;
        if (r.width === 0 && r.height === 0) return;
        if (en.isIntersecting) { showSection(sec); return; }
        var h = en.rootBounds ? en.rootBounds.height : window.innerHeight;
        revealsOf(sec).forEach(function (el) {
          el.style.transitionDelay = '';
          if (r.top > h / 2) { el.classList.remove('is-in'); resetCounts(el); }
          else { el.classList.add('is-in'); finishCounts(el); }
        });
      });
    }, { threshold: 0, rootMargin: '0px 0px -12% 0px' });
    var scanReveal = function () {
      document.querySelectorAll('.gl-shell .gl-reveal').forEach(function (el) {
        var sec = el.closest('section, footer') || el;
        if (sec.__glObserved) return;
        sec.__glObserved = true;
        io.observe(sec);
      });
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scanReveal);
    else scanReveal();
    // safety net: anything still hidden in view after 3 s is shown
    window.addEventListener('load', function () {
      window.setTimeout(function () {
        document.querySelectorAll('.gl-shell .gl-reveal:not(.is-in)').forEach(function (el) {
          var r = glEdge(el);
          if (r.top < window.innerHeight && r.bottom > 0) { el.classList.add('is-in'); countUp(el); }
        });
      }, 3000);
    });
  }

  // ---- The Agreement and the official meetings ----------------------------------
  // A short scroll past the slot sends the Agreement gliding into the row of
  // meetings, which then pop in around it. Scrolling back up reverses it.
  var SLOT = 80, GAP = 26;                            // px per meeting at full size
  var AG_ROW = 0.62;                                  // Agreement size in the row, as a share of its full size
  var SQ_MID = 26;                                    // half the square: its centre within the .gl-meet box
  var MO_GO = 140, MO_BACK = 60;                      // px scrolled past the slot to send it down / bring it back
  var MO_POP = 300;                                   // ms into the glide when the meetings start to come in

  function moParts(sec, stage) {
    if (sec.__mo) return sec.__mo;
    var sq = Array.prototype.slice.call(stage.querySelectorAll('.gl-meet'));
    sq.sort(function (x, y) { return +x.getAttribute('data-pos') - +y.getAttribute('data-pos'); });
    sec.__mo = {
      agr: sec.querySelector('.gl-mo-agr'),
      slot: sec.querySelector('.gl-mo-slot'),
      sq: sq,
      agrPos: +stage.getAttribute('data-agr') || 0,
      shown: null
    };
    return sec.__mo;
  }

  function moUpdate(sec) {
    var stage = sec.querySelector('.gl-mo-stage');
    if (!stage) return;
    var W = stage.clientWidth, H = stage.clientHeight;
    if (!W || !H) return;
    var P = moParts(sec, stage);
    if (!P.agr || !P.slot) return;
    var AW = P.agr.offsetWidth || 240, AH = P.agr.offsetHeight || 314;
    var IW = P.sq.length ? P.sq[0].offsetWidth : 72;
    var n = P.sq.length, rowY = H / 2, ys = [], agY, u, sB, xs = [], agX = null;

    if (W < 640) {
      // phones: rows of four, the Agreement on its own row between IGCs and PrepComs
      var PER = 4, RH = 122;   // room for the square, its label and year
      u = Math.min(1, (W - 8) / (PER * SLOT));
      sB = Math.min(AG_ROW, (W * 0.48) / AW);
      var slotN = SLOT * u, rowH = RH * u, agH = AH * sB;
      var before = P.sq.filter(function (b) { return +b.getAttribute('data-pos') < P.agrPos; });
      var y = 0;
      var rows = function (list) {
        for (var i = 0; i < list.length; i += PER) {
          var chunk = list.slice(i, i + PER), x0 = (W - chunk.length * slotN) / 2;
          chunk.forEach(function (b, j) { b.__x = x0 + (j + 0.5) * slotN; b.__y = y + rowH / 2; });
          y += rowH;
        }
      };
      rows(before);
      y += 14; agY = y + agH / 2; agX = W / 2; y += agH + 18;
      rows(P.sq.filter(function (b) { return before.indexOf(b) < 0; }));
      y += 10;   // space above the colour key
      P.sq.forEach(function (b) { xs.push(b.__x); ys.push(b.__y); });
      var want = Math.ceil(y) + 'px';
      if (stage.style.height !== want) stage.style.height = want;
      H = stage.clientHeight;
      rowY = ys.length ? ys[0] : agY;
    } else {
      if (stage.style.height) { stage.style.height = ''; H = stage.clientHeight; rowY = H / 2; }
      // the row with every official meeting: the Agreement's final place
      u = Math.min(1, (W - 8) / (n * SLOT + AW * AG_ROW + 2 * GAP));
      sB = Math.min(1, (W - 16) / AW, (H - 8) / AH, AG_ROW * u);
      var slot = SLOT * u, gap = GAP * u, agW = AW * sB;
      var x = (W - (agW + 2 * gap + n * slot)) / 2;
      P.sq.forEach(function (b) {
        if (agX === null && +b.getAttribute('data-pos') > P.agrPos) { agX = x + gap + agW / 2; x += agW + 2 * gap; }
        xs.push(x + slot / 2); ys.push(rowY); x += slot;
      });
      if (agX === null) agX = x + gap + agW / 2;
      agY = rowY;
    }

    // start and end positions, in the section's coordinates
    var rs = glRect(sec), ra = glRect(P.slot), rt = glRect(stage), z = rs.z;
    var ax = ra.left - rs.left + ra.width / 2, ay = ra.top - rs.top + ra.height / 2;
    var sA = Math.min(1.6, ra.height / AH, (ra.width || W) / AW);
    var ghost = P.slot.querySelector('.gl-mo-ghost');
    if (ghost) { ghost.style.width = Math.round(AW * sA) + 'px'; ghost.style.height = Math.round(AH * sA) + 'px'; }
    var bx = rt.left - rs.left + agX, by = rt.top - rs.top + agY;
    // past the slot it glides down on its own (CSS transition) rather than following the scroll
    var yA = (ra.top + ra.height / 2) * z, mid = window.innerHeight / 2, past = mid - yA;   // screen pixels
    if (!anim) P.down = true;
    else if (!P.down && past > MO_GO) { P.down = true; P.tDown = Date.now(); setTimeout(update, MO_POP + 20); }
    else if (P.down && past < MO_BACK) P.down = false;
    var cx = P.down ? bx : ax, cy = P.down ? by : ay, sc = P.down ? sB : sA;
    P.agr.style.transform = 'translate(' + (cx - AW / 2).toFixed(1) + 'px,' + (cy - AH / 2).toFixed(1) + 'px) scale(' + sc.toFixed(3) + ')';
    sec.classList.toggle('is-down', !!P.down);

    // the meetings come in during the glide, once the row is on screen
    var rowOn = (rt.top + rowY) * z < window.innerHeight * 0.95;
    var shown = !anim || !!(P.down && Date.now() - P.tDown >= MO_POP && rowOn);
    if (P.down && !rowOn) setTimeout(update, 200);   // may land off screen: look again shortly
    sec.classList.toggle('is-in', shown);
    if (P.shown !== shown) {                          // they pop in one after the other
      var k = 0;
      P.sq.forEach(function (b) { b.style.transitionDelay = shown ? (k++ * 60) + 'ms' : '0ms'; });
      P.shown = shown;
    }
    P.sq.forEach(function (b, i) {
      var s = shown ? u : 0.3 * u;
      b.style.transform = 'translate(' + (xs[i] - IW / 2).toFixed(1) + 'px,' + (ys[i] - SQ_MID).toFixed(1) + 'px) scale(' + s.toFixed(3) + ')';
      b.classList.toggle('is-hid', !shown);
    });
  }

  // Publications: the newest few show, the rest behind a button
  function pubsMore() {
    var box = document.querySelector('.gl-pubs'), btn = document.querySelector('.gl-pubs-more');
    if (!box || !btn) return;
    var n = box.querySelectorAll('.gl-pub').length;
    var LT = window.GLT;
    function more() { return LT ? LT.p('show_all_pubs', n) : 'Show all ' + n + ' publications'; }
    btn.textContent = more();
    btn.addEventListener('click', function () {
      var open = box.classList.toggle('is-all');
      btn.textContent = open ? (LT ? LT.t('Show fewer') : 'Show fewer') : more();
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }

  // Outcome documents: a click on a meeting opens its panel under the row, another
  // click closes it
  function moDocs(stage, box) {
    var sq = stage.querySelectorAll('.gl-meet-link'), ps = box.querySelectorAll('.gl-mo-doc'), cur = null;
    Array.prototype.forEach.call(sq, function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-k');
        cur = k === cur ? null : k;
        Array.prototype.forEach.call(sq, function (x) {
          var on = x.getAttribute('data-k') === cur;
          x.classList.toggle('is-active', on);
          x.setAttribute('aria-expanded', on ? 'true' : 'false');
        });
        Array.prototype.forEach.call(ps, function (p) { p.hidden = p.getAttribute('data-k') !== cur; });
        // low on the screen: scroll just enough to show the whole panel
        if (cur && glEdge(box).bottom > window.innerHeight) {
          box.scrollIntoView({ block: 'end', behavior: anim ? 'smooth' : 'auto' });
        }
      });
    });
  }

  // ---- Negotiation room: dots pop in on one canvas ------------------------------
  // States first, the other actors from 0.5 s. Resets when scrolled out below.
  function roomAnim(box) {
    var R = box.__room, cv = box.querySelector('.gl-room-canvas');
    if (!R || !cv) return;
    var ctx = cv.getContext('2d');
    if (!ctx) return;
    var t0 = null, raf = 0, W = 0, dpr = 1;
    var STEP = 800, OUT = 500, DUR = 420;
    function size() {
      var w = cv.clientWidth;
      if (!w) return false;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (w !== W) { W = w; cv.width = Math.round(w * dpr); cv.height = Math.round(w * R.h / R.w * dpr); }
      return true;
    }
    function ease(x) { var c = 1.7; x = x - 1; return 1 + (c + 1) * x * x * x + c * x * x; }   // a little overshoot
    function draw(now) {
      raf = 0;
      if (!size()) return;
      var k = W / R.w, done = true;
      ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0);
      ctx.clearRect(0, 0, R.w, R.h);
      R.dots.forEach(function (d) {
        var s = 1;
        if (t0 !== null && anim) {
          var t = (now - t0 - d.f * STEP - (d.out ? OUT : 0)) / DUR;
          if (t < 1) done = false;
          if (t <= 0) return;
          s = t >= 1 ? 1 : ease(t);
        } else if (anim) return;                         // not started: nothing shown
        ctx.globalAlpha = Math.min(1, s);
        ctx.beginPath(); ctx.arc(d.x, d.y, Math.max(0.01, R.r * s), 0, 2 * Math.PI);
        ctx.fillStyle = d.col; ctx.fill();
      });
      ctx.globalAlpha = 1;
      if (!done) raf = window.requestAnimationFrame(draw);
    }
    function play() { if (t0 !== null) return; t0 = performance.now(); if (!raf) raf = window.requestAnimationFrame(draw); }
    function reset() { t0 = null; if (raf) { window.cancelAnimationFrame(raf); raf = 0; } draw(performance.now()); }
    if (!anim) { t0 = null; draw(performance.now()); window.addEventListener('resize', function () { draw(performance.now()); }); return; }
    new IntersectionObserver(function (en) {
      en.forEach(function (e) {
        if (e.isIntersecting) play();
        else if (e.boundingClientRect.top > (e.rootBounds ? e.rootBounds.height : window.innerHeight) / 2) reset();   // left below: play again later
      });
    }, { threshold: 0, rootMargin: '0px 0px -15% 0px' }).observe(box);
    window.addEventListener('resize', function () { W = 0; draw(performance.now()); });
    draw(performance.now());
  }

  // ---- Wiring ----------------------------------------------------------------------
  var moSec = null;
  function update() { if (moSec) moUpdate(moSec); }
  var ticking = false;
  function schedule() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () { ticking = false; update(); });
  }
  function init() {
    pubsMore();
    moSec = document.querySelector('.gl-shell .gl-mo');
    var room = document.querySelector('.gl-shell #gl-room');
    if (room) roomAnim(room);
    if (moSec) {
      var st = moSec.querySelector('.gl-mo-stage');
      var docs = moSec.querySelector('#gl-mo-docs');
      if (st && docs) moDocs(st, docs);
    }
    update();
    document.addEventListener('scroll', schedule, { passive: true, capture: true });
    window.addEventListener('resize', schedule);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule);
    window.addEventListener('load', schedule);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

// ---- Menu ----------------------------------------------------------------------
// Opens and closes the panel and marks the current section.
(function () {
  'use strict';
  function init() {
    var nav = document.querySelector('.gl-shell .gl-menu');
    if (!nav) return;
    var btn = nav.querySelector('.gl-menu-btn'), panel = nav.querySelector('.gl-menu-panel');
    var links = Array.prototype.slice.call(nav.querySelectorAll('.gl-menu-list a'));
    function set(open) {
      nav.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      panel.hidden = !open;
      if (open) mark();
    }
    btn.addEventListener('click', function (e) { e.stopPropagation(); set(panel.hidden); });
    panel.addEventListener('click', function (e) { if (e.target.closest('a')) set(false); });
    document.addEventListener('click', function (e) { if (!panel.hidden && !nav.contains(e.target)) set(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !panel.hidden) { set(false); btn.focus(); }
    });
    // current section: the last one whose top is above the middle of the screen
    var secs = links.map(function (a) { return document.getElementById(a.getAttribute('href').slice(1)); });
    var tick = false;
    function mark() {
      tick = false;
      var mid = window.innerHeight / 2, cur = -1;
      secs.forEach(function (sec, i) { if (sec && glEdge(sec).top <= mid) cur = i; });
      links.forEach(function (a, i) { a.classList.toggle('is-current', i === Math.max(0, cur)); });
    }
    window.addEventListener('scroll', function () {
      if (!tick && !panel.hidden) { tick = true; window.requestAnimationFrame(mark); }
    }, { passive: true });
    // phones: the top bar tucks away while scrolling down, back on scroll up
    var bar = nav.closest('.gl-topbar') || nav;
    var lpanel = bar.querySelector('.gl-langmenu-panel');
    var lastY = window.pageYOffset || 0;
    window.addEventListener('scroll', function () {
      var y = window.pageYOffset || 0;
      if (window.innerWidth > 760 || !panel.hidden || (lpanel && !lpanel.hidden)) { bar.classList.remove('is-tuck'); lastY = y; return; }
      if (y > lastY + 6 && y > 120) bar.classList.add('is-tuck');
      else if (y < lastY - 6 || y < 120) bar.classList.remove('is-tuck');
      if (Math.abs(y - lastY) > 6) lastY = y;
    }, { passive: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

// ---- In-page links glide ------------------------------------------------------
// Duration grows with distance (0.6 to 1.8 s); reduced motion jumps.
(function () {
  'use strict';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var raf = 0;
  function glide(y1) {
    if (raf) window.cancelAnimationFrame(raf);
    var y0 = window.pageYOffset, d = y1 - y0;
    if (reduce || Math.abs(d) < 2) { window.scrollTo(0, y1); return; }
    var dur = Math.max(600, Math.min(1800, 400 + Math.abs(d) * 0.12)), t0 = null;
    function step(now) {
      if (t0 === null) t0 = now;
      var k = Math.min(1, (now - t0) / dur);
      var e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      window.scrollTo(0, y0 + d * e);
      raf = k < 1 ? window.requestAnimationFrame(step) : 0;
    }
    raf = window.requestAnimationFrame(step);
  }
  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
    var a = e.target && e.target.closest ? e.target.closest('a[href^="#"]') : null;
    if (!a) return;
    var id = a.getAttribute('href').slice(1), el = id && document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    if (el.tagName === 'DETAILS') el.open = true;   // a footer toggle opens on arrival
    glide(glEdge(el).top + window.pageYOffset);
    if (window.history && window.history.replaceState) window.history.replaceState(null, '', '#' + id);
  });
  // a wheel or touch stops the glide
  ['wheel', 'touchstart'].forEach(function (ev) {
    window.addEventListener(ev, function () { if (raf) { window.cancelAnimationFrame(raf); raf = 0; } }, { passive: true });
  });
})();

// ---- CoP and the Agreement's bodies ------------------------------------------
// Click a body to show its text; click it again or outside to go back.
(function () {
  'use strict';
  try {
    var box = document.querySelector('.gl-shell .gl-cop');
    if (!box) return;
    var nodes = box.querySelectorAll('.gl-cop-node');
    var infos = box.querySelectorAll('.gl-cop-info');
    var spokes = box.querySelectorAll('.gl-cop-spoke');
    var cur = 'cop';
    function show(k) {
      cur = k;
      Array.prototype.forEach.call(nodes, function (n) {
        var on = n.getAttribute('data-k') === k;
        n.classList.toggle('is-active', on);
        n.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      Array.prototype.forEach.call(infos, function (p) { p.hidden = p.getAttribute('data-k') !== k; });
      Array.prototype.forEach.call(spokes, function (l) { l.classList.toggle('is-on', l.getAttribute('data-k') === k); });
      place();
    }
    // phones: the text opens under the tapped body; wider screens: in the side column
    var panel = box.querySelector('.gl-cop-panel'), side = box.querySelector('.gl-cop-side');
    function place() {
      if (!panel || !side) return;
      if (window.innerWidth <= 560) {
        var act = box.querySelector('.gl-cop-node.is-active');
        if (act && act.nextSibling !== panel) act.parentNode.insertBefore(panel, act.nextSibling);
      } else if (panel.parentNode !== side) side.appendChild(panel);
    }
    window.addEventListener('resize', place);
    Array.prototype.forEach.call(nodes, function (n) {
      n.addEventListener('click', function () {
        var k = n.getAttribute('data-k');
        show(k === cur && k !== 'cop' ? 'cop' : k);
      });
    });
    // a click outside the bodies and the text goes back to the CoP
    document.addEventListener('click', function (ev) {
      if (cur === 'cop' || !ev.target.closest) return;
      if (ev.target.closest('.gl-cop-node, .gl-cop-panel')) return;
      show('cop');
    });
    place();
  } catch (err) { if (window.console) console.error('COP block', err); }
})();

// ---- Hero: room for the drag hint ---------------------------------------------
// Keeps the text clear of the hint and key at the bottom of the hero.
(function () {
  'use strict';
  function fit() {
    var text = document.querySelector('.gl-shell .gl-hero-text');
    var note = document.querySelector('.gl-shell .gl-hero-globe-note');
    if (!text || !note) return;
    if (window.innerWidth <= 760 || window.getComputedStyle(note).position !== 'absolute') { text.style.paddingBottom = ''; return; }
    var need = note.offsetHeight + 32 + 28;   // hint height, its 32px from the bottom, a gap
    text.style.paddingBottom = need > 110 ? need + 'px' : '';
  }
  function init() {
    fit();
    window.addEventListener('resize', fit);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
