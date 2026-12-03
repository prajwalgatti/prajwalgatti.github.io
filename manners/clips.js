/* Clips and their playback, shared by the project page and the benchmark browser.
   The clips of one grid form a group. A group loads when it nears the viewport, plays while it is on screen,
   restarts all its clips at once when the longest has ended (so a comparison stays on the same moment), and
   gives its video players back when it is far away. A click or Enter on a clip pauses or resumes its group. */
window.Clips = (function () {
  'use strict';
  const postersOnly = /[?&]posters\b/.test(location.search);       // first frames as images, for layout screenshots
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;   // then nothing plays until asked
  let rate = 1;
  try { rate = parseFloat(localStorage.getItem('clip-rate')) || 1; } catch (e) { /* storage may be blocked */ }

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  const TAGS = {ref: 'Real', gen: 'Generated'};

  // one clip; tag is 'ref', 'gen' or a name to show on it; fit letterboxes a clip of another shape
  function clip(c, tag, fit) {
    const f = el('figure', 'clip' + (fit ? ' fit' : ''));
    if (!fit) f.style.aspectRatio = c.w + ' / ' + c.h;
    if (postersOnly) {
      const im = el('img'); im.src = c.poster; im.alt = '';
      f.appendChild(im);
    } else {
      const v = el('video');
      v.muted = true; v.defaultMuted = true; v.playsInline = true;
      v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
      v.preload = 'none'; v.dataset.poster = c.poster; v.dataset.src = c.src;      // both are set when the grid comes near
      f.appendChild(v);
    }
    if (tag) f.appendChild(el('span', 'tag ' + (tag === 'ref' || /^(Reference|Real)/.test(tag) ? 'ref' : 'gen'), TAGS[tag] || tag));
    return f;
  }
  function cell(c, caption, tag, fit) {
    const f = el('figure', 'cell');
    f.appendChild(clip(c, tag, fit));
    f.appendChild(el('figcaption', '', caption));
    return f;
  }

  const groups = new Map();
  class Group {
    constructor(root) {
      this.root = root;
      this.videos = Array.from(root.querySelectorAll('video'));
      this.loaded = false; this.onscreen = false; this.paused = calm; this.turn = 0; this.timer = 0;
      this.set = null;               // the clips of the current loop
      this.onEnded = () => this.ended();
      this.onClick = e => { if (e.target.closest('.clip')) this.toggle(); };
      this.onKey = e => {
        if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('clip')) { e.preventDefault(); this.toggle(); }
      };
      this.videos.forEach(v => v.addEventListener('ended', this.onEnded));
      root.addEventListener('click', this.onClick);
      root.addEventListener('keydown', this.onKey);
      root.classList.toggle('paused', this.paused);
      // one tab stop per grid: its first clip, which pauses or plays all of them
      Array.from(root.querySelectorAll('.clip')).forEach((c, i) => {
        if (i === 0 && this.videos.length) { c.tabIndex = 0; c.setAttribute('role', 'button'); c.setAttribute('aria-label', 'Pause or play these clips'); }
      });
    }
    live() { return this.videos.filter(v => !v.error && v.offsetParent !== null); }    // not broken, not hidden
    posters() { this.videos.forEach(v => { if (!v.poster) v.poster = v.dataset.poster; }); }
    load() {
      if (this.loaded) return;
      this.loaded = true;
      this.posters();
      this.live().forEach(v => { v.preload = 'auto'; v.src = v.dataset.src; v.load(); });
    }
    unload() {                       // far from the viewport: give the players back, the posters stay
      if (!this.loaded) return;
      this.loaded = false; this.set = null; this.turn++; clearTimeout(this.timer);
      this.videos.forEach(v => { v.slow = false; v.pause(); v.removeAttribute('src'); v.load(); });
    }
    play(v) {
      v.playbackRate = rate;
      const p = v.play();
      if (p) p.catch(err => { if (err && err.name === 'NotAllowedError') this.pause(true); });   // autoplay refused: wait for a click
    }
    idle() { return (this.set || []).every(v => v.ended || v.error); }
    ready(v) { return v.readyState >= 3 || v.ended; }     // Firefox reports readyState 2 once a clip has ended
    restart() {                      // every clip back to its first frame, then all play at once
      this.load();
      const turn = ++this.turn;
      clearTimeout(this.timer);
      const all = this.live();
      all.forEach(v => { if (!v.hasAttribute('src')) { v.preload = 'auto'; v.src = v.dataset.src; } });   // was hidden when the grid loaded
      const waiting = all.filter(v => !this.ready(v) && !v.slow);
      const go = () => {
        if (turn !== this.turn || !this.onscreen || this.paused) return;
        const set = all.filter(v => this.ready(v));
        if (!set.length) { this.timer = setTimeout(go, 1000); return; }     // nothing has arrived yet: keep waiting
        this.turn++;                 // a late clip or the timeout must not start it twice
        all.forEach(v => { v.slow = !this.ready(v); });                     // a late clip joins at a later restart
        this.set = set;
        set.forEach(v => { try { v.currentTime = 0; } catch (e) { /* not seekable */ } this.play(v); });
        const longest = Math.max(4, ...set.map(v => v.duration || 0));
        this.timer = setTimeout(() => this.restart(), (longest / rate + 2) * 1000);   // if a clip stalls and never ends
      };
      if (!waiting.length) return go();
      let left = waiting.length;
      waiting.forEach(v => {         // play() makes iOS buffer the clip; it does not reach canplay on its own there
        const done = () => {
          if (turn === this.turn) { v.pause(); if (--left <= 0) go(); }
          else if (v.slow) { v.pause(); v.slow = false; }
        };
        v.playbackRate = rate;
        const p = v.play();
        if (!p) { v.addEventListener('canplay', done, {once: true}); return; }
        p.then(done, err => {
          if (err && err.name === 'NotAllowedError') this.pause(true);
          else if (turn === this.turn && --left <= 0) go();
        });
      });
      this.timer = setTimeout(go, 6000);          // a slow clip does not hold the others for ever
    }
    ended() {
      if (this.onscreen && !this.paused && this.idle()) {
        clearTimeout(this.timer);
        this.timer = setTimeout(() => this.restart(), 300);
      }
    }
    resume() {
      if (!this.loaded || !this.set || this.idle()) return this.restart();
      this.set.forEach(v => { if (!v.ended) this.play(v); });
    }
    pause(refused) {
      this.refused = !!refused;
      this.paused = true; this.turn++; clearTimeout(this.timer);
      this.videos.forEach(v => v.pause());
      this.root.classList.add('paused');
    }
    show() { this.onscreen = true; if (!this.paused) this.resume(); }
    hide() { this.onscreen = false; this.turn++; clearTimeout(this.timer); this.videos.forEach(v => v.pause()); }
    toggle() {
      if (!this.paused) return this.pause();
      this.paused = false; this.root.classList.remove('paused');
      groups.forEach(g => {          // the browser had refused autoplay: one accepted click frees every grid
        if (g !== this && g.paused && g.refused) { g.paused = false; g.refused = false; g.root.classList.remove('paused'); }
      });
      if (!this.onscreen) return;
      this.load();                   // play at once, inside the click, so a browser that refused autoplay allows it
      this.set = this.live();
      this.set.forEach(v => { if (v.ended) { try { v.currentTime = 0; } catch (e) { /* not seekable */ } } this.play(v); });
    }
    speed() { this.videos.forEach(v => { v.playbackRate = rate; }); }
    destroy() {
      this.unload();
      this.videos.forEach(v => v.removeEventListener('ended', this.onEnded));
      this.root.removeEventListener('click', this.onClick);
      this.root.removeEventListener('keydown', this.onKey);
      [soon, near, seen, far].forEach(o => o.unobserve(this.root));
      groups.delete(this.root);
    }
  }
  const each = f => es => es.forEach(e => { const g = groups.get(e.target); if (g) f(g, e.isIntersecting); });
  const soon = new IntersectionObserver(each((g, on) => { if (on) g.posters(); }), {rootMargin: '2000px 0px'});
  const near = new IntersectionObserver(each((g, on) => { if (on && !g.paused) g.load(); }), {rootMargin: '350px 0px'});
  const seen = new IntersectionObserver(each((g, on) => { if (on) g.show(); else g.hide(); }), {rootMargin: '-10% 0px'});
  const far = new IntersectionObserver(each((g, on) => { if (!on) g.unload(); }), {rootMargin: '1200px 0px'});   // phones allow about 40 players

  function group(root) {
    const g = new Group(root);
    root.classList.add('group');
    groups.set(root, g);
    if (!postersOnly) [soon, near, seen, far].forEach(o => o.observe(root));
    return g;
  }

  // the clip speed buttons and the pause-all button in the corner control
  const rateListeners = [];
  function speedControl() {
    const buttons = Array.from(document.querySelectorAll('.speed button'));
    const set = r => {
      rate = r;
      buttons.forEach(b => b.setAttribute('aria-pressed', parseFloat(b.dataset.rate) === r ? 'true' : 'false'));
      groups.forEach(g => g.speed());
      rateListeners.forEach(f => f(r));
      try { localStorage.setItem('clip-rate', String(r)); } catch (e) { /* storage may be blocked */ }
    };
    buttons.forEach(b => b.addEventListener('click', () => set(parseFloat(b.dataset.rate))));
    set(buttons.some(b => parseFloat(b.dataset.rate) === rate) ? rate : 1);
  }
  speedControl();

  // pause or play every grid at once (the opener listens through onPauseAll)
  const pauseListeners = [];
  function pauseAll(p) {
    groups.forEach(g => { if (p && !g.paused) g.pause(); else if (!p && g.paused) g.toggle(); });
    pauseListeners.forEach(f => f(p));
  }

  return {el, clip, cell, group, pauseAll, rate: () => rate, onRate: f => rateListeners.push(f),
          onPauseAll: f => pauseListeners.push(f)};
})();
