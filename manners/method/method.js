/* Animated method figure. No dependencies.
   MethodAnim.mount(el, {variant}) fetches that variant's svg from this script's folder and
   inlines it into el.
     a, b  one stage, 13 s loop: training (6 s), then inference (7 s). b has less notation.
     c, d  the paper's two panels, both moving on one 8 s clock. d has less notation.
     e     as b, with playing videos (clips/) where b draws stacks of frames or unrolled frames.
     f     as d, the panels always stacked (training above inference), each under its own heading and sentence,
           and the clock 1.3 times slower. Its file holds html (two svgs and their text), not one svg.
     g     as b with tabs, three reference clips (one per training iteration), a sentence per phase under the
           tabs (data-cap-tr and data-cap-inf on its svg) and the clock 1.3 times slower. */
(function () {
  'use strict';
  var BASE = ((document.currentScript && document.currentScript.src) || '').replace(/[^\/]*$/, '');
  var D_TR = 6, D_ALL = 13;                 // training length and whole loop, seconds
  var IT = 1.9;                         // one training iteration
  var CLIP = [1, 2, 1];                 // reference clip used by each iteration
  var EXTRA = [0.5, 0, 0.4];            // added noise on the noised clip, per draw of sigma
  var T_INF = 6.2, SWEEP0 = 0.6, SWEEP = 4.2;
  var AXIS = 180, SIGMA_H = 1 / 3;      // axis length in svg units, sigma_h as a share of the steps
  var STILL = { tr: 1.3, inf: T_INF + SWEEP0 + SWEEP * 0.5 };
  /* two-panel variants: four training iterations, and one sweep of sigma, in 8 s */
  var S_D = 8, S_CLIP = [1, 2, 1, 2], S_EXTRA = [0.5, 0, 0.4, 0.6];
  var S_SWEEP0 = 0.6, S_SWEEP = 4.4, S_STILL = 3;
  var FILES = { a: 'method.svg', b: 'method_b.svg', c: 'method_c.svg', d: 'method_d.svg', e: 'method_e.svg',
                f: 'method_f.html', g: 'method_g.svg' };
  var SLOW = { f: 1.3, g: 1.3 };         // these play their clock this many times slower
  var CLIPS = { g: [1, 2, 3] };          // reference clip of each training iteration, where not CLIP
  /* variant e: frame size in svg units, video blur in svg units, noise frames per second,
     and the loop time at which the generated video starts from its first frame */
  var FW = 224, FH = 129.2, BLUR_PR = 2.2, BLUR_OUT = 7, NOISE_FPS = 8, T_OUT = 8.5;
  var count = 0;
  var CAPTION = {
    tr: 'The loss updates only the manner tokens. The generator stays frozen.',
    inf: 'The manner tokens are read only in the first, high-noise steps.'
  };

  function clamp(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function sm(a, b, x) { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }
  function bump(a, p, b, x) { return x < p ? sm(a, p, x) : 1 - sm(p, b, x); }
  function mix(c1, c2, f) {
    var o = [];
    for (var i = 0; i < 3; i++) o.push(Math.round(c1[i] + (c2[i] - c1[i]) * f));
    return 'rgb(' + o.join(',') + ')';
  }
  var C_INIT = [244, 212, 205], C_EM = [243, 139, 126];
  var C_YEL = [255, 244, 204], C_YELE = [230, 198, 110], C_OFF = [236, 238, 241], C_OFFE = [201, 205, 211];

  function mount(el, opts) {
    opts = opts || {};
    var variant = FILES[opts.variant] ? opts.variant : 'a';
    var split = variant === 'c' || variant === 'd' || variant === 'f';
    var slow = SLOW[variant] || 1;
    var D = (split ? S_D : D_ALL) * slow;
    var n = ++count;
    var root = document.createElement('div');
    root.className = 'mf-root mf-v-' + variant;
    root.innerHTML = (split ? '' :
      '<div class="mf-bar">' +
      '<button type="button" class="mf-tab" data-ph="tr">Training<i><b></b></i></button>' +
      '<button type="button" class="mf-tab" data-ph="inf">Inference<i><b></b></i></button>' +
      '<button type="button" class="mf-play" aria-label="Pause the animation">Pause</button>' +
      '</div>' + (opts.caption || variant === 'g' ? '<p class="mf-cap" aria-live="off"></p>' : '')) +
      '<div class="mf-stage"></div>' +
      '<img class="mf-fallback" alt="" loading="lazy">' + (variant === 'g' ? '<div class="mf-stack"></div>' : '');
    var stage = root.querySelector('.mf-stage');
    var img = root.querySelector('.mf-fallback');
    img.src = opts.fallback || BASE + '../img/method.webp';
    img.alt = opts.alt || 'Overview of the method. Training learns the manner tokens with a frozen generator. Inference reads them only at high noise.';
    el.appendChild(root);

    var api = { el: root, play: play, pause: pause, seek: seek, ready: null };
    api.ready = fetch(opts.svg || BASE + FILES[variant])
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(function (txt) {
        /* ids are made unique from the second instance on, so several can share a page */
        if (n > 1) txt = txt.replace(/mf-(i-|clip|title|desc)/g, 'mf' + n + '-$1');
        stage.innerHTML = txt; stacked2(); start();
      })
      .catch(function () { root.classList.add('mf-narrow'); });

    /* variant g on a narrow screen: training (a) above inference (b), each half of the paper figure under the sentence
       its tab shows (data-cap-tr / data-cap-inf on the svg). Without the svg the plain fallback image stays. */
    function stacked2() {
      var box = root.querySelector('.mf-stack'), sd = stage.querySelector('svg');
      if (!box || !sd || !sd.dataset.capTr) return;
      [['Training', sd.dataset.capTr, 'method_a.webp'], ['Inference', sd.dataset.capInf, 'method_b.webp']].forEach(function (x) {
        var p = document.createElement('p'), b = document.createElement('b'), im = document.createElement('img');
        b.textContent = x[0]; p.append(b, x[1]);
        im.src = BASE + '../img/' + x[2]; im.alt = x[0] + '. ' + x[1]; im.loading = 'lazy';
        box.append(p, im);
      });
      root.classList.add('mf-has-stack');
    }

    var t = 0, playing = false, wanted, visible = false, narrow = false, raf = 0, last = 0, render;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var playBtn = root.querySelector('.mf-play');

    function start() {
      render = split ? buildSplit(root) : build(root, CLIPS[variant] || CLIP);
      if (slow !== 1) render = (function (r) { return function (x) { r(x / slow); }; })(render);
      if (variant === 'e') render = buildVideo(root, stage, render);
      wanted = opts.autoplay !== false && !reduce;
      t = opts.time != null ? opts.time : (reduce ? (split ? S_STILL : STILL.tr) * slow : 0);
      render(t);
      label();
      if (split) {
        /* no buttons: a click, Space or Enter on the figure pauses and resumes */
        stage.tabIndex = 0;
        stage.setAttribute('role', 'button');
        stage.addEventListener('keydown', function (e) {
          if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggle(); }
        });
      }
      root.querySelectorAll('.mf-tab').forEach(function (b) {
        b.addEventListener('click', function () {
          var ph = b.getAttribute('data-ph');
          seek((wanted ? (ph === 'tr' ? 0 : T_INF) : STILL[ph]) * slow);
        });
      });
      if (playBtn) playBtn.addEventListener('click', toggle);
      stage.addEventListener('click', toggle);
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (es) {
          visible = es[es.length - 1].isIntersecting; sync();
        }, { threshold: 0.3 }).observe(root);
      } else { visible = true; }
      if ('ResizeObserver' in window) {
        new ResizeObserver(function () {
          narrow = el.clientWidth < (opts.minWidth || 700);
          root.classList.toggle('mf-narrow', narrow);
          if (split && variant !== 'f') stack(el.clientWidth < (opts.stackBelow || 1000));
          sync();
        }).observe(el);
      }
      sync();
    }
    /* Two-panel variants put (b) under (a) when the container is too narrow for both side by side. */
    var stacked = null;
    function stack(on) {
      if (on === stacked) return;
      stacked = on;
      var svg = stage.querySelector('svg'), d = svg.dataset;
      var pb = +d.pb, top = +d.ptop, ph = +d.ph, gap = 34;
      svg.setAttribute('viewBox', on ? '0 0 1200 ' + (2 * ph + gap) : '0 0 ' + (pb + 1156) + ' ' + ph);
      svg.querySelector('.mf-pb').setAttribute('transform',
        on ? 'translate(0,' + (ph + gap + top) + ')' : 'translate(' + pb + ',' + top + ')');
      var tb = svg.querySelector('.mf-tb');
      tb.setAttribute('x', on ? 10 : pb + 10);
      tb.setAttribute('y', on ? ph + gap + 40 : 40);
      [].forEach.call(svg.querySelectorAll('.mf-pt'), function (x) { x.setAttribute('font-size', on ? 31 : 40); });
      svg.querySelector('.mf-div').style.display = on ? 'none' : '';
    }
    function label() {
      if (!playBtn) { stage.setAttribute('aria-label', (wanted ? 'Pause' : 'Play') + ' the animation'); return; }
      playBtn.textContent = wanted ? 'Pause' : 'Play';
      playBtn.setAttribute('aria-label', (wanted ? 'Pause' : 'Play') + ' the animation');
    }
    function toggle() { wanted = !wanted; label(); sync(); }
    function play() { wanted = true; label(); sync(); }
    function pause() { wanted = false; label(); sync(); }
    function seek(x) { t = ((x % D) + D) % D; if (render) render(t); }
    function sync() {
      var go = wanted && visible && !narrow;
      if (go && !playing) { playing = true; last = 0; raf = requestAnimationFrame(tick); }
      if (!go && playing) { playing = false; cancelAnimationFrame(raf); }
      if (render && render.live) render.live(playing);
    }
    function tick(now) {
      if (!playing) return;
      if (last) t = (t + Math.min(0.1, (now - last) / 1000)) % D;
      last = now;
      render(t);
      raf = requestAnimationFrame(tick);
    }
    return api;
  }

  /* Collects the animated nodes once and returns render(t). */
  function build(root, order) {
    function all(s) { return Array.prototype.slice.call(root.querySelectorAll(s)); }
    function op(list, v) { v = v < 0.004 ? 0 : v; for (var i = 0; i < list.length; i++) list[i].style.opacity = v; }
    var tr = all('.mf-tr'), inf = all('.mf-inf');
    var ids = order.filter(function (c, i) { return order.indexOf(c) === i; });
    var cs = {}, ps = {};
    ids.forEach(function (c) { cs[c] = all('.mf-c' + c); ps[c] = all('.mf-p' + c); });
    var svg = root.querySelector('svg'), sd = svg ? svg.dataset : {};
    var caps = sd.capTr ? { tr: sd.capTr, inf: sd.capInf } : CAPTION;
    var pred = all('.mf-pred'), nzover = all('.mf-nzover'), dots = all('.mf-dot');
    var loss = all('.mf-loss')[0], grad = all('.mf-grad'), run = all('.mf-gradrun')[0];
    var em = all('.mf-em'), ghost = all('.mf-ghost'), panel = all('.mf-panel');
    var labEm = all('.mf-lab-em'), labEms = all('.mf-lab-ems'), labEmK = all('.mf-lab-emk');
    var sharp = all('.mf-sharp'), onoise = all('.mf-onoise'), head = all('.mf-head')[0];
    var cond = all('.mf-cond')[0], sge = all('.mf-sge'), slt = all('.mf-slt');
    var tabs = all('.mf-tab'), cap = all('.mf-cap')[0];
    var bars = tabs.map(function (b) { return b.querySelector('b'); });
    var LEN = run.getTotalLength(), SEG = 90;
    run.style.strokeDasharray = SEG + ' ' + (LEN + 2 * SEG);
    var centre = em.map(function (r) {
      return [+r.getAttribute('x') + r.getAttribute('width') / 2, +r.getAttribute('y') + r.getAttribute('height') / 2];
    });
    var phase = '';

    return function render(t) {
      var oTr = 1 - sm(5.7, 5.95, t) + sm(12.8, 13, t);   // training parts fade out, then
      var m = sm(5.95, 6.2, t) - sm(12.55, 12.8, t);      // inference parts fade in (and back)
      op(tr, oTr); op(inf, m); op(panel, oTr); op(labEm, oTr);

      /* ---- training ---- */
      var tt = t > 12 ? 0 : Math.min(t, 5.7);
      var k = Math.min(2, Math.floor(tt / IT)), u = tt - k * IT;
      var w = k === 0 ? 1 : sm(0, 0.25, u);               // crossfade to this iteration's clip
      var now = order[k], before = k ? order[k - 1] : -1;
      ids.forEach(function (c) {
        op(cs[c], c === now ? w : c === before ? 1 - w : 0);
        op(ps[c], c === now ? 1 : 0);
      });
      op(nzover, k === 0 ? EXTRA[0] : EXTRA[k - 1] + (EXTRA[k] - EXTRA[k - 1]) * w);
      for (var i = 0; i < dots.length; i++) {
        var a = i < k ? 0.25 : i === k ? sm(0, 0.18, u) : 0;
        dots[i].style.opacity = a;
        dots[i].setAttribute('transform', 'translate(0,' + (i === k ? -(1 - a) * 12 : 0).toFixed(1) + ')');
      }
      op(pred, sm(0.4, 0.7, u) * (1 - sm(1.72, 1.88, u)));
      var lp = bump(0.72, 0.9, 1.2, u);
      loss.setAttribute('stroke-width', (2.6 + 2.4 * lp).toFixed(2));
      loss.setAttribute('fill', mix([255, 255, 255], [251, 222, 218], lp));
      var g = clamp((u - 0.9) / 0.6);
      op(grad, 0.3 + 0.7 * sm(0.78, 0.95, u) * (1 - sm(1.6, 1.85, u)));
      run.style.opacity = g > 0 && g < 1 ? 1 : 0;
      run.style.strokeDashoffset = (SEG - g * (LEN + SEG)).toFixed(1);
      var learn = t < 5.7 ? (k + sm(1.45, 1.7, u)) / 3 : t > 12.5 ? 1 - sm(12.8, 13, t) : 1;
      var flash = t < 5.7 ? bump(1.42, 1.55, 1.8, u) : 0;

      /* ---- inference ---- */
      var p = clamp((t - T_INF - SWEEP0) / SWEEP);        // share of the denoising steps done
      var off = sm(SIGMA_H, SIGMA_H + 0.05, p);           // tokens dropped once sigma < sigma_h
      head.setAttribute('transform', 'translate(' + (p * AXIS).toFixed(1) + ',0)');
      op(onoise, 1 - sm(0, 0.62, p));
      op(sharp, sm(0.38, 0.9, p));
      op(sge, 1 - off); op(slt, off);
      cond.setAttribute('fill', mix(C_YEL, C_OFF, off));
      cond.setAttribute('stroke', mix(C_YELE, C_OFFE, off));
      op(labEms, m * (1 - 0.72 * off));
      op(labEmK, 1 - 0.72 * off * m);
      op(ghost, off * m * 0.85);
      var gone = off * (1 - sm(12.8, 13, t));
      var fill = mix(C_INIT, C_EM, learn), sc = 1 + 0.16 * flash, fo = 1 - gone;
      for (i = 0; i < em.length; i++) {
        em[i].setAttribute('fill', fill);
        em[i].style.opacity = fo < 0.004 ? 0 : fo;
        em[i].setAttribute('transform', 'translate(' + centre[i][0] + ',' + centre[i][1] + ') scale(' + sc.toFixed(3) +
          ') translate(' + (-centre[i][0]) + ',' + (-centre[i][1]) + ')');
      }

      /* ---- tabs ---- */
      var ph = t < D_TR ? 'tr' : 'inf';
      bars[0].style.transform = 'scaleX(' + (ph === 'tr' ? t / D_TR : 0).toFixed(4) + ')';
      bars[1].style.transform = 'scaleX(' + (ph === 'inf' ? (t - D_TR) / (D_ALL - D_TR) : 0).toFixed(4) + ')';
      if (ph !== phase) {
        phase = ph;
        tabs[0].classList.toggle('mf-on', ph === 'tr');
        tabs[1].classList.toggle('mf-on', ph === 'inf');
        tabs[0].setAttribute('aria-pressed', ph === 'tr');
        tabs[1].setAttribute('aria-pressed', ph === 'inf');
        if (cap) cap.textContent = caps[ph];
      }
    };
  }

  /* The two-panel variants. Training lives in .mf-pa and inference in .mf-pb, and both run at once. */
  function buildSplit(root) {
    function all(s) { return Array.prototype.slice.call(root.querySelectorAll(s)); }
    function op(list, v) { v = v < 0.004 ? 0 : v; for (var i = 0; i < list.length; i++) list[i].style.opacity = v; }
    var c1 = all('.mf-c1'), c2 = all('.mf-c2'), p1 = all('.mf-p1'), p2 = all('.mf-p2');
    var pred = all('.mf-pred'), nzover = all('.mf-nzover'), dots = all('.mf-dot');
    var loss = all('.mf-loss')[0], grad = all('.mf-grad'), run = all('.mf-gradrun')[0];
    var emA = all('.mf-pa .mf-em'), emB = all('.mf-pb .mf-em'), ghost = all('.mf-ghost');
    var labEms = all('.mf-lab-ems');
    var sharp = all('.mf-sharp'), onoise = all('.mf-onoise'), head = all('.mf-head')[0];
    var cond = all('.mf-cond')[0], sge = all('.mf-sge'), slt = all('.mf-slt');
    var N = S_CLIP.length, T_TR = N * IT;
    var LEN = run.getTotalLength(), SEG = 90;
    run.style.strokeDasharray = SEG + ' ' + (LEN + 2 * SEG);
    var centre = emA.map(function (r) {
      return [+r.getAttribute('x') + r.getAttribute('width') / 2, +r.getAttribute('y') + r.getAttribute('height') / 2];
    });

    return function render(t) {
      /* ---- (a) training: one draw of sigma, one prediction, one update per iteration ---- */
      var k = Math.min(N - 1, Math.floor(t / IT)), u = t - k * IT;
      var back = sm(S_D - 0.35, S_D, t);                  // the tokens go back to their initial state
      var w = sm(0, 0.25, u), prev = (k + N - 1) % N;
      var is1 = S_CLIP[k] === 1;
      op(c1, is1 ? w : 1 - w); op(c2, is1 ? 1 - w : w);
      op(p1, is1 ? 1 : 0); op(p2, is1 ? 0 : 1);
      op(nzover, S_EXTRA[prev] + (S_EXTRA[k] - S_EXTRA[prev]) * w);
      for (var i = 0; i < dots.length; i++) {
        var a = (i < k ? 0.25 : i === k ? sm(0, 0.18, u) : 0);
        dots[i].style.opacity = a * (1 - back);
        dots[i].setAttribute('transform', 'translate(0,' + (i === k ? -(1 - a) * 12 : 0).toFixed(1) + ')');
      }
      op(pred, sm(0.4, 0.7, u) * (1 - sm(1.72, 1.88, u)));
      var lp = bump(0.72, 0.9, 1.2, u);
      loss.setAttribute('stroke-width', (2.6 + 2.4 * lp).toFixed(2));
      loss.setAttribute('fill', mix([255, 255, 255], [251, 222, 218], lp));
      var g = clamp((u - 0.9) / 0.6);
      op(grad, 0.3 + 0.7 * sm(0.78, 0.95, u) * (1 - sm(1.6, 1.85, u)));
      run.style.opacity = g > 0 && g < 1 ? 1 : 0;
      run.style.strokeDashoffset = (SEG - g * (LEN + SEG)).toFixed(1);
      var learn = (k + sm(1.45, 1.7, u)) / N * (1 - back);
      var sc = 1 + 0.16 * bump(1.42, 1.55, 1.8, u), fill = mix(C_INIT, C_EM, learn);
      for (i = 0; i < emA.length; i++) {
        emA[i].setAttribute('fill', fill);
        emA[i].setAttribute('transform', 'translate(' + centre[i][0] + ',' + centre[i][1] + ') scale(' + sc.toFixed(3) +
          ') translate(' + (-centre[i][0]) + ',' + (-centre[i][1]) + ')');
      }

      /* ---- (b) inference: sigma sweeps from 1 to 0, the tokens drop out at sigma_h ---- */
      var p = clamp((t - S_SWEEP0) / S_SWEEP);
      var rs = sm(S_D - 0.5, S_D - 0.15, t);              // back to pure noise for the next loop
      var off = sm(SIGMA_H, SIGMA_H + 0.05, p) * (1 - rs);
      head.setAttribute('transform', 'translate(' + (p * AXIS).toFixed(1) + ',0)');
      head.style.opacity = (1 - sm(S_D - 0.6, S_D - 0.4, t)) * sm(0, 0.25, t);
      op(onoise, Math.max(1 - sm(0, 0.62, p), rs));
      op(sharp, sm(0.38, 0.9, p) * (1 - rs));
      op(sge, 1 - off); op(slt, off);
      cond.setAttribute('fill', mix(C_YEL, C_OFF, off));
      cond.setAttribute('stroke', mix(C_YELE, C_OFFE, off));
      op(labEms, 1 - 0.72 * off);
      op(ghost, off * 0.85);
      op(emB, 1 - off);
    };
  }

  /* Variant e. Each rect.mf-vslot of the svg gets a <video> in a layer under the svg, which has a
     hole in its white rim there, so the svg's noise and labels stay on top of the video. Videos
     follow the loop time t, so a paused figure always shows the same frame. Returns render(t)
     with render.live(on), which plays or pauses the videos. */
  function buildVideo(root, stage, base) {
    var svg = stage.querySelector('svg'), vb = svg.viewBox.baseVal;
    var layer = document.createElement('div');
    layer.className = 'mf-vids';
    stage.insertBefore(layer, svg);
    var vids = [].map.call(svg.querySelectorAll('.mf-vslot'), function (r) {
      var x = +r.getAttribute('x'), y = +r.getAttribute('y');
      var w = +r.getAttribute('width'), h = +r.getAttribute('height'), rx = +r.getAttribute('rx');
      var box = document.createElement('div'), v = document.createElement('video');
      box.className = 'mf-vid';
      box.style.cssText = 'left:' + (x / vb.width * 100) + '%;top:' + (y / vb.height * 100) + '%;width:' +
        (w / vb.width * 100) + '%;height:' + (h / vb.height * 100) + '%;border-radius:' +
        (rx / w * 100) + '% / ' + (rx / h * 100) + '%';
      var src = BASE + r.getAttribute('data-src');
      v.muted = true; v.defaultMuted = true; v.loop = true; v.playsInline = true;
      v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
      v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1;
      v.disablePictureInPicture = true; v.preload = 'metadata';
      v.poster = src + '.jpg'; v.src = src + '.mp4';
      box.appendChild(v); layer.appendChild(box);
      return { box: box, v: v, role: r.getAttribute('data-role'), clip: +r.getAttribute('data-clip'), o: -1, f: '', on: false };
    });
    var flick = [].map.call(svg.querySelectorAll('.mf-flick use'), function (u) { return u; });
    var unit = 1, live = false, step = -1, loaded = false;
    function measure() { unit = (stage.clientWidth || vb.width) / vb.width; }
    measure();
    if ('ResizeObserver' in window) new ResizeObserver(function () { measure(); step = -2; render(lastT); }).observe(stage);
    var lastT = 0;

    /* the noise frames change like a video of noise: a new flip and shift at each step */
    function noise(t) {
      var n = live ? Math.floor(t * NOISE_FPS) : 0;
      if (n === step) return;
      step = n;
      for (var i = 0; i < flick.length; i++) {
        var a = Math.sin((n + 1) * 12.9898 + i * 78.233) * 43758.5453, b = Math.sin((n + 1) * 39.346 + i * 11.135) * 24634.6345;
        a -= Math.floor(a); b -= Math.floor(b);
        var q = (n + i) % 4, sx = q & 1 ? -1.2 : 1.2, sy = q & 2 ? -1.2 : 1.2;
        var tx = (sx < 0 ? FW : 0) + (sx < 0 ? 1 : -1) * a * 0.2 * FW, ty = (sy < 0 ? FH : 0) + (sy < 0 ? 1 : -1) * b * 0.2 * FH;
        flick[i].setAttribute('transform', n === 0 && !live ? '' :
          'translate(' + tx.toFixed(1) + ',' + ty.toFixed(1) + ') scale(' + sx + ',' + sy + ')');
      }
    }
    function put(d, o, blur, at, keep) {
      var v = d.v;
      o = o < 0.004 ? 0 : o;
      if (o !== d.o) { d.o = o; d.box.style.opacity = o; d.box.style.visibility = o ? '' : 'hidden'; }
      var f = blur > 0.05 ? 'blur(' + (blur * unit).toFixed(2) + 'px)' : '';
      if (f !== d.f) {
        d.f = f; v.style.filter = f; v.style.webkitFilter = f;
        v.style.transform = f ? 'scale(' + (1 + 0.012 * blur).toFixed(3) + ')' : '';
      }
      var dur = v.duration > 0 && isFinite(v.duration) ? v.duration : 4;
      at = ((at % dur) + dur) % dur;
      var run = live && (o > 0 || keep);
      if (o > 0 || keep) {
        var gap = Math.abs(v.currentTime - at);
        gap = Math.min(gap, dur - gap);
        /* while it plays the video keeps its own clock and is only pulled back when it drifts */
        if (v.readyState >= 1 && gap > (run && d.on ? 0.3 : 0.02)) { try { v.currentTime = Math.min(at, dur - 0.05); } catch (e) {} }
      }
      if (run !== d.on) {
        d.on = run;
        if (run) { var pr = v.play(); if (pr && pr.catch) pr.catch(function () { d.on = false; }); }
        else v.pause();
      }
    }
    function render(t) {
      lastT = t;
      base(t);
      noise(t);
      var oTr = 1 - sm(5.7, 5.95, t) + sm(12.8, 13, t);
      var m = sm(5.95, 6.2, t) - sm(12.55, 12.8, t);
      var tt = t > 12 ? 0 : Math.min(t, 5.7);
      var k = Math.min(2, Math.floor(tt / IT)), u = tt - k * IT;
      var w = k === 0 ? 1 : sm(0, 0.25, u);
      var pred = sm(0.4, 0.7, u) * (1 - sm(1.72, 1.88, u));
      var p = clamp((t - T_INF - SWEEP0) / SWEEP);
      for (var i = 0; i < vids.length; i++) {
        var d = vids[i];
        if (d.role === 'out') { put(d, m, BLUR_OUT * (1 - sm(0.38, 0.9, p)), t - T_OUT); continue; }
        var act = d.clip === CLIP[k];
        /* the incoming clip fades in over the outgoing one, so the page never shows through */
        var o = d.role === 'pr' ? (act ? pred : 0) : act ? w : w < 1 ? 1 : 0;
        d.box.style.zIndex = act ? 2 : 1;
        /* the prediction keeps running while hidden, so it stays in step with its reference clip */
        put(d, o * oTr, d.role === 'pr' ? BLUR_PR : 0, tt, d.role === 'pr' && act && oTr > 0);
      }
    }
    render.live = function (on) {
      if (on && !loaded) { loaded = true; vids.forEach(function (d) { d.v.preload = 'auto'; }); }
      if (on === live) return;
      live = on; step = -2;
      render(lastT);
    };
    /* a paused figure shows the frame of its time once the video has data */
    vids.forEach(function (d) { d.v.addEventListener('loadedmetadata', function () { if (!live) render(lastT); }); });
    return render;
  }

  window.MethodAnim = { mount: mount, duration: D_ALL };
})();
