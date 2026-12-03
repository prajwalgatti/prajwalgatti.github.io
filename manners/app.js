/* The project page: builds every section's clips from data.js (written by build.py). Playback is in clips.js,
   the opener in opener.js. */
(function () {
  'use strict';
  const D = window.SITE, C = window.Clips, el = C.el;
  const view = name => document.querySelector('[data-view="' + name + '"]');

  // one band per row, its label above n clips; heads names the columns (shown under each clip on a phone)
  function rows(list, heads, fit, tags) {
    const n = list[0].clips.length, g = el('div', 'rows' + (n > 3 ? ' wide' : ''));
    g.style.setProperty('--n', n);
    if (heads) {
      const h = el('div', 'rowhead');
      heads.forEach(t => h.appendChild(el('span', t === 'Ours' ? 'is-ours' : '', t)));
      g.appendChild(h);
    }
    list.forEach(r => {
      const b = el('div', 'band ' + r.color), cl = el('div', 'rclips');
      b.appendChild(el('p', 'mlabel', r.text));
      r.clips.forEach((c, i) => cl.appendChild(heads ? C.cell(c, heads[i], tags && tags[i], fit && i > 0) : C.clip(c)));
      b.appendChild(cl);
      g.appendChild(b);
    });
    g.querySelectorAll('figcaption').forEach(f => { if (f.textContent === 'Ours') f.classList.add('is-ours'); });   // its phone label
    C.group(g);
    return g;
  }

  // tabs: one panel on screen at a time, each built when first opened; arrow keys move between tabs
  let tabsets = 0;
  function tabs(host, label, names, build) {
    const id = 'tabs' + (++tabsets), bar = el('div', 'tabs'), panels = [];
    bar.setAttribute('role', 'tablist'); bar.setAttribute('aria-label', label);
    const btns = names.map((name, i) => {
      const b = el('button', '', name);
      b.type = 'button'; b.id = id + '-t' + i;
      b.setAttribute('role', 'tab');
      b.addEventListener('click', () => open(i));
      b.addEventListener('keydown', e => {
        const n = names.length;
        const k = e.key === 'ArrowRight' ? (i + 1) % n : e.key === 'ArrowLeft' ? (i + n - 1) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
        if (k >= 0) { e.preventDefault(); open(k); btns[k].focus(); }
      });
      bar.appendChild(b);
      return b;
    });
    host.appendChild(bar);
    function open(i) {
      btns.forEach((b, k) => { b.setAttribute('aria-selected', k === i ? 'true' : 'false'); b.tabIndex = k === i ? 0 : -1; });
      if (!panels[i]) {
        const p = panels[i] = el('div', 'panel');
        p.id = id + '-p' + i; p.setAttribute('role', 'tabpanel'); p.setAttribute('aria-labelledby', id + '-t' + i);
        p.appendChild(build(i));
        host.appendChild(p);
        btns[i].setAttribute('aria-controls', p.id);
      }
      panels.forEach((p, k) => { if (p) p.hidden = k !== i; });
    }
    open(0);
  }

  // ---- the header: the arXiv link has no URL yet, so a click on it does nothing
  document.querySelectorAll('a.nolink').forEach(a => a.addEventListener('click', e => e.preventDefault()));

  // ---- "manner" in the opening line: its definition in a bubble, on hover or focus, and on tap for touch screens.
  //      The bubble moves sideways to stay on screen; its arrow stays on the word.
  (function () {
    const d = document.querySelector('.def'), t = d.querySelector('.term'), b = d.querySelector('.bubble');
    let pinned = false;
    // placed while closed too, since the hidden bubble is still laid out and would otherwise widen a phone page
    function place() {
      const r = d.getBoundingClientRect(), bw = b.offsetWidth, m = 10, w = document.documentElement.clientWidth;
      const left = r.left + r.width / 2 - bw / 2, right = left + bw;
      const dx = left < m ? m - left : right > w - m ? w - m - right : 0;
      d.style.setProperty('--dx', dx + 'px');
    }
    function set(open) {
      d.classList.toggle('open', open);
      t.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) place();
    }
    place();
    window.addEventListener('resize', place);
    if (document.fonts) document.fonts.ready.then(place);
    d.addEventListener('mouseenter', () => set(true));
    d.addEventListener('mouseleave', () => { if (!pinned) set(false); });
    t.addEventListener('focus', () => set(true));
    t.addEventListener('blur', () => { pinned = false; set(false); });
    t.addEventListener('click', () => { pinned = !pinned; set(pinned || d.matches(':hover')); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') { pinned = false; set(false); } });
    document.addEventListener('click', e => { if (pinned && !d.contains(e.target)) { pinned = false; set(false); } });
  })();

  // ---- the opener
  window.Opener.build(view('opener'));

  // ---- pairs of real clips: an action, two manners side by side, and beside the title the aspect that differs,
  //      with the icon the paper's figure uses for it (img/types)
  const ASPECT = {tool: 'the tool', hands: 'the hands used', grasp: 'the grasp', contact: 'the contact point', placement: 'the object placement',
                  motion: 'the motion', timing: 'the timing'};
  function pairs(host, list, shown) {
    const wall = el('div', 'wall');
    list.forEach((p, i) => {
      const d = el('div', 'pair' + (i >= shown ? ' more' : '')), g = el('div', 'pairclips'), h = el('p', 'pairhead');
      h.appendChild(document.createTextNode(p.title));
      if (p.type) {
        const t = el('span', 'ptype'), ic = el('img');
        ic.src = 'img/types/' + p.type + '.svg'; ic.alt = ''; ic.width = ic.height = 20;
        t.append(ic, 'differs in ' + (ASPECT[p.type] || p.type));
        h.appendChild(t);
      }
      d.appendChild(h);
      p.clips.forEach((c, k) => g.appendChild(C.cell(c, p.texts[k], 'ref')));
      d.appendChild(g);
      C.group(g);
      wall.appendChild(d);
    });
    host.appendChild(wall);
    if (list.length > shown) {
      const b = el('button', 'textbtn', 'Show ' + (list.length - shown) + ' more actions');
      b.type = 'button';
      b.addEventListener('click', () => { wall.classList.add('all'); b.remove(); });
      host.appendChild(b);
    }
  }
  pairs(view('discovered'), D.wall.pairs, D.wall.shown);
  pairs(view('same'), D.wall.same.map(p => Object.assign({}, p, {type: null})), 3);

  // ---- section 1, the task: three rows of three clips, each row's label above it. Columns are the manners: real
  //      clips (with a line naming the manner) and ours sit on the manner's colour, the prompt-only samples on grey.
  //      A line parts the real row from the generated ones. All nine play in sync.
  (function () {
    const P = D.problem, g = el('div', 'pgrid');
    const rowsP = [['In real footage, people pour oil in different manners', 'ref', P.manners.map(m => [m.real, m.color, m.caption])],
                   ['Prompted with the action alone, a video generator performs one default manner in all three samples', 'gen', P.default.map(c => [c, 'plain'])],
                   ['Given five real clips of a manner, our method follows it in the same scene', 'gen', P.manners.map(m => [m.ours, m.color, m.text])]];
    rowsP.forEach(([name, tag, cells], r) => {
      if (r === 1) g.appendChild(el('hr', 'pdiv'));
      g.appendChild(el('p', 'prow', name));
      cells.forEach(([c, color, caption]) => {
        const t = el('div', 'ptile ' + color);
        t.appendChild(C.clip(c, tag));
        if (caption) t.appendChild(el('p', 'pcap', caption));
        g.appendChild(t);
      });
    });
    view('problem').appendChild(g);
    C.group(g);
  })();

  // ---- the method: the explainer (method/), mounted when the section comes near; the static paper figure in the
  //      page stays only for readers without script
  (function () {
    const host = view('method');
    if (!window.MethodAnim || /[?&]posters\b/.test(location.search)) return;
    const io = new IntersectionObserver(es => {
      if (!es[0].isIntersecting) return;
      io.disconnect();
      const pic = host.querySelector('picture');
      if (pic) pic.remove();
      const v = (/[?&]method=([a-g])\b/.exec(location.search) || [])[1];
      const anim = window.MethodAnim.mount(host, {variant: v || 'g'});            // g, tabs and three reference clips; ?method= shows another
      C.onPauseAll(p => { if (anim) { if (p) anim.pause(); else anim.play(); } });
    }, {rootMargin: '600px 0px'});
    io.observe(host);
  })();

  // ---- baselines: three manners by method, per action
  tabs(view('three'), 'Action', D.baselines.map(p => p.title),
       i => rows(D.baselines[i].rows, D.baselines[i].methods, true, D.baselines[i].methods.map(() => 'gen')));

  // ---- transfer: rows are the manners learnt on one action, the first column a real clip of that action, the
  //      others the new actions the tokens are reused on; one tab per learnt action
  (function () {
    const by = {};
    D.transfer.forEach(t => { (by[t.from] = by[t.from] || []).push(t); });
    const groups = Object.keys(by);
    tabs(view('transfer'), 'Learnt from', groups.map(k => k[0].toUpperCase() + k.slice(1)), i => {
      const list = by[groups[i]];
      const heads = ['Learnt from ' + groups[i]].concat(list[0].cells.map(c => c.text));
      const g = rows(list.map(t => ({color: t.color, text: t.text, clips: [t.refs[0]].concat(t.cells.map(c => c.clip))})),
                     heads, false, ['ref'].concat(list[0].cells.map(() => 'gen')));
      g.classList.add('xrows');
      g.style.setProperty('--xcols', `1.08fr repeat(${heads.length - 1}, 1fr)`);
      // a spanner over the new actions, as in a table
      const over = el('div', 'rowhead xover'), sp = el('span', 'xto', 'Transferred to');
      sp.style.gridColumn = '2 / -1';
      over.append(el('span'), sp);
      g.insertBefore(over, g.firstChild);
      return g;
    });
  })();

  // ---- the corner control: pause every clip on the page
  (function () {
    const b = document.querySelector('.pauseall');
    let p = false;
    b.addEventListener('click', () => {
      p = !p;
      b.setAttribute('aria-pressed', p ? 'true' : 'false');
      b.textContent = p ? 'Play all' : 'Pause all';
      C.pauseAll(p);
    });
  })();

  // the corner control only drives the page's clips: hide it while the YouTube video is on screen, where it would
  // sit over the player's own controls
  (function () {
    const v = document.getElementById('video'), ctl = document.querySelector('.ctl');
    if (!v || !ctl || !('IntersectionObserver' in window)) return;
    new IntersectionObserver(es => ctl.classList.toggle('away', es[0].isIntersecting), {rootMargin: '0px 0px -20% 0px'}).observe(v.querySelector('.yt'));
  })();
})();
