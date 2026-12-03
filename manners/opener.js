/* The opener. The three generated videos of an action start from the same opening frames, so stacked on top of
   each other they read as one frame. That frame splits into the three manners, which then play in sync and loop.
   The split plays once, for the first action. After two plays the opener moves on to the next action by itself (not
   while the pointer is on it), and pressing an action link shows that action and stops the moving on. Either way the
   lanes stay where they are and their contents crossfade. The five reference clips of each manner sit under its
   video and play while pointed at (or tapped). */
window.Opener = (function () {
  'use strict';
  const C = window.Clips, el = C.el;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const postersOnly = /[?&]posters\b/.test(location.search);
  const holdOne = /[?&]hold\b/.test(location.search);         // stay as one frame, for screenshots
  const narrowQ = window.matchMedia('(max-width: 760px)');
  const SCALE = 1.25;                       // the single frame, relative to one manner's video
  const T = {hold: 700, split: 750, beforePlay: 250, end: 700, reset: 300, out: 240};
  const PLAYS = 2;                          // plays of one action before the next one

  let stage, lanes, links, set = null, run = 0, timer = 0;
  let paused = calm, onscreen = true, phase = 'idle', auto = !calm, plays = 0, cur = 0, hovering = false;
  let opened = false;                       // the split has played (it plays once, for the first action)

  const wait = ms => new Promise(r => { clearTimeout(timer); timer = setTimeout(r, ms); });
  const vids = () => lanes.map(L => L.v);

  function layout(merged, instant) {
    // where each video sits when the three are one frame: over the middle one (the first on a phone), scaled up
    const narrow = narrowQ.matches, S = narrow ? 1 : SCALE, ref = narrow ? lanes[0] : lanes[1];
    stage.classList.toggle('snap', !!instant);
    const cx = ref.frame.offsetLeft + ref.frame.offsetWidth / 2, top = narrow ? ref.frame.offsetTop : ref.lane.offsetTop;
    lanes.forEach(L => {
      const dx = cx - (L.frame.offsetLeft + L.frame.offsetWidth / 2), dy = top - L.frame.offsetTop;
      L.frame.style.transform = merged ? `translate(${dx}px, ${dy}px) scale(${S})` : '';
    });
    stage.style.setProperty('--s', S);
    // room for the single frame, which is taller than a lane on a wide screen
    const need = top + ref.frame.offsetHeight * S - stage.offsetTop + 8;
    stage.style.minHeight = narrow ? '' : Math.ceil(need) + 'px';
    stage.classList.toggle('one', merged);
    stage.parentNode.classList.toggle('merged', merged);
    if (instant) { void stage.offsetWidth; stage.classList.remove('snap'); }
  }

  function ready(v) { return v.readyState >= 3 || postersOnly; }
  function allReady(token) {
    return new Promise(resolve => {
      const left = vids().filter(v => !ready(v));
      if (!left.length) return resolve();
      let n = left.length;
      const done = () => { if (--n <= 0) resolve(); };
      left.forEach(v => v.addEventListener('canplaythrough', done, {once: true}));
      setTimeout(resolve, 6000);          // a slow clip does not hold the others for ever
    }).then(() => token === run);
  }
  function seek0() {
    return Promise.all(vids().map(v => new Promise(r => {
      v.pause();
      if (!v.currentTime) return r();
      v.addEventListener('seeked', r, {once: true});
      try { v.currentTime = 0; } catch (e) { r(); }
      setTimeout(r, 800);
    })));
  }
  let guard = 0;
  function playAll() {
    phase = 'playing';
    const token = run, longest = Math.max(4, ...vids().map(v => v.duration || 0));
    clearTimeout(guard);
    guard = setTimeout(() => { if (token === run && phase === 'playing') { vids().forEach(v => v.pause()); ended(true); } },
                       (longest / C.rate() + 1.5) * 1000);    // a clip that stalls does not stop the turn
    vids().forEach(v => {
      v.playbackRate = C.rate();
      const p = v.play();
      if (p) p.catch(err => { if (err && err.name === 'NotAllowedError') setPaused(true); });
    });
  }

  // the opening of an action: one frame, the split, then play
  async function cycle(token) {
    if (!(await allReady(token))) return;
    if (!go(token)) return;
    phase = 'merged';
    if (holdOne) return;
    await wait(T.hold); if (!go(token)) return;
    phase = 'splitting'; opened = true;
    layout(false);
    await wait(T.split + T.beforePlay); if (!go(token)) return;
    playAll();
  }
  const go = token => token === run && !paused && onscreen;

  async function ended(force) {
    if (phase !== 'playing' || (force !== true && vids().some(v => !v.ended))) return;
    clearTimeout(guard);
    const token = run;
    phase = 'ending';
    await wait(T.end); if (!go(token)) return;
    if (auto && !hovering && ++plays >= PLAYS) next(); else restart(token);
  }
  // a later action: once split, the lanes stay put and only their contents crossfade, then the new videos play
  async function start(token) {
    if (!(await allReady(token))) return;
    if (go(token)) playAll();
  }
  const next = () => switchTo((cur + 1) % window.SITE.opener.length);
  let swaps = 0;
  function switchTo(i) {
    opened = true;
    const id = ++swaps;
    run++; clearTimeout(timer); clearTimeout(guard); phase = 'swapping';
    vids().forEach(v => v.pause());
    stage.classList.add('swap');
    // its own timer, not wait(): a pause or scroll during the fade must not leave the lanes empty
    setTimeout(() => {
      if (id !== swaps) return;                     // another switch took over
      show(i);
      void stage.offsetWidth;
      stage.classList.remove('swap');
    }, T.out);
  }
  // later loops stay split: a short dip back to the first frame, then play again
  async function restart(token) {
    stage.classList.add('reset');
    await seek0(); if (!go(token)) return;
    await wait(T.reset); if (!go(token)) return;
    stage.classList.remove('reset');
    playAll();
  }

  function show(i) {
    set = window.SITE.opener[i];
    cur = i; plays = 0;
    run++; clearTimeout(timer); phase = 'idle';
    links.forEach((b, k) => b.setAttribute('aria-pressed', k === i ? 'true' : 'false'));
    set.manners.forEach((m, k) => {
      const L = lanes[k];
      L.lane.className = 'lane ' + m.color;
      L.label.textContent = m.text;
      L.v.pause();
      L.v.poster = m.gen.poster;
      if (postersOnly) { L.img.src = m.gen.poster; } else { L.v.src = m.gen.src; L.v.load(); }
      L.refs.textContent = '';
      m.refs.forEach(r => L.refs.appendChild(refClip(r)));
    });
    layout(!opened, true);
    if (calm) { layout(false, true); setPaused(true); return; }
    if (!paused) (opened ? start : cycle)(run);
  }

  // a reference clip: its first frame until pointed at or tapped, then it plays (and loads only then)
  function refClip(r) {
    const f = el('figure', 'clip refclip');
    const im = el('img'); im.src = r.poster; im.alt = ''; im.loading = 'lazy';
    f.appendChild(im);
    if (postersOnly) return f;
    let v = null;
    const start = () => {
      if (!v) {
        v = el('video'); v.muted = true; v.playsInline = true; v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
        v.loop = true; v.poster = r.poster; v.src = r.src;
        f.appendChild(v);
      }
      f.classList.add('on');
      v.playbackRate = C.rate();
      const p = v.play(); if (p) p.catch(() => {});
    };
    const stop = () => { if (v) { v.pause(); } f.classList.remove('on'); };
    f.addEventListener('mouseenter', start);
    f.addEventListener('mouseleave', stop);
    f.addEventListener('click', e => { e.stopPropagation(); if (f.classList.contains('on')) stop(); else start(); });
    return f;
  }

  function setPaused(p) {
    paused = p;
    stage.classList.toggle('paused', p);
    if (p) { run++; clearTimeout(timer); vids().forEach(v => v.pause()); return; }
    resume();
  }
  function resume() {
    if (paused || !onscreen) return;
    run++;
    if (phase === 'playing' && vids().some(v => !v.ended)) {
      vids().forEach(v => { if (!v.ended) { v.playbackRate = C.rate(); v.play().catch(() => {}); } });
      return;
    }
    const token = run;
    if (!opened) seek0().then(() => { if (go(token)) { layout(true); cycle(token); } });   // not split yet: the opening again
    else if (phase === 'idle' || phase === 'swapping') seek0().then(() => { if (go(token)) start(token); });
    else restart(token);                                                                    // already split: just loop
  }

  function build(host) {
    const sets = window.SITE.opener;
    stage = el('div', 'stage');
    lanes = [0, 1, 2].map(() => {
      const lane = el('div', 'lane'), label = el('p', 'mlabel'), frame = el('div', 'frame');
      const v = el('video');
      v.muted = true; v.defaultMuted = true; v.playsInline = true; v.preload = 'auto';
      v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
      frame.appendChild(v);
      let img = null;
      if (postersOnly) { img = el('img'); img.alt = ''; frame.appendChild(img); v.hidden = true; }
      frame.appendChild(el('span', 'tag one-tag', 'Opening frames'));
      frame.appendChild(el('span', 'tag gen gen-tag', 'Generated'));
      const refs = el('div', 'refs');
      lane.append(label, frame, refs);
      stage.appendChild(lane);
      v.addEventListener('ended', () => ended());
      frame.addEventListener('click', () => setPaused(!paused));
      return {lane, label, frame, v, img, refs};
    });
    const touch = window.matchMedia('(hover: none)').matches;
    const under = el('p', 'under', 'All three videos are generated from the same opening frames. The manner is specified only by the five real clips under each video, and the label above it is for the reader. ' +
                                   (touch ? 'Tap a clip to play it.' : 'Point at a clip to play it.'));
    const bar = el('div', 'actions');
    bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Action');
    links = sets.map((s, i) => {
      const b = el('button', '', s.title);
      b.type = 'button';
      b.addEventListener('click', () => {
        auto = false;
        if (paused && !calm) { paused = false; stage.classList.remove('paused'); }
        if (calm) show(i); else switchTo(i);
      });
      bar.appendChild(b);
      return b;
    });
    host.append(stage, under, bar);
    stage.addEventListener('mouseenter', () => { hovering = true; });
    stage.addEventListener('mouseleave', () => { hovering = false; });
    new IntersectionObserver(es => es.forEach(e => {
      const was = onscreen;
      onscreen = e.isIntersecting;
      if (!onscreen) { run++; clearTimeout(timer); vids().forEach(v => v.pause()); } else if (!was) resume();
    }), {threshold: 0.15}).observe(stage);
    C.onPauseAll(p => setPaused(p));
    let rz = 0;
    window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => layout(stage.classList.contains('one'), true), 120); });
    C.onRate(r => vids().forEach(v => { v.playbackRate = r; }));
    show(0);
  }

  return {build, pause: () => setPaused(true), play: () => setPaused(false), isPaused: () => paused};
})();
