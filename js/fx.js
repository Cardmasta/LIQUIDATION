/* LIQUIDATION — presentation layer: transition screens and board animations.
 * The engine calls g.anim(event) BEFORE it changes the game, and waits for the animation.
 * Animations only draw and wait, never change state, so online players stay in sync.
 * Speed: the "Animations" picker in the top bar (Slow / Normal / Fast). Click any full-screen card to skip it.
 */
(function (L) {
  'use strict';
  const C = id => L.CARDS[id];
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let speed = 1;
  try { speed = parseFloat(localStorage.getItem('liquidation-anim') || '1') || 1; } catch (e) { }
  const T = ms => (reduce ? Math.min(ms, 120) : ms * speed);
  const wait = ms => new Promise(r => setTimeout(r, T(ms)));
  const fx = { hot: null, shake: null, pulse: null };

  /* ---------- sound: bells synthesized with Web Audio (no files) ---------- */
  const Snd = { ctx: null, master: null, on: true, vol: 70 };
  try {
    Snd.on = localStorage.getItem('liquidation-sound') !== 'off';
    const v = parseInt(localStorage.getItem('liquidation-volume'), 10); if (!isNaN(v)) Snd.vol = Math.max(0, Math.min(100, v));
  } catch (e) { }
  const masterGain = () => 0.45 * Snd.vol / 100;
  function unlock() {
    try {
      if (!Snd.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        Snd.ctx = new AC();
        const comp = Snd.ctx.createDynamicsCompressor();
        Snd.master = Snd.ctx.createGain(); Snd.master.gain.value = masterGain();
        Snd.master.connect(comp); comp.connect(Snd.ctx.destination);
      }
      if (Snd.ctx.state === 'suspended') Snd.ctx.resume().catch(() => { });
    } catch (e) { }
  }
  // audio may only start from the viewer's own click or key press, so unlock on the first one
  document.addEventListener('pointerdown', unlock, true);
  document.addEventListener('keydown', unlock, true);
  // one strike of a bell: inharmonic sine partials with exponential decay, plus a short hammer click
  function strike(ctx, out, t, f0, partials, decay, vol) {
    partials.forEach(([ratio, amp, dk]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f0 * ratio;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol * amp, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + decay * dk);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + decay * dk + 0.05);
    });
    const n = ctx.createBufferSource(), buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.02), ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    n.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = f0 * 3; f.Q.value = 2;
    const ng = ctx.createGain(); ng.gain.value = vol * 0.35;
    n.connect(f); f.connect(ng); ng.connect(out); n.start(t);
  }
  const ELECTRIC = [[1, 1, 1], [2.76, .5, .6], [5.4, .28, .35], [8.93, .14, .2]];
  const CHURCH = [[0.5, .55, 1.4], [1, 1, 1], [1.19, .45, .8], [1.5, .35, .7], [2, .4, .55], [2.52, .22, .4], [3.01, .15, .3], [4.17, .08, .2]];
  // the bell sounds, written against any AudioContext (live or offline)
  function bellScore(ctx, out, t0, kind) {
    if (kind === 'opening') {
      // trading-floor opening bell: bright electric trill that swells, then one clear ding
      const len = 1.7, rate = 0.052;
      for (let t = 0, i = 0; t < len; t += rate, i++) {
        const env = Math.min(1, t / 0.15) * (t > len - 0.3 ? (len - t) / 0.3 : 1);
        strike(ctx, out, t0 + t, 1046 + (i % 2) * 6, ELECTRIC, 0.35, 0.16 * env + 0.01);
      }
      strike(ctx, out, t0 + len + 0.05, 1568, ELECTRIC, 1.4, 0.32);
      return len + 1.5;
    }
    // closing bell: a lower trill that slows down, then a deep toll that rings out
    let t = 0, rate = 0.06;
    while (t < 1.2) { strike(ctx, out, t0 + t, 698, ELECTRIC, 0.4, 0.14 * (1 - t / 1.5)); t += rate; rate *= 1.07; }
    strike(ctx, out, t0 + t + 0.1, 196, CHURCH, 3.2, 0.5);
    strike(ctx, out, t0 + t + 0.1, 392, ELECTRIC, 1.2, 0.12);
    return t + 3.4;
  }
  /* ---------- sound effects ---------- */
  const noiseBufs = new WeakMap();
  function noise(ctx) {
    let b = noiseBufs.get(ctx);
    if (!b) { b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; noiseBufs.set(ctx, b); }
    const n = ctx.createBufferSource(); n.buffer = b; return n;
  }
  function env(ctx, g, t, peak, attack, decay) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }
  function noiseHit(ctx, out, t, o) { // o: {type, f0, f1, q, peak, attack, decay, hp}
    const n = noise(ctx), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = o.type || 'bandpass'; f.Q.value = o.q || 1;
    f.frequency.setValueAtTime(o.f0, t); if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t + o.attack + o.decay);
    let node = f;
    if (o.hp) { const h = ctx.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = o.hp; f.connect(h); node = h; }
    env(ctx, g, t, o.peak, o.attack, o.decay);
    n.connect(f); node.connect(g); g.connect(out);
    n.start(t, Math.random() * 0.5); n.stop(t + o.attack + o.decay + 0.05);
  }
  function tone(ctx, out, t, o) { // o: {type, f0, f1, peak, attack, decay, lp}
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f0, t); if (o.f1) osc.frequency.exponentialRampToValueAtTime(o.f1, t + o.attack + o.decay);
    let node = osc;
    if (o.lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; osc.connect(f); node = f; }
    env(ctx, g, t, o.peak, o.attack, o.decay);
    node.connect(g); g.connect(out); osc.start(t); osc.stop(t + o.attack + o.decay + 0.05);
  }
  // every sound, written against any AudioContext (live, or offline for previews). Returns its length in seconds.
  const VOL = { tickup: 2.2, tickdn: 2.2, coin: 1.6, coinland: 1.4, draw: 2.4, whoosh: 2.4, slap: 1.8, impact: 1.6, destroy: 1.6, conquer: 0.9 };
  function score(ctx, out0, t, kind) {
    let out = out0;
    if (VOL[kind]) { out = ctx.createGain(); out.gain.value = VOL[kind]; out.connect(out0); }
    switch (kind) {
      case 'opening': case 'closing': return bellScore(ctx, out, t, kind);
      case 'draw': // a card sliding off the deck: papery swish rising in pitch
        noiseHit(ctx, out, t, { f0: 1600, f1: 5200, q: 0.9, peak: 0.55, attack: 0.02, decay: 0.15, hp: 900 });
        noiseHit(ctx, out, t + 0.03, { f0: 3000, q: 2, peak: 0.12, attack: 0.005, decay: 0.05, hp: 2000 });
        return 0.25;
      case 'whoosh': // card leaving the hand
        noiseHit(ctx, out, t, { f0: 500, f1: 2200, q: 0.8, peak: 0.22, attack: 0.12, decay: 0.25 });
        return 0.4;
      case 'slap': // card landing on the table
        noiseHit(ctx, out, t, { type: 'lowpass', f0: 4500, f1: 900, q: 0.7, peak: 0.9, attack: 0.002, decay: 0.08, hp: 300 });
        tone(ctx, out, t, { f0: 150, f1: 60, peak: 0.5, attack: 0.003, decay: 0.1 });
        return 0.2;
      case 'impact': // two units colliding: low thud, crack and a metal clang
        tone(ctx, out, t, { f0: 120, f1: 42, peak: 0.95, attack: 0.004, decay: 0.28 });
        noiseHit(ctx, out, t, { f0: 1400, f1: 400, q: 1.1, peak: 0.55, attack: 0.002, decay: 0.14 });
        [[1, .16], [2.41, .1], [3.92, .07], [5.6, .04]].forEach(([r, a]) => tone(ctx, out, t + 0.005, { f0: 380 * r, peak: a, attack: 0.002, decay: 0.38 }));
        return 0.45;
      case 'destroy': // a unit breaking apart: falling crunch with a dying glitch tone
        noiseHit(ctx, out, t, { type: 'lowpass', f0: 3500, f1: 180, q: 1.4, peak: 0.6, attack: 0.004, decay: 0.6 });
        tone(ctx, out, t, { type: 'square', f0: 320, f1: 55, peak: 0.13, attack: 0.005, decay: 0.45, lp: 1400 });
        [0, 0.07, 0.14].forEach((d, i) => tone(ctx, out, t + 0.05 + d, { type: 'square', f0: 900 - i * 250, peak: 0.06, attack: 0.002, decay: 0.04, lp: 3000 }));
        tone(ctx, out, t, { f0: 90, f1: 35, peak: 0.55, attack: 0.004, decay: 0.3 });
        return 0.8;
      case 'coin': // a coin flicked off a thumb: bright ping, then a fast flutter
        tone(ctx, out, t, { type: 'triangle', f0: 2600, peak: 0.12, attack: 0.002, decay: 0.35 });
        tone(ctx, out, t, { f0: 5200, peak: 0.05, attack: 0.002, decay: 0.2 });
        for (let i = 0; i < 9; i++) noiseHit(ctx, out, t + 0.08 + i * 0.07, { f0: 3800, q: 3, peak: 0.05 * (1 - i / 10), attack: 0.003, decay: 0.03, hp: 2500 });
        return 0.8;
      case 'coinland': // it lands on the table and rings
        tone(ctx, out, t, { f0: 140, f1: 70, peak: 0.35, attack: 0.002, decay: 0.08 });
        [[1, .14], [2.76, .08], [5.4, .04]].forEach(([r, a]) => tone(ctx, out, t, { f0: 1900 * r, peak: a, attack: 0.002, decay: 0.6 }));
        [0.09, 0.15].forEach((d, i) => tone(ctx, out, t + d, { f0: 1900, peak: 0.06 / (i + 1), attack: 0.002, decay: 0.25 }));
        return 0.9;
      case 'tickup': case 'tickdn': { // stock-ticker blip: a click and a short two-note chirp, rising or falling
        const up = kind === 'tickup';
        noiseHit(ctx, out, t, { f0: 6000, q: 2, peak: 0.6, attack: 0.001, decay: 0.012, hp: 3000 });
        tone(ctx, out, t, { type: 'square', f0: up ? 1320 : 1760, peak: 0.2, attack: 0.002, decay: 0.04, lp: 4000 });
        tone(ctx, out, t + 0.045, { type: 'square', f0: up ? 1760 : 1320, peak: 0.2, attack: 0.002, decay: 0.05, lp: 4000 });
        return 0.12;
      }
      case 'conquer': { // victory fanfare: brassy arpeggio up to a held chord, over a big bell
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((f, i) => tone(ctx, out, t + i * 0.13, { type: 'sawtooth', f0: f, peak: 0.12, attack: 0.02, decay: 0.3, lp: 2400 }));
        const tc = t + notes.length * 0.13;
        [523.25, 659.25, 783.99, 1046.5, 261.63].forEach(f => {
          const o = ctx.createOscillator(), lfo = ctx.createOscillator(), lg = ctx.createGain(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
          o.type = 'sawtooth'; o.frequency.value = f; lfo.frequency.value = 5.5; lg.gain.value = f * 0.006;
          lfo.connect(lg); lg.connect(o.frequency); lp.type = 'lowpass'; lp.frequency.value = 2200;
          g.gain.setValueAtTime(0.0001, tc); g.gain.exponentialRampToValueAtTime(0.09, tc + 0.05); g.gain.setValueAtTime(0.09, tc + 0.9); g.gain.exponentialRampToValueAtTime(0.0001, tc + 1.8);
          o.connect(lp); lp.connect(g); g.connect(out); o.start(tc); lfo.start(tc); o.stop(tc + 1.9); lfo.stop(tc + 1.9);
        });
        strike(ctx, out, tc, 261.63, CHURCH, 2.6, 0.35);
        [0.1, 0.25, 0.4, 0.55].forEach((d, i) => strike(ctx, out, tc + d, 2093 + i * 300, ELECTRIC, 0.5, 0.05));
        return tc - t + 2.7;
      }
    }
    return 0;
  }
  function sfx(kind, delayMs) {
    if (!Snd.on || reduce || Snd.vol <= 0) return;
    unlock();
    if (!Snd.ctx || Snd.ctx.state !== 'running') return;
    try { score(Snd.ctx, Snd.master, Snd.ctx.currentTime + 0.02 + (delayMs || 0) / 1000, kind); } catch (e) { }
  }
  const playBell = kind => sfx(kind);
  /* ---------- Sound drop-down: on/off + volume slider ---------- */
  const $id = id => document.getElementById(id);
  function syncSoundUI() {
    const b = $id('snd'), on = $id('snd-on'), vol = $id('snd-vol'), pct = $id('snd-pct');
    if (b) { b.textContent = '⚙ Settings ▾'; b.title = Snd.on && Snd.vol > 0 ? `Sound ${Snd.vol}%` : 'Sound off'; b.classList.toggle('muted', !Snd.on || Snd.vol <= 0); }
    if (on) on.checked = Snd.on;
    if (vol) { vol.value = Snd.vol; vol.disabled = !Snd.on; }
    if (pct) pct.textContent = Snd.vol + '%';
  }
  function setSound(on) {
    Snd.on = on; try { localStorage.setItem('liquidation-sound', on ? 'on' : 'off'); } catch (e) { }
    syncSoundUI();
    if (on) { unlock(); sfx('draw'); }
  }
  let previewT = 0;
  function setVolume(v, preview) {
    Snd.vol = Math.max(0, Math.min(100, v | 0));
    try { localStorage.setItem('liquidation-volume', String(Snd.vol)); } catch (e) { }
    if (Snd.master && Snd.ctx) Snd.master.gain.setTargetAtTime(masterGain(), Snd.ctx.currentTime, 0.02);
    syncSoundUI();
    if (preview) { clearTimeout(previewT); previewT = setTimeout(() => sfx('slap'), 120); }
  }
  {
    const b = $id('snd'), panel = $id('snd-panel');
    const open = show => { if (!panel) return; panel.hidden = !show; b.setAttribute('aria-expanded', show ? 'true' : 'false'); };
    if (b && panel) {
      b.addEventListener('click', e => { e.stopPropagation(); open(panel.hidden); });
      panel.addEventListener('click', e => e.stopPropagation());
      document.addEventListener('click', () => open(false));
      document.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) { open(false); b.focus(); } });
      $id('snd-on').addEventListener('change', e => setSound(e.target.checked));
      const vol = $id('snd-vol');
      vol.addEventListener('input', e => setVolume(+e.target.value, false));
      vol.addEventListener('change', e => setVolume(+e.target.value, true));
    }
    syncSoundUI();
  }

  const BELL_ROWS = ['      ##      ', '     ####     ', '    ######    ', '   ########   ', '   ########   ', '   ########   ', '  ##########  ', '  ##########  ', ' ############ ', '##############', '      ##      ', '     ####     '];
  function bellSVG(color, light) {
    let r = '';
    BELL_ROWS.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '#') r += `<rect x="${x}" y="${y}" width="1" height="1" fill="${y < 10 && x === 5 + Math.floor(y / 4) - 1 ? light : (y === 9 ? light : color)}"/>`; }));
    return `<svg class="bell" viewBox="0 0 14 12" shape-rendering="crispEdges" aria-hidden="true">${r}</svg>`;
  }

  function gameVisible() { const g = $('#game'); return L.ui && L.ui.g && g && !g.hidden; }
  function overlay(cls, html, ms) {
    return new Promise(res => {
      const o = document.createElement('div');
      o.className = 'fx-ov ' + cls; o.innerHTML = html; o.setAttribute('role', 'status');
      document.body.appendChild(o);
      let done = false;
      const end = () => { if (done) return; done = true; o.classList.add('out'); setTimeout(() => { o.remove(); res(); }, reduce ? 50 : 350); };
      o.addEventListener('click', end);
      setTimeout(end, reduce ? Math.min(ms, 700) : Math.max(700, ms * speed));
    });
  }
  function caption(text, cls) {
    let cap = $('#fx-cap');
    if (!cap) { cap = document.createElement('div'); cap.id = 'fx-cap'; cap.className = 'fx-cap'; document.body.appendChild(cap); }
    cap.textContent = text; cap.className = 'fx-cap show ' + (cls || '');
  }
  function hideCaption() { const cap = $('#fx-cap'); if (cap) cap.classList.remove('show'); }
  function floatText(el, text, cls) {
    if (!el) return;
    const r = el.getBoundingClientRect();
    const f = document.createElement('div');
    f.className = 'fx-float ' + (cls || ''); f.textContent = text;
    f.style.left = (r.left + r.width / 2) + 'px'; f.style.top = (r.top + r.height / 3) + 'px';
    f.style.animationDuration = T(1200) + 'ms';
    document.body.appendChild(f);
    setTimeout(() => f.remove(), T(1300) + 50);
  }
  function rerender() { if (L.ui.render) L.ui.render(); }
  function focusEl(el) {
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.top < 70 || r.bottom > innerHeight) el.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
  }
  const colEl = k => (k == null ? null : $(`.col[data-k="${k}"]`));
  function decorate() {
    if (fx.hot != null) { const c = colEl(fx.hot); if (c) c.classList.add('hot'); }
    if (fx.shake != null) { const c = colEl(fx.shake); if (c) c.classList.add('shake'); }
    if (fx.pulse != null) { const u = $(`[data-uid="${fx.pulse}"]`); if (u) u.classList.add('pulse'); }
  }
  // count a number shown in an element from a to b, one step at a time
  async function countUp(el, a, b, stepMs, fmt, sound) {
    if (!el || a === b) return;
    const dir = b > a ? 1 : -1, steps = Math.abs(b - a);
    const per = Math.max(30, Math.min(stepMs, 1600 / steps));
    for (let v = a + dir; dir > 0 ? v <= b : v >= b; v += dir) {
      if (sound) sfx(sound);
      el.textContent = fmt ? fmt(v) : String(v);
      el.classList.remove('tickpop'); void el.offsetWidth; el.classList.add('tickpop');
      await wait(per);
    }
  }

  async function fly(e) {
    const g = L.ui.g, mine = e.p === L.ui.me;
    rerender();
    let src;
    if (e.src === 'floor') src = $(`.floor [data-fiid="${e.ref}"]`);
    else if (mine) src = $(`.hand [data-iid="${e.ref}"]`);
    else src = $('.pbar.them .backs .cback:last-child') || $('.pbar.them');
    let dst = null;
    if (e.dest.kind === 'col') dst = $(`.col[data-k="${e.dest.k}"] .side-row${mine ? '.mine' : '.them'}`);
    else if (e.dest.kind === 'unit') dst = $(`[data-uid="${e.dest.uid}"]`);
    else if (e.dest.kind === 'hold') dst = mine ? $('.pbar:not(.them)') : $('.pbar.them');
    const center = e.dest.kind === 'center' || !dst;
    if (!src) return;
    const s = src.getBoundingClientRect();
    const W = 170, H = W * 88 / 63;
    const left = s.left + s.width / 2 - W / 2, top = s.top + s.height / 2 - H / 2;
    const el = document.createElement('div');
    el.className = 'fx-fly';
    el.innerHTML = L.cardHTML(C(e.id), { g });
    el.querySelector('.card').style.setProperty('--w', W + 'px');
    el.style.left = left + 'px'; el.style.top = top + 'px';
    document.body.appendChild(el);
    if (mine || e.src === 'floor') src.style.visibility = 'hidden';
    const s0 = Math.max(0.15, s.width / W);
    let tx, ty, sc;
    if (center) { tx = innerWidth / 2 - (left + W / 2); ty = innerHeight / 2 - (top + H / 2); sc = 1.35; }
    else { const d = dst.getBoundingClientRect(); tx = d.left + Math.min(d.width, 200) / 2 - (left + W / 2); ty = d.top + Math.min(d.height, 130) / 2 - (top + H / 2); sc = 0.55; }
    sfx('whoosh');
    const a = el.animate([
      { transform: `translate(0px,0px) scale(${s0})`, opacity: 0.9 },
      { transform: `translate(${tx * 0.5}px,${ty * 0.5 - 40}px) scale(${(s0 + sc) / 2 + 0.15}) rotate(${mine ? -4 : 4}deg)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${tx}px,${ty}px) scale(${sc})`, opacity: 1 }
    ], { duration: T(700), easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'forwards' });
    await a.finished.catch(() => { });
    sfx('slap');
    if (center) await wait(750);
    const b = el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: T(240), fill: 'forwards' });
    await b.finished.catch(() => { });
    el.remove();
  }

  /* coin flip: heads = seat 0 (the host, or you vs The Algorithm), tails = seat 1. The result is already decided
   * (cryptographically random, before the match starts); the animation lands on it. */
  function coinFlip(e, g) {
    const who = i => (i === L.ui.me ? 'You' : g.nameOf(i));
    const win = e.first, spins = 6;
    const end = spins * 360 + (win === 1 ? 180 : 0);
    const dur = reduce ? 200 : Math.max(900, 2200 * speed);
    sfx('coin');
    setTimeout(() => sfx('coinland'), dur);
    return overlay('fx-coin', `<p>COIN FLIP · WHO GOES FIRST</p>
<div class="coin-stage"><div class="coin" style="--end:${end}deg;animation-duration:${dur}ms"><div class="face h"><b>H</b><small>HEADS</small></div><div class="face t"><b>T</b><small>TAILS</small></div></div></div>
<div class="coin-sides"><span class="${win === 0 ? 'won' : ''}">HEADS · ${L.esc(who(0))}</span><span class="${win === 1 ? 'won' : ''}">TAILS · ${L.esc(who(1))}</span></div>
<h1 class="coin-res" style="animation-delay:${dur}ms">${win === 0 ? 'HEADS' : 'TAILS'}<br><small>${L.esc(who(win))} ${win === L.ui.me ? 'go' : 'goes'} first</small></h1>`, 2200 + 2000);
  }

  /* Wager: a small coin pop-up over the play area, seen by both players. Heads = the Wager wins. The result is
   * already decided by the engine; this only shows it. Lucky Chip Ring shows the losing flip, then the reroll. */
  function wagerFlip(e, g) {
    return new Promise(res => {
      const who = e.p === L.ui.me ? 'You' : g.nameOf(e.p);
      const area = $('.cols'), r = area ? area.getBoundingClientRect() : null;
      const o = document.createElement('div');
      o.className = 'fx-wager'; o.setAttribute('role', 'status');
      if (r && r.width && r.bottom > 0 && r.top < innerHeight) { o.style.left = (r.left + r.width / 2) + 'px'; o.style.top = ((Math.max(r.top, 0) + Math.min(r.bottom, innerHeight)) / 2) + 'px'; }
      const odds = e.loaded ? 'Loaded Dice: Heads is certain' : 'Odds 50% Heads · 50% Tails';
      o.innerHTML = `<p class="wg-h">🎲 ${L.esc(who)} ${e.p === L.ui.me ? 'Wager' : 'Wagers'} ${e.stake} Ƒ${e.free ? ' (free)' : ''} · ${L.esc(e.label)}</p>
<p class="wg-odds">${odds}</p><div class="wg-stage"></div><p class="wg-res"></p>`;
      document.body.appendChild(o);
      const stage = o.querySelector('.wg-stage'), resEl = o.querySelector('.wg-res');
      const dur = reduce ? 150 : Math.max(500, 1300 * speed);
      const flip = heads => new Promise(done => {
        const end = 5 * 360 + (heads ? 0 : 180);
        stage.innerHTML = `<div class="coin" style="--end:${end}deg;animation-duration:${dur}ms"><div class="face h"><b>H</b></div><div class="face t"><b>T</b></div></div>`;
        sfx('coin'); setTimeout(() => { sfx('coinland'); done(); }, dur);
      });
      let closed = false;
      const close = () => { if (closed) return; closed = true; o.classList.add('out'); setTimeout(() => { o.remove(); res(); }, reduce ? 50 : 300); };
      o.addEventListener('click', close);
      (async () => {
        if (e.reroll) {
          await flip(false); if (closed) return;
          resEl.className = 'wg-res lose'; resEl.textContent = 'TAILS · Lucky Chip Ring rerolls';
          await new Promise(r => setTimeout(r, reduce ? 200 : Math.max(400, 800 * speed))); if (closed) return;
          resEl.textContent = '';
        }
        await flip(e.win); if (closed) return;
        resEl.className = 'wg-res ' + (e.win ? 'win' : 'lose');
        resEl.textContent = e.win ? 'HEADS · WIN' : 'TAILS · LOSE';
        setTimeout(close, reduce ? 500 : Math.max(700, 1100 * speed));
      })();
    });
  }

  /* Sector Index sound: News and market moves tick inside their animation; card effects (Market Rumor, Pump,
   * Stock Analyst...) change a sector with no animation, so the board render calls sectorCheck to tick for those. */
  const sect = { g: null, seen: {} };
  function sectorCheck(g) {
    if (!g || g.sim) return;
    if (sect.g !== g) { sect.g = g; sect.seen = Object.assign({}, g.sectors); return; }
    let n = 0;
    for (const s of L.SECTORS) {
      const v = g.sectors[s], was = sect.seen[s];
      if (was !== undefined && v !== was) sfx(v > was ? 'tickup' : 'tickdn', 70 * n++);
      sect.seen[s] = v;
    }
  }

  function sourceEl(src, p) {
    if (src.kind === 'unit') return $(`[data-uid="${src.uid}"]`);
    if (src.kind === 'hold') return $(`[data-hold="${p}-${src.i}"]`);
    if (src.kind === 'col') return $(`.col[data-k="${src.k}"] h3`);
    if (src.kind === 'title') return $(`[data-title="${p}"]`);
    return null;
  }

  async function run(e) {
    if (!gameVisible()) return;
    const g = L.ui.g;
    switch (e.type) {
      case 'title':
        return overlay('fx-title', '<h1>LIQUIDATION</h1><p>FLESH MARKET · DECK 4 · THE FLOOR</p>', 2200);
      case 'coin': return coinFlip(e, g);
      case 'wager': return wagerFlip(e, g);
      case 'title-picked': {
        if (L.ui.renderTitleScreen) L.ui.renderTitleScreen();
        sfx('slap');
        const slot = [...document.querySelectorAll('#title-screen .ts-slot')][L.TITLES.indexOf(e.id)];
        if (slot) { slot.classList.add('just'); }
        return wait(1300);
      }
      case 'bell': {
        const open = e.bell === 'opening';
        playBell(open ? 'opening' : 'closing');
        rerender(); window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
        return overlay('fx-bell ' + (open ? 'open' : 'close'),
          `<div class="bellrow">${bellSVG(open ? '#e8b64a' : '#ff3b5c', open ? '#ffe39a' : '#ffb0b8')}<h1>${open ? 'OPENING' : 'CLOSING'}<br>BELL</h1></div><p>${open ? `ROUND ${Math.max(1, g.turn || 1)}` : 'CLASH · RAIDS · CONTROL · CONQUEST'}</p>`, 2000);
      }
      case 'sweep': {
        rerender();
        const o = document.createElement('div');
        o.className = 'fx-sweep'; o.innerHTML = `<span style="animation-duration:${T(1800)}ms">${L.esc(e.text)}</span>`;
        document.body.appendChild(o);
        await wait(1800); o.remove(); return;
      }
      case 'play': return fly(e);

      /* ---------- Opening Bell ---------- */
      case 'heal': {
        rerender(); caption(e.text, 'green');
        for (const h of e.heals) {
          const el = $(`[data-uid="${h.uid}"]`); if (!el) continue;
          focusEl(el);
          el.classList.add('healing');
          const gEl = el.querySelector('.u-s .g');
          for (let v = h.from + 1; v <= h.to; v++) {
            if (gEl) { gEl.textContent = `G${v}/${h.to}`; gEl.classList.remove('tickpop'); void gEl.offsetWidth; gEl.classList.add('tickpop'); }
            floatText(el, '+1', 'heal');
            await wait(340);
          }
          if (gEl) gEl.classList.remove('hurt');
          if (h.dunced) { el.classList.remove('dunced'); const b = [...el.querySelectorAll('.u-b i')].find(x => x.textContent === 'DUNCE'); if (b) b.remove(); floatText(el, 'READY', 'heal'); await wait(380); }
          el.classList.remove('healing');
        }
        await wait(250); hideCaption(); return;
      }
      case 'refill': {
        rerender(); caption(e.text, 'gold');
        const el = $(`[data-f="${e.p}"]`);
        if (el) { focusEl(el); floatText(el, `+${e.to - e.from} Ƒ`, 'gold'); await countUp(el, e.from, e.to, 140); }
        await wait(400); hideCaption(); return;
      }
      case 'div': {
        rerender(); caption(e.text, 'gold');
        const fEl = $(`[data-f="${e.p}"]`);
        let cur = e.from;
        for (const s of e.sources) {
          const el = sourceEl(s, e.p);
          if (el) { focusEl(el); el.classList.add('paying'); floatText(el, `+${s.amt} Ƒ`, 'gold'); }
          if (fEl && cur != null) { await countUp(fEl, cur, cur + s.amt, 160); cur += s.amt; }
          await wait(520);
          if (el) el.classList.remove('paying');
        }
        await wait(250); hideCaption(); return;
      }
      case 'solv': {
        rerender(); caption(e.text, 'green');
        floatText($(`[data-solv="${e.p}"]`), `+${e.amt} SOLVENCY`, 'heal big');
        await wait(1000); hideCaption(); return;
      }
      case 'draw': {
        const mine = e.p === L.ui.me;
        const from = $(`[data-deck="${e.p}"]`), to = mine ? $('.hand') : $('.pbar.them .backs');
        if (!from || !to) return;
        const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
        const tx = (mine ? b.left + Math.min(b.width - 80, 40 + 158 * (L.ui.g.P(e.p).hand.length)) : b.right + 6) - a.left;
        const ty = (mine ? b.top + 20 : b.top) - a.top;
        const flies = [];
        for (let i = 0; i < e.n; i++) {
          sfx('draw', T(180) * i);
          const c = document.createElement('div');
          c.className = 'fx-drawcard cback';
          c.style.left = a.left + 'px'; c.style.top = a.top + 'px';
          document.body.appendChild(c);
          const an = c.animate([
            { transform: 'translate(0,0) scale(.6) rotate(0deg)', opacity: 0 },
            { opacity: 1, offset: 0.2 },
            { transform: `translate(${tx + i * (mine ? 24 : 8)}px,${ty}px) scale(${mine ? 1.6 : 0.6}) rotate(${mine ? 6 : 0}deg)`, opacity: 1 }
          ], { duration: T(560), delay: T(180) * i, easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'forwards' });
          flies.push(an.finished.then(() => c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: T(160), fill: 'forwards' }).finished).then(() => c.remove()).catch(() => c.remove()));
        }
        await Promise.all(flies); return;
      }
      case 'floorOut': {
        rerender(); caption(e.text);
        const el = $(`.floor [data-fiid="${e.iid}"]`);
        if (el) { focusEl(el); await el.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(-40px,30px) rotate(-8deg) scale(.85)', opacity: 0 }], { duration: T(700), easing: 'ease-in', fill: 'forwards' }).finished.catch(() => { }); }
        hideCaption(); return;
      }
      case 'floorIn': {
        rerender(); caption(e.text);
        const els = e.iids.map(i => $(`.floor [data-fiid="${i}"]`)).filter(Boolean);
        els.forEach(el => (el.style.opacity = '0'));
        for (const el of els) {
          el.style.opacity = '';
          el.animate([{ transform: 'translateY(-50px) rotateY(90deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: T(600), easing: 'cubic-bezier(.2,.8,.2,1)' });
          await wait(300);
        }
        await wait(500); hideCaption(); return;
      }
      case 'news': {
        const n = L.NEWS.find(x => x.id === e.id);
        return overlay('fx-newsov', `<div class="fx-news"><h4>📰 BREAKING NEWS</h4><h2>${L.esc(n.name)}</h2><p>${L.esc(n.text)}</p></div>`, 2400);
      }
      case 'ticks': {
        rerender(); caption(e.text, 'blue');
        window.scrollTo({ top: Math.max(0, ($('.ticker') || document.body).getBoundingClientRect().top + scrollY - 120), behavior: reduce ? 'auto' : 'smooth' });
        for (const t of e.ticks) {
          const tile = $(`.tk[data-s="${t.s}"]`); if (!tile) continue;
          const b = tile.querySelector('b');
          tile.classList.add('flash');
          sect.seen[t.s] = t.to;
          await countUp(b, t.from, t.to, 380, v => `${v > 0 ? '▲' : v < 0 ? '▼' : '■'}${L.sign(v)}`, t.to > t.from ? 'tickup' : 'tickdn');
          tile.classList.remove('up', 'dn', 'flat'); tile.classList.add(t.to > 0 ? 'up' : t.to < 0 ? 'dn' : 'flat');
          await wait(250);
          tile.classList.remove('flash');
        }
        await wait(350); hideCaption(); return;
      }

      /* ---------- Closing Bell & shared ---------- */
      case 'step':
        fx.hot = e.k != null ? e.k : null; rerender(); focusEl(colEl(e.k)); caption(e.text);
        await wait(1300); fx.hot = null; hideCaption(); rerender(); return;
      case 'clash': {
        fx.hot = e.k != null ? e.k : null; fx.shake = e.k != null ? e.k : null; rerender(); focusEl(colEl(e.k));
        caption(e.text, 'red');
        if (e.k != null && !e.nobump) {
          const col = colEl(e.k);
          const them = [...col.querySelectorAll('.side-row.them .unit')], mine = [...col.querySelectorAll('.side-row.mine .unit')];
          if (them.length && mine.length) { sfx('impact', T(520) * 0.45); sfx('impact', T(520) * 1.45); }
          const bump = (els, dy) => els.map(el => el.animate([{ transform: 'none' }, { transform: `translateY(${dy}px) scale(1.06)`, offset: 0.45 }, { transform: `translateY(${dy * 0.6}px) rotate(${dy > 0 ? 3 : -3}deg)`, offset: 0.55 }, { transform: 'none' }], { duration: T(520), iterations: 2, easing: 'ease-in-out' }).finished.catch(() => { }));
          await Promise.all([...bump(them, 34), ...bump(mine, -34)]);
        }
        e.dmg.forEach((d, i) => setTimeout(() => floatText($(`[data-uid="${d.uid}"]`), d.a > 0 ? `−${d.a}` : 'BLOCKED', d.a > 0 ? '' : 'blk'), T(110) * i));
        await wait(1300); fx.hot = null; fx.shake = null; hideCaption(); rerender(); return;
      }
      case 'death': {
        const els = e.uids.map(u => $(`[data-uid="${u}"]`)).filter(Boolean);
        if (!els.length) return;
        focusEl(els[0]);
        els.forEach((el, i) => sfx('destroy', i * 90));
        await Promise.all(els.map(el => {
          floatText(el, 'DESTROYED', 'big');
          return el.animate([{ transform: 'none', filter: 'none', opacity: 1 }, { transform: 'scale(1.1)', filter: 'brightness(3) sepia(1) hue-rotate(-50deg) saturate(6)', opacity: 1, offset: 0.25 }, { transform: 'translateY(16px) scale(.4) rotate(14deg)', filter: 'grayscale(1)', opacity: 0 }], { duration: T(900), easing: 'ease-in', fill: 'forwards' }).finished.catch(() => { });
        }));
        return;
      }
      case 'raid': {
        fx.pulse = e.uid; fx.hot = e.k; rerender(); focusEl(colEl(e.k)); caption(e.text, 'red');
        const victim = (1 - e.p) === L.ui.me ? $('.pbar:not(.them) .solv') : $('.pbar.them .solv');
        floatText(victim, `−${e.dmg} SOLVENCY`, 'big');
        await wait(1200); fx.pulse = null; fx.hot = null; hideCaption(); rerender(); return;
      }
      case 'control': {
        fx.hot = e.k; rerender(); focusEl(colEl(e.k)); caption(e.text, 'green');
        const me = L.ui.me, bar = $(`.col[data-k="${e.k}"] .ctrl i`);
        const pct = m => (me === 0 ? m : 100 - m);
        if (bar && bar.animate) bar.animate([{ width: pct(e.before) + '%' }, { width: pct(e.after) + '%' }], { duration: T(1000), easing: 'ease-out' });
        await wait(1400); fx.hot = null; hideCaption(); rerender(); return;
      }
      case 'conquer':
        sfx('conquer');
        fx.hot = e.k; rerender();
        await overlay('fx-conq', `<h1>CONQUERED</h1><p>${L.esc(e.text)}</p>`, 2000);
        fx.hot = null; rerender(); return;
      case 'bank': {
        rerender(); caption(e.text, 'gold');
        [0, 1].forEach(p => { const el = $(`[data-f="${p}"]`); if (el) floatText(el, `BANK ${e.banks[p]}`, 'gold'); });
        await wait(1300); hideCaption(); return;
      }
    }
  }

  function setSpeed(v) { speed = v; try { localStorage.setItem('liquidation-anim', String(v)); } catch (e) { } }
  L.Anim = { run, decorate, setSpeed, speed: () => speed, bellScore, score, setSound, setVolume, sectorCheck };
})(window.LIQ = window.LIQ || {});
