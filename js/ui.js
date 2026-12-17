/* LIQUIDATION — browser UI: setup (vs AI / online), match board, card gallery */
(function (L) {
  'use strict';
  const C = id => L.CARDS[id];
  const $ = s => document.querySelector(s);
  const esc = L.esc, sign = L.sign;
  const MAIN_FACS = ['CO', 'SY', 'VO', 'GU'];
  const FAC_ART = { CO: 'CO-12', SY: 'SY-10', VO: 'VO-12', GU: 'GU-12' }; // each faction's Legendary, shown on its picker tile
  const HERO_CARDS = ['SY-10', 'NE-08', 'VO-12'];
  const LOG_IC = { death: '✖', hurt: '✚', gain: 'Ƒ', market: '⇄', warn: '⚠', clash: '⚔', event: '◆', info: '·', control: '◐', win: '★' };
  const SEC_ART = { CO: 'CO-12', SY: 'SY-10', VO: 'VO-12', GU: 'GU-12', NE: 'NE-08', MR: 'MR-14' }; // banner art for each gallery section
  const LEVELS = { easy: ['Easy', 'Plays loose and passes a lot.', 1, 'Intern'], medium: ['Medium', 'Solid, greedy play.', 2, 'Analyst'], hard: ['Hard', 'Simulates every move before it commits.', 3, 'Quant'] };
  /* match record, kept in this browser */
  const loadRec = () => { try { return JSON.parse(localStorage.getItem('liquidation-record') || 'null') || {}; } catch (e) { return {}; } };
  function saveResult(key, won, round, reason) {
    const r = loadRec(); r[key] = r[key] || { w: 0, l: 0 }; r[key][won ? 'w' : 'l']++;
    r.streak = won ? (r.streak > 0 ? r.streak + 1 : 1) : (r.streak < 0 ? r.streak - 1 : -1);
    r.last = { won, round, reason: String(reason || '').slice(0, 80) };
    try { localStorage.setItem('liquidation-record', JSON.stringify(r)); } catch (e) { }
  }
  function recordHTML() {
    const r = loadRec(), keys = ['easy', 'medium', 'hard', 'online'].filter(k => r[k]);
    if (!keys.length) return '';
    const nm = { easy: 'Easy', medium: 'Medium', hard: 'Hard', online: 'Online' };
    return `<div class="rec"><span class="t">Your record</span>${keys.map(k => `<span>${nm[k]} <b>${r[k].w}–${r[k].l}</b></span>`).join('')}${r.streak ? `<span>Streak <b class="${r.streak > 0 ? 'w' : 'l'}">${r.streak > 0 ? 'W' + r.streak : 'L' + -r.streak}</b></span>` : ''}${r.last ? `<span>Last match <b>${r.last.won ? 'Won' : 'Lost'} · Round ${r.last.round}</b></span>` : ''}</div>`;
  }
  // the strongest cards of the picked factions, shown under the faction picker
  function portfolioPreview(facs) {
    if (!facs.length) return '';
    const R = 'LER', ids = L.CARD_LIST.filter(c => facs.includes(c.faction) && R.includes(c.rarity) && c.rarity !== 'T')
      .sort((a, b) => R.indexOf(a.rarity) - R.indexOf(b.rarity)).slice(0, 7);
    let open = false; try { open = localStorage.getItem('liquidation-port-open') === '1'; } catch (e) { }
    return `<details class="port"${open ? ' open' : ''}><summary><span class="port-h">Your Portfolio preview <span>40 cards · ${facs.map(f => L.FACTIONS[f].name).join(' + ')} + Neutral · top cards</span></span><em></em></summary><div class="port-r">${ids.map(c => L.cardHTML(c)).join('')}</div></details>`;
  }
  const ui = L.ui = {
    g: null, me: 0, pending: null, mode: null, actionResolve: null, play: 'ai',
    setup: { facs: ['SY', 'VO'], level: 'medium', name: '', code: '' },
    gal: { fac: 'ALL', type: 'ALL', rar: 'ALL', q: '', foil: false }, lobby: null
  };
  try { const s = JSON.parse(localStorage.getItem('liquidation-setup') || 'null'); if (s) { Object.assign(ui.setup, s, { code: '' }); delete ui.setup.title; } } catch (e) { }
  const saveSetup = () => { try { localStorage.setItem('liquidation-setup', JSON.stringify(ui.setup)); } catch (e) { } };

  function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2400); }

  /* ---------------- routing ---------------- */
  function route() {
    const view = location.hash.slice(1) === 'gallery' ? 'gallery' : 'play';
    document.querySelectorAll('.tabs a').forEach(a => a.classList.toggle('on', a.dataset.v === view));
    $('#gallery').hidden = view !== 'gallery';
    $('#setup').hidden = view !== 'play' || !!ui.g;
    $('#game').hidden = view !== 'play' || !ui.g;
    if (view === 'gallery') renderGallery(); else if (!ui.g) renderSetup(); else render();
    renderTitleScreen();
    renderStatus();
    // the #gallery / #play hash would otherwise scroll the page so the title hides under the sticky top bar
    if (ui.view !== view) { ui.view = view; requestAnimationFrame(() => window.scrollTo(0, 0)); }
  }

  /* ---------------- setup ---------------- */
  function renderSetup() {
    const ho = document.querySelector('#setup details.howto'); if (ho) ui.howOpen = ho.open;
    const s = ui.setup, N = L.Net, lob = ui.lobby, saved = N.saved();
    const online = ui.play === 'online';
    const roomOk = !!N.room;
    let onlineBox = '';
    if (online) {
      if (!roomOk) onlineBox = `<p class="warnbox">Online play needs the game to be opened from a website: either your own site (GitHub Pages, Netlify, itch.io), where anyone can join with a code, or the claude.ai page, where your opponent needs claude.ai access. Opened as a local file, use “Vs The Algorithm”.</p>`;
      else if (lob && lob.state === 'hosting') onlineBox = `<div class="lobby"><span class="note">Match code</span><div class="code">${esc(lob.code)}</div><p class="note">Send this code to your opponent. They open this same game page, choose Online, and join with it.${N.mode === 'p2p' ? ' No account needed.' : ''} ${N.oldPeer ? '<b style="color:var(--red-hi)">Your opponent has an older version of the game open. Ask them to refresh the page.</b>' : N.peerHere ? '<b style="color:var(--term)">Opponent connected — dealing…</b>' : 'Waiting for opponent…'}</p><button class="btn red" id="b-leave">Cancel</button></div>`;
      else if (lob && lob.state === 'joining') onlineBox = `<div class="lobby"><span class="note">Joining</span><div class="code">${esc(lob.code)}</div><p class="note">${N.oldPeer ? '<b style="color:var(--red-hi)">The host has an older version of the game open. Ask them to refresh the page.</b>' : N.peerHere ? 'Host found — waiting for the deal…' : 'Looking for the host… make sure they are on the Host screen.'}</p><button class="btn red" id="b-leave">Cancel</button></div>`;
      else onlineBox = `<div class="row2"><label>Your name <input id="nm" maxlength="20" value="${esc(s.name)}" placeholder="Trader"></label></div>
<div class="go"><button class="btn gold" id="b-host">Host a match</button><span class="note">or</span><input id="code" maxlength="8" placeholder="CODE" value="${esc(s.code)}" aria-label="Match code" style="width:120px;text-transform:uppercase"><button class="btn" id="b-join">Join with code</button></div>
${saved ? `<div class="go"><button class="btn bet" id="b-resume">Resume match ${esc(saved.code)}</button><button class="btn red" id="b-forget">Forget it</button></div>` : ''}`;
    }
    $('#setup').innerHTML = `<div class="setup-box">
<div class="hero"><div><h2>LIQUIDATION</h2>
<p>A Flesh Market card battle. Conquer 2 of 3 Colonies or drive the other side's Solvency from 30 to 0.</p></div>
<div class="fan" aria-hidden="true">${HERO_CARDS.map(id => L.cardHTML(C(id))).join('')}</div></div>
${recordHTML()}
<div class="modes"><button class="mode${!online ? ' on' : ''}" data-mode="ai"><span class="ma" aria-hidden="true">${L.artHTML(C('VO-12'))}</span><b>Vs The Algorithm</b>Single player against the AI</button><button class="mode${online ? ' on' : ''}" data-mode="online"><span class="ma" aria-hidden="true">${L.artHTML(C('NE-07'))}</span><b>Online</b>Two players, two devices</button></div>
<h3>1 · Pick 2 factions for your Portfolio (+ Neutral) <span class="cnt">${s.facs.length}/2 picked</span></h3>
<div class="fac-pick">${MAIN_FACS.map(f => { const F = L.FACTIONS[f]; return `<button class="fac${s.facs.includes(f) ? ' on' : ''}" style="--c:${F.color}" data-fac="${f}" aria-pressed="${s.facs.includes(f)}"><span class="fa" aria-hidden="true">${L.artHTML(C(FAC_ART[f]))}</span><b>${F.name}</b><span class="fs">${F.style}</span>${s.facs.includes(f) ? '<span class="picked">✓ Picked</span>' : ''}</button>`; }).join('')}</div>
${portfolioPreview(s.facs)}
${online ? '<h3>2 · Play online</h3>' + onlineBox : `<h3>2 · Difficulty</h3><div class="lvl">${Object.keys(LEVELS).map(l => { const v = LEVELS[l]; return `<button class="lv${s.level === l ? ' on' : ''}" data-level="${l}" aria-pressed="${s.level === l}"><b>${v[0]}</b><i aria-label="${v[2]} of 3">${'●'.repeat(v[2])}${'○'.repeat(3 - v[2])}</i><small>${v[3]} tier</small><span>${v[1]}</span></button>`; }).join('')}</div>
<div class="go"><button class="btn cta" id="b-start">Open the market</button><span class="note">The Algorithm picks 2 random factions. A 40-card Portfolio is built for each side.</span></div>`}
<details class="howto"${ui.howOpen ? ' open' : ''}><summary>How to play</summary>
<h3>How a match starts</h3>
<p>A coin flip decides who goes first: the host (or you, against The Algorithm) is <b class="hl">heads</b>, the other player is <b class="hl">tails</b>. The winner takes initiative in round 1 and picks a Title first; the other player picks from the 3 left, so no two players share a Title. Then the first Opening Bell rings.</p>
<h3>How a round works</h3>
<p><b class="hl">Opening Bell</b>: both players refill Ƒ, collect Dividends and draw; the Floor refreshes and one News card hits the Sector Index.
<b class="hl">Trading Floor</b>: players take turns making <em>one</em> action each — play a card, Hire from the Floor, Redeploy a unit, open a Position or Liquidate a card. Closing a Position is free. Passing hands the move over; the phase ends when both players pass in a row.
<b class="hl">Closing Bell</b>: Clash, Raids, Control, Conquest, market hype/crash and Margin Calls resolve for both sides. Initiative alternates each round.</p>
</details>
</div>`;
  }

  document.addEventListener('click', e => {
    if ($('#setup').hidden) return;
    const t = e.target;
    const fac = t.closest('[data-fac]');
    if (fac) { const f = fac.dataset.fac, arr = ui.setup.facs; if (arr.includes(f)) { if (arr.length > 1) arr.splice(arr.indexOf(f), 1); } else { arr.push(f); if (arr.length > 2) arr.shift(); } saveSetup(); renderSetup(); return; }
    const md = t.closest('[data-mode]'); if (md) { ui.play = md.dataset.mode; renderSetup(); return; }
    const lv = t.closest('[data-level]'); if (lv) { ui.setup.level = lv.dataset.level; saveSetup(); renderSetup(); return; }
    if (t.closest('#b-start')) startAI();
    if (t.closest('#b-host')) hostOnline();
    if (t.closest('#b-join')) joinOnline();
    if (t.closest('#b-resume')) resumeOnline();
    if (t.closest('#b-forget')) { L.Net.clearSaved(); renderSetup(); }
    if (t.closest('#b-leave')) { L.Net.leave(); ui.lobby = null; renderSetup(); }
  });
  // remember whether the Portfolio preview was left open
  document.addEventListener('toggle', e => { if (e.target.matches && e.target.matches('details.port')) { try { localStorage.setItem('liquidation-port-open', e.target.open ? '1' : '0'); } catch (x) { } } }, true);
  document.addEventListener('input', e => {
    if (e.target.id === 'nm') { ui.setup.name = e.target.value; saveSetup(); }
    if (e.target.id === 'code') ui.setup.code = e.target.value;
  });

  /* ---------------- starting matches ---------------- */
  function wire(g) {
    g.hook = e => L.Anim.run(e);
    let raf = 0;
    g.on(() => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; render(); }); });
  }
  function startAI() {
    if (ui.setup.facs.length !== 2) return toast('Pick 2 factions.');
    const aiF = L.shuffle(MAIN_FACS.slice()).slice(0, 2);
    const lvl = ui.setup.level;
    const g = new L.Game({
      seed: L.randSeed(), first: L.coinFlip(), // you are heads (seat 0), The Algorithm is tails
      names: ['Player', `The Algorithm (${lvl[0].toUpperCase() + lvl.slice(1)})`], facs: [ui.setup.facs.slice(), aiF],
      ctrl: [Human, L.AIController({ level: lvl, delay: 550 })]
    });
    ui.g = g; ui.me = 0; ui.pending = null; ui.mode = null; ui.actionResolve = null; ui.online = false; ui.level = lvl;
    wire(g); route();
    g.start().then(showWin);
  }
  function meInfo() { return { name: (ui.setup.name || 'Trader').slice(0, 20), facs: ui.setup.facs.slice() }; }
  async function hostOnline() {
    if (ui.setup.facs.length !== 2) return toast('Pick 2 factions.');
    try { const code = await L.Net.host(meInfo()); ui.lobby = { state: 'hosting', code }; renderSetup(); }
    catch (err) { toast('Could not open a room: ' + (err.code || err.message)); }
  }
  async function joinOnline() {
    if (ui.setup.facs.length !== 2) return toast('Pick 2 factions.');
    const code = (ui.setup.code || '').trim();
    if (code.length < 4) return toast('Enter the code from the host.');
    try { await L.Net.join(code, meInfo()); ui.lobby = { state: 'joining', code: L.Net.code }; renderSetup(); }
    catch (err) { toast('Could not join: ' + (err.code || err.message)); }
  }
  async function resumeOnline() {
    const saved = L.Net.saved(); if (!saved) return;
    try { await L.Net.resume(saved); } catch (err) { toast('Could not resume: ' + (err.code || err.message)); }
  }
  L.Net.onStart = (setup, seat, replay) => {
    const ctrl = [];
    ctrl[seat] = L.RecordingController(Human, replay, v => L.Net.send(v));
    ctrl[1 - seat] = L.RemoteController(1 - seat);
    const g = new L.Game({ seed: setup.seed, first: setup.first, names: setup.names, facs: setup.facs, titles: setup.titles, ctrl });
    ui.g = g; ui.me = seat; ui.pending = null; ui.mode = null; ui.actionResolve = null; ui.online = true; ui.lobby = null;
    wire(g); route();
    g.start().then(showWin);
  };
  L.Net.onChange = () => { if (!$('#setup').hidden) renderSetup(); renderStatus(); };

  /* ---------------- human controller ---------------- */
  function ask(o) { return new Promise(res => { ui.pending = Object.assign(o, { resolve: v => { ui.pending = null; res(v); render(); } }); render(); }); }
  function modal(html, handler) {
    return new Promise(res => {
      const bg = document.createElement('div'); bg.className = 'modal-bg';
      bg.innerHTML = `<div class="modal" role="dialog">${html}</div>`;
      document.body.appendChild(bg);
      const first = bg.querySelector('button'); if (first) first.focus();
      bg.addEventListener('click', e => {
        const t = e.target.closest('[data-v]'); if (!t) return;
        const out = handler(t, bg);
        if (out !== undefined) { bg.remove(); res(out.v); }
      });
    });
  }
  const cardPick = (h, cls) => L.cardHTML(C(h.id), { cls }).replace('class="card', `data-v="${h.iid}" class="card`);
  const Human = {
    takeAction() { return new Promise(r => { ui.actionResolve = r; ui.mode = null; render(); }); },
    chooseColony(g, p, opts, prompt, cancel) { return ask({ kind: 'colony', opts, prompt, cancel }); },
    chooseUnit(g, p, opts, prompt, cancel) { return ask({ kind: 'unit', opts, prompt, cancel }); },
    chooseSector(g, p, prompt, cancel) { return ask({ kind: 'sector', opts: L.SECTORS, prompt, cancel }); },
    chooseOption(g, p, prompt, options, cancel, ctx) {
      if (ctx && ctx.why === 'title') return new Promise(res => { ui.titleResolve = v => { ui.titleResolve = null; res(v); renderTitleScreen(); }; renderTitleScreen(); });
      return modal(`<h3>${esc(prompt)}</h3><div class="opts">${options.map((o, i) => `<button class="btn" data-v="${i}">${esc(o.label)}</button>`).join('')}${cancel ? '<button class="btn red" data-v="x">Cancel</button>' : ''}</div>`,
        t => ({ v: t.dataset.v === 'x' ? null : options[+t.dataset.v].value }));
    },
    chooseHand(g, p, opts, prompt, cancel) {
      const hand = g.P(p).hand.filter(h => opts.includes(h.iid));
      return modal(`<h3>${esc(prompt)}</h3><div class="cardrow">${hand.map(h => cardPick(h, 'pick')).join('')}</div>${cancel ? '<div class="opts"><button class="btn red" data-v="x">Skip</button></div>' : ''}`,
        t => ({ v: t.dataset.v === 'x' ? null : +t.dataset.v }));
    },
    chooseMulti(g, p, opts, prompt) {
      const hand = g.P(p).hand.filter(h => opts.includes(h.iid)); const sel = new Set();
      return modal(`<h3>${esc(prompt)}</h3><div class="cardrow">${hand.map(h => cardPick(h, 'pick')).join('')}</div><div class="opts"><button class="btn gold" data-v="ok">Confirm</button><span class="note">Click cards to mark them for Reorg (once per match).</span></div>`,
        t => { if (t.dataset.v === 'ok') return { v: [...sel] }; const iid = +t.dataset.v; if (sel.has(iid)) sel.delete(iid); else sel.add(iid); t.classList.toggle('sel'); return undefined; });
    },
    reveal(g, p, title, ids) {
      return modal(`<h3>${esc(title)}</h3><div class="cardrow">${ids.length ? ids.map(id => L.cardHTML(C(id))).join('') : '<p class="note">Empty hand.</p>'}</div><div class="opts"><button class="btn" data-v="ok">OK</button></div>`, () => ({ v: true }));
    }
  };
  function submit(a) {
    if (!ui.actionResolve || ui.pending) return;
    const r = ui.actionResolve; ui.actionResolve = null; ui.mode = null; r(a); render();
  }
  function positionModal() {
    const g = ui.g; const st = { s: null, d: 'L', l: 1 };
    const cost = g.positionCost(ui.me);
    const draw = () => `<h3>Open a Position (${cost} Ƒ)</h3>
<div class="row"><span>Sector</span>${L.SECTORS.map(s => `<button class="btn${st.s === s ? ' on' : ''}" data-v="s:${s}">${s} ${sign(g.sectors[s])}</button>`).join('')}</div>
<div class="row"><span>Side</span><button class="btn bet${st.d === 'L' ? ' on' : ''}" data-v="d:L">Long ▲</button><button class="btn bet${st.d === 'S' ? ' on' : ''}" data-v="d:S">Short ▼</button></div>
<div class="row"><span>Leverage</span>${[1, 2, 3].map(l => `<button class="btn bet${st.l === l ? ' on' : ''}" data-v="l:${l}">x${l}</button>`).join('')}</div>
<p class="note">Closing pays back the ${cost} Ƒ you paid, plus or minus (ticks × leverage), never below 0.${g.P(ui.me).title === 'NE-18' ? ' Market Maker: +2 Ƒ more if it closes in profit.' : ''} Margin Call when ${4 - st.l} tick${4 - st.l > 1 ? 's' : ''} go against you: the Position closes at 0 and you Liquidate one of your units in that sector (or lose 2 Solvency).</p>
<div class="opts"><button class="btn gold" data-v="ok" ${st.s ? '' : 'disabled'}>Open position</button><button class="btn red" data-v="x">Cancel</button></div>`;
    return modal(draw(), (t, bg) => {
      const v = t.dataset.v;
      if (v === 'x') return { v: null };
      if (v === 'ok') return st.s ? { v: Object.assign({}, st) } : undefined;
      const [k, val] = v.split(':'); st[k] = k === 'l' ? +val : val;
      bg.querySelector('.modal').innerHTML = draw(); return undefined;
    });
  }

  /* ---------------- board events ---------------- */
  document.addEventListener('click', async e => {
    const g = ui.g; if (!g || $('#game').hidden) return;
    const me = ui.me, pend = ui.pending;
    const el = e.target.closest('[data-s],[data-k],[data-uid],[data-iid],[data-fiid],button');
    if (!el || !$('#game').contains(el)) return;
    if (el.id === 'b-cancel' && pend) return pend.resolve(null);
    if (pend) {
      if (pend.kind === 'sector' && el.dataset.s) return pend.resolve(el.dataset.s);
      if (pend.kind === 'unit' && el.dataset.uid) { const u = +el.dataset.uid; if (pend.opts.includes(u)) pend.resolve(u); return; }
      if (pend.kind === 'colony') { const col = el.closest('[data-k]'); if (col && pend.opts.includes(+col.dataset.k)) pend.resolve(+col.dataset.k); }
      return;
    }
    if (el.id === 'b-quit') { quitMatch(); return; }
    if (el.dataset.uid) { cardPopup(+el.dataset.uid); return; }
    if (el.dataset.colinfo != null) { colonyPopup(+el.dataset.colinfo); return; }
    if (el.id === 'b-liq') { ui.mode = ui.mode === 'liq' ? null : 'liq'; render(); return; }
    const free = ui.actionResolve && g.canAct(me);
    if (!free) return;
    if (el.id === 'b-pass') return submit({ t: 'pass' });
    if (el.id === 'b-pos') { const r = await positionModal(); if (r) submit({ t: 'open', s: r.s, d: r.d, l: r.l }); return; }
    if (el.dataset.close) return submit({ t: 'close', id: +el.dataset.close });
    if (el.dataset.iid) {
      const iid = +el.dataset.iid;
      if (ui.mode === 'liq') return submit({ t: 'liq', iid });
      if (!g.playCheck(me, 'hand', iid)) return toast('Can\'t play that now (Ƒ, room or targets).');
      return submit({ t: 'play', src: 'hand', ref: iid });
    }
    if (el.dataset.fiid) {
      const ok = g.canHire(me); if (ok !== true) return toast(ok);
      if (!g.playCheck(me, 'floor', +el.dataset.fiid)) return toast('Can\'t hire that now.');
      return submit({ t: 'play', src: 'floor', ref: +el.dataset.fiid });
    }
  });
  // holdings and title tags open the pop-up too
  document.addEventListener('click', e => {
    const t = e.target.closest('.tagx[data-id]'); if (!t || !ui.g || $('#game').hidden || ui.pending) return;
    cardPopup(null, t.dataset.id);
  });

  /* ---------------- pop-up for a Colony ---------------- */
  function colonyPopup(k) {
    const g = ui.g, c = g.colonies[k]; if (!c) return;
    const old = $('.popcard-bg'); if (old) old.remove();
    const pct = g.pct(c, ui.me);
    const rows = [
      ['Control', `You ${pct}% · Them ${100 - pct}% <span class="note">(${L.CONQUER_PCT}% at two Closing Bells in a row conquers)</span>`],
      ['Units', `You ${c.units[ui.me].length}/${g.capOf(c)} · Them ${c.units[1 - ui.me].length}/${g.capOf(c)}`],
      ['Power', `You ${g.sidePower(c, ui.me)} · Them ${g.sidePower(c, 1 - ui.me)} <span class="note">(${g.ctrlStep(c)}% per point of difference)</span>`]
    ];
    if (c.conqueredBy != null) rows.push(['Conquered', c.conqueredBy === ui.me ? 'By you' : 'By ' + esc(g.nameOf(c.conqueredBy))]);
    const bg = document.createElement('div');
    bg.className = 'popcard-bg';
    bg.innerHTML = `<div class="popcard" role="dialog" aria-label="${esc(c.name)}"><div class="pc-main">${L.colonyCardHTML(c.name)}</div><div class="pc-info"><table>${rows.map(r => `<tr><th>${r[0]}</th><td>${r[1]}</td></tr>`).join('')}</table></div><div class="pc-act"><span class="note">Click outside to close</span></div></div>`;
    document.body.appendChild(bg);
    const close = () => { bg.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = ev => { if (ev.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    bg.addEventListener('click', ev => { if (ev.target === bg) close(); });
  }

  /* ---------------- pop-up for a card in play ---------------- */
  function cardPopup(uid, cardId) {
    const g = ui.g; if (!g) return;
    const u = uid != null ? g.unit(uid) : null;
    const card = C(u ? u.id : cardId); if (!card) return;
    const old = $('.popcard-bg'); if (old) old.remove();
    let html, actions = '';
    if (u) {
      const gr = g.grit(u), left = gr - u.damage, mod = g.sectorMod(card.sector), arm = g.armor(u);
      const st = [];
      if (u.dunced) st.push('Dunced (0 Power, can\'t Raid)');
      if (g.isLev(u)) st.push('Leverage (Power doubled, dies to any damage)');
      if (g.offBooks(u)) st.push('Off the Books (can\'t be targeted)');
      if (g.hasKw(u, 'Mobile')) st.push('Mobile');
      if (u.borrowedFrom != null) st.push(`Borrowed from ${g.nameOf(u.borrowedFrom)} until Closing Bell`);
      if (u.permP || u.permG) st.push(`Permanent +${u.permP}/+${u.permG}`);
      if (u.tempP) st.push(`+${u.tempP} Power this round`);
      const rows = [
        ['Owner', esc(g.nameOf(u.owner)) + (u.owner === ui.me ? ' (you)' : '')],
        ['Colony', esc(g.colonies[u.col].name)],
        ['Power now', `<b class="pw">${g.power(u)}</b> <span class="note">printed ${card.p}${card.sector ? `, sector ${sign(mod)}` : ''}${u.gear.length ? ', gear' : ''}</span>`],
        ['Grit', `<b class="gr">${left}</b> of ${gr}${u.damage ? ` <span class="note">(${u.damage} damage, heals at Opening Bell)</span>` : ''}`],
        ['Armor', arm || '0'],
        ['Status', st.length ? st.map(esc).join('<br>') : 'Ready']
      ];
      html = `<div class="pc-main">${L.cardHTML(card, { g, p: g.power(u), gr })}</div>
<div class="pc-info"><table>${rows.map(r => `<tr><th>${r[0]}</th><td>${r[1]}</td></tr>`).join('')}</table>
${u.gear.length ? `<h4>Gear attached</h4><div class="pc-gear">${u.gear.map(x => L.cardHTML(C(x.id), { g })).join('')}</div>` : ''}</div>`;
      const free = ui.actionResolve && !ui.pending && g.canAct(ui.me) && u.owner === ui.me;
      if (free) {
        const cost = g.redeployCost(u);
        const can = g.P(ui.me).f >= cost && g.colonies.some(c => c.k !== u.col && g.canEnter(ui.me, c.k, !!g.hasKw(u, 'Mobile')));
        actions = `<button class="btn gold" data-pc="redeploy" ${can ? '' : 'disabled'}>Redeploy (${cost ? '1 Ƒ' : 'free, Mobile'}) — uses your move</button>`;
      }
    } else {
      html = `<div class="pc-main">${L.cardHTML(card, { g })}</div>`;
    }
    const bg = document.createElement('div');
    bg.className = 'popcard-bg';
    bg.innerHTML = `<div class="popcard" role="dialog" aria-label="${esc(card.name)}">${html}<div class="pc-act">${actions}<span class="note">Click outside to close</span></div></div>`;
    document.body.appendChild(bg);
    const close = () => { bg.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = ev => { if (ev.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    bg.addEventListener('click', ev => {
      if (ev.target === bg) return close();
      const b = ev.target.closest('[data-pc]');
      if (b && b.dataset.pc === 'redeploy' && !b.disabled) { close(); submit({ t: 'redeploy', uid: u.uid }); }
    });
  }
  // the hover preview follows the card you rest on (short delay, so sweeping the mouse across cards doesn't flicker)
  let hoverTimer = 0;
  document.addEventListener('mouseover', e => {
    clearTimeout(hoverTimer);
    const el = ui.g && !$('#game').hidden && !$('.popcard-bg') && !$('.modal-bg') ? e.target.closest('#game [data-id]') : null;
    if (!el) { hidePeek(); return; }
    if (peekFor === el) return;
    hoverTimer = setTimeout(() => showPeek(el), 260);
  });
  document.addEventListener('mousedown', () => { clearTimeout(hoverTimer); hidePeek(); });
  document.addEventListener('scroll', hidePeek, true);
  // header Quit (in a match only)
  document.addEventListener('click', e => { if (e.target.closest('#hdr-quit') && ui.g) quitMatch(); });
  // keep --hdr in sync with the header height so the board fits the window exactly
  const syncHdr = () => { const h = document.querySelector('.top'); if (h) document.documentElement.style.setProperty('--hdr', h.offsetHeight + 'px'); };
  window.addEventListener('resize', syncHdr); syncHdr();
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && ui.pending && ui.pending.cancel) ui.pending.resolve(null);
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('#title-screen .card.pick') && ui.titleResolve) { e.preventDefault(); ui.titleResolve(e.target.dataset.id); }
  });
  function quitMatch() {
    modal(`<h3>${ui.online ? 'Leave this online match?' : 'Quit this match?'}</h3><p class="note">${ui.online ? 'You can resume it from the Online screen as long as this browser keeps its saved match.' : 'The match will be lost.'}</p><div class="opts"><button class="btn red" data-v="y">Leave</button><button class="btn" data-v="n">Stay</button></div>`, t => ({ v: t.dataset.v }))
      .then(v => { if (v === 'y') { if (ui.online) L.Net.leave(); ui.g = null; ui.actionResolve = null; ui.pending = null; ui.titleResolve = null; route(); } });
  }

  /* ---------------- title pick screen (after the coin flip, before the first Opening Bell) ---------------- */
  document.addEventListener('click', e => {
    const c = e.target.closest('#title-screen .card.pick');
    if (c && ui.titleResolve) ui.titleResolve(c.dataset.id);
  });
  function renderTitleScreen() {
    const g = ui.g;
    let el = document.getElementById('title-screen');
    if (!g || g.phase !== 'titles') { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'title-screen'; el.className = 'title-screen'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Choose your Title'); document.body.appendChild(el); }
    const pk = g.titlePicker, mine = pk === ui.me && !!ui.titleResolve;
    const owner = id => [0, 1].find(i => g.P(i).title === id);
    const who = i => (i === ui.me ? 'You' : g.nameOf(i));
    const side = i => (i === 0 ? 'HEADS' : 'TAILS');
    const head = pk == null ? 'Titles chosen' : mine ? 'Choose your Title' : `${esc(g.nameOf(pk))} is choosing a Title…`;
    const sub = pk == null ? '' : pk === g.first
      ? `${side(g.first)} won the coin flip: ${esc(who(g.first))} ${g.first === ui.me ? 'go' : 'goes'} first and ${g.first === ui.me ? 'pick' : 'picks'} first.`
      : `${esc(who(pk))} ${pk === ui.me ? 'pick' : 'picks'} from the Titles that are left.`;
    el.innerHTML = `<div class="ts-box"><h2>${head}</h2><p class="note">${sub} Each Title can only be held by one player. It sits outside your deck and works all match.</p>
<div class="ts-cards">${L.TITLES.map(id => {
      const o = owner(id);
      const cls = o != null ? 'taken' : mine ? 'pick' : 'wait';
      return `<div class="ts-slot ${cls}">${L.cardHTML(C(id), { cls, tab: mine && o == null })}<span class="ts-tag">${o != null ? `${side(o)} · ${esc(who(o))}` : mine ? 'Click to take' : 'Available'}</span></div>`;
    }).join('')}</div>
<div class="ts-foot"><button class="btn red" id="ts-quit">${ui.online ? 'Leave match' : 'Quit'}</button></div></div>`;
    el.querySelector('#ts-quit').onclick = quitMatch;
    if (mine) { const f = el.querySelector('.card.pick'); if (f && !el.contains(document.activeElement)) f.focus({ preventScroll: true }); }
  }
  L.ui.renderTitleScreen = renderTitleScreen;

  /* ---------------- board render ---------------- */
  function renderStatus() {
    const st = $('.top .status'); if (!st) return;
    const g = ui.g;
    const hq = $('#hdr-quit'); if (hq) { hq.hidden = !g || $('#game').hidden; hq.textContent = ui.online ? 'Leave match' : 'Quit match'; }
    if (!g) { st.textContent = ''; return; }
    const net = ui.online ? ` · Online ${L.Net.code || ''} · ${L.Net.peerHere ? 'opponent connected' : 'opponent offline'}` : '';
    st.textContent = `Round ${g.turn}${net}`;
  }
  function coinRow(p) {
    const n = Math.min(12, Math.max(p.maxF, p.f));
    let h = '<span class="coinrow" aria-hidden="true">';
    for (let i = 0; i < n; i++) h += `<i class="${i < p.f ? 'on' : ''}${i >= p.maxF ? ' x' : ''}">Ƒ</i>`;
    return h + '</span>';
  }
  function solvBar(p) { const s = Math.max(0, p.solvency); return `<span class="solv" data-solv="${p.i}">SOLVENCY <span class="bar"><i style="width:${Math.min(100, s / 30 * 100)}%"></i></span><b class="fbig" style="color:var(--red-hi)">${p.solvency}</b></span>`; }
  function holdTags(p, mine) {
    const t = [];
    if (p.title) t.push(`<span class="tagx" data-id="${p.title}" data-title="${p.i}" role="button" tabindex="0">♛ ${esc(C(p.title).name)}</span>`);
    p.holdings.forEach((h, i) => t.push(`<span class="tagx prop" data-id="${h.id}" data-hold="${p.i}-${i}" role="button" tabindex="0">⌂ ${esc(C(h.id).name)}</span>`));
    if (!mine) p.positions.forEach(x => t.push(`<span class="tagx pos">${x.dir === 'L' ? '▲' : '▼'} ${x.sector} x${x.lev} @${sign(x.entry)}</span>`));
    return t.join('');
  }
  const facTags = p => p.factions.map(f => `<span class="tagx" style="color:${L.FACTIONS[f].color};border-color:${L.FACTIONS[f].color}">${L.FACTIONS[f].name}</span>`).join('');

  const colArtCache = {};
  const colArt = name => colArtCache[name] || (colArtCache[name] = L.colonyArt(name));
  function phaseStrip() {
    const g = ui.g, me = ui.me, ph = g.phase === 'end' ? 'closing' : g.phase;
    const steps = [['opening', 'Opening Bell'], ['trading', 'Trading Floor'], ['closing', 'Closing Bell']];
    const who = g.winner != null ? '<span class="who">MATCH OVER</span>' : g.phase === 'trading'
      ? (g.actor === me ? '<span class="who me">▶ YOUR MOVE</span>' : `<span class="who">${esc(g.nameOf(1 - me).toUpperCase())}'S MOVE</span>`)
      : `<span class="who dim">${g.initiative === me ? 'You have' : 'They have'} initiative</span>`;
    return `<div class="phstrip"><span class="r">Round <b>${g.turn}</b></span>${steps.map(s => `<span class="s${s[0] === ph ? ' on' : ''}">${s[1]}</span>`).join('<i>▸</i>')}${who}</div>`;
  }
  function phaseText(g) {
    const me = ui.me;
    if (g.winner != null) return 'MATCH OVER';
    if (g.phase === 'trading') {
      if (g.actor === me) return ui.pending ? 'CHOOSE A TARGET' : 'YOUR ACTION';
      return `${g.nameOf(1 - me).toUpperCase()} IS ACTING…`;
    }
    return { opening: 'OPENING BELL', closing: 'CLOSING BELL', end: 'CLOSING BELL', setup: 'DEALING' }[g.phase] || '';
  }
  function render() {
    renderTitleScreen();
    const g = ui.g; if (!g || $('#game').hidden) return;
    if (L.Anim && L.Anim.sectorCheck) L.Anim.sectorCheck(g);
    const meI = ui.me, opI = 1 - meI, me = g.P(meI), op = g.P(opI), pend = ui.pending;
    const free = !!ui.actionResolve && !pend && g.canAct(meI);
    const ph = phaseText(g);
    renderStatus();

    const banner = pend && ['colony', 'unit', 'sector'].includes(pend.kind)
      ? `<div class="banner">▶ ${esc(pend.prompt)}${pend.cancel ? '<button class="btn" id="b-cancel">Cancel</button>' : ''}</div>`
      : (ui.mode === 'liq' ? '<div class="banner">▶ Click a card in your hand to Liquidate it for +1 Ƒ.<button class="btn" id="b-liq">Cancel</button></div>' : '');

    const ticker = `<div class="ticker">${L.SECTORS.map(s => { const v = g.sectors[s]; return `<div class="tk ${v > 0 ? 'up' : v < 0 ? 'dn' : 'flat'}${pend && pend.kind === 'sector' ? ' pick' : ''}" data-s="${s}" title="${L.SECTOR_NAMES[s]}"><small>${s}</small><b>${v > 0 ? '▲' : v < 0 ? '▼' : '■'}${sign(v)}</b></div>`; }).join('')}</div>`;

    const slots = (c, p) => '<div class="slot" aria-hidden="true">OPEN</div>'.repeat(Math.max(0, g.capOf(c) - c.units[p].length));
    // Closing Bell preview: Power on each side and where the control marker would move if nothing changes
    const clashBadge = c => {
      const t = g.sidePower(c, opI), y = g.sidePower(c, meI), mine = g.pct(c, meI);
      const mv = y === t ? 0 : y > t ? Math.min(100 - mine, (y - t) * g.ctrlStep(c)) : Math.min(mine, (t - y) * g.ctrlStep(c));
      const txt = y === t ? 'even' : !mv ? (y > t ? 'you hold 100%' : 'they hold 100%') : `+${mv}% to ${y > t ? 'you' : 'them'} if it holds`;
      return `<div class="clash${y > t ? ' win' : y < t ? ' lose' : ''}" title="Power at this Colony: them ${t}, you ${y}. At Closing Bell the control marker moves ${g.ctrlStep(c)}% per point of difference."><span class="t">${t}</span><i>⚔</i><span class="y">${y}</span><small>${txt}</small></div>`;
    };
    const cols = g.colonies.map(c => {
      const pct = g.pct(c, meI);
      const pickC = pend && pend.kind === 'colony' && pend.opts.includes(c.k);
      const unitPick = u => pend && pend.kind === 'unit' && pend.opts.includes(u.uid);
      const flags = [];
      if (c.conqueredBy != null) flags.push(`<span class="flag conq">CONQUERED · ${c.conqueredBy === meI ? 'YOU' : esc(g.nameOf(c.conqueredBy).toUpperCase())}</span>`);
      if (c.blockade != null) flags.push(`<span class="flag">BLOCKADE · ${c.blockade === meI ? 'yours' : 'theirs'}</span>`);
      if (c.zoning != null) flags.push('<span class="flag">ZONING · max 2</span>');
      if (c.noDamage) flags.push('<span class="flag">EMERGENCY POWERS</span>');
      const st = q => c.streak[q] ? ` ${'●'.repeat(c.streak[q])}` : '';
      return `<div class="col${pickC ? ' pick' : ''}" data-k="${c.k}">
<h3><span class="cb" aria-hidden="true">${colArt(c.name)}</span><button class="colname" data-colinfo="${c.k}" title="See ${esc(c.name)}'s effects">${esc(c.name)} <i>ⓘ</i></button><span>${c.units[opI].length}/${g.capOf(c)} · ${c.units[meI].length}/${g.capOf(c)}</span></h3>
<div class="ctrl" title="Control marker: ${L.CONQUER_PCT}% at two Closing Bells in a row conquers"><i style="width:${pct}%"></i><em style="left:${100 - L.CONQUER_PCT}%"></em><em style="left:${L.CONQUER_PCT}%"></em></div>
<div class="ctrl-l"><b>YOU ${pct}%${st(meI)}</b><b class="r">${st(opI)} ${100 - pct}% THEM</b></div>
<div class="flags">${flags.join('')}</div>
<div class="side-row them" data-zone="ENEMY ZONE">${c.units[opI].map(u => L.unitHTML(g, u, { pick: unitPick(u) })).join('')}${slots(c, opI)}</div>
${clashBadge(c)}
<div class="side-row mine" data-zone="YOUR ZONE">${c.units[meI].map(u => L.unitHTML(g, u, { mine: true, pick: unitPick(u) })).join('')}${slots(c, meI)}</div></div>`;
    }).join('');

    const hireMsg = g.canHire(meI);
    const floor = g.floor.map(fc => {
      const card = C(fc.id), cost = g.cost(meI, card, 'hire', fc), inf = g.inflation(fc);
      const ok = free && g.playCheck(meI, 'floor', fc.iid);
      return L.cardHTML(card, { fiid: fc.iid, cost, g, cls: ok ? 'playable' : (free ? 'dim' : ''), tab: true, extra: `<span class="ptag" title="Hire for ${cost} Ƒ${inf ? ` (includes +${inf} inflation)` : ''}"><b>${cost}Ƒ</b>${inf ? `<i>+${inf}</i>` : ''}</span>` });
    }).join('');
    // short reason a hand card can't be played right now
    const whyNot = card => {
      const cost = g.cost(meI, card, 'hand');
      if (card.type === 'Asset') {
        const open = g.colonies.filter(c => g.canEnter(meI, c.k, g.cardMobile(meI, card)));
        if (!open.length) return 'NO ROOM';
        const need = Math.min(...open.map(c => g.deployCost(meI, card, c.k, cost)));
        return me.f < need ? `NEED ${need}Ƒ` : "CAN'T PLAY";
      }
      if (me.f < cost) return `NEED ${cost}Ƒ`;
      if (card.type === 'Gear') return 'NO UNIT';
      if (card.type === 'Property') return 'FULL';
      return 'NO TARGET';
    };
    const nh = me.hand.length;
    const hand = me.hand.map((h, hi) => {
      const card = C(h.id);
      const ok = free && (ui.mode === 'liq' || g.playCheck(meI, 'hand', h.iid));
      const why = free && !ok ? whyNot(card) : '';
      const t = hi - (nh - 1) / 2; // fan: slight arc, centre card highest
      return L.cardHTML(card, { iid: h.iid, cost: card.costX ? undefined : g.cost(meI, card, 'hand'), g, cls: ok ? 'playable' : (free ? 'dim' : ''), tab: true, extra: why ? `<span class="why">${why}</span>` : '' })
        .replace('style="--fc:', `style="--fr:${(t * 1.6).toFixed(1)}deg;--fy:${(t * t * 1.2).toFixed(1)}px;z-index:${hi + 1};--fc:`);
    }).join('');
    const news = g.currentNews ? g.news(g.currentNews) : null, intel = me.intel ? g.news(me.intel) : null;
    const turnCls = g.phase === 'trading' ? (g.actor === meI ? 'mine' : 'theirs') : '';

    $('#game').innerHTML = `
<div class="main">
 ${banner}
 <div class="panel pbar them${g.phase === 'trading' && g.actor === opI ? ' acting' : ''}"><span class="who">${esc(op.name.toUpperCase())}</span>${facTags(op)}
  ${solvBar(op)}<span class="stat">Ƒ <b data-f="${opI}">${g.phase === 'trading' || g.phase === 'opening' || g.phase === 'closing' ? op.f : op.bank + op.savings}</b> · max ${op.maxF}</span>
  <span class="stat">Hand</span><span class="backs">${op.hand.map(() => '<span class="cback"></span>').join('')}</span>
  <span class="stat">Deck <b data-deck="${opI}">${op.deck.length}</b> · Conquered <b>${g.conqueredBy(opI)}</b>/2</span>${holdTags(op, false)}${g.phase === 'trading' && op.passed ? '<span class="flag">PASSED</span>' : ''}</div>
 ${ticker}
 ${phaseStrip()}
 <div class="cols">${cols}</div>
 <div class="dock">
 <div class="panel pbar${g.phase === 'trading' && g.actor === meI ? ' acting' : ''}"><span class="who">YOU</span>${facTags(me)}
  ${solvBar(me)}<span class="stat coins" title="${me.f} Ƒ to spend, refills to ${me.maxF} at Opening Bell">${coinRow(me)}<b class="fbig" data-f="${meI}">${me.f}</b>/${me.maxF}${me.savings ? ` · savings ${me.savings}` : ''}${me.bank && g.phase !== 'trading' ? ` · banked ${me.bank}` : ''}</span>
  <span class="stat">Deck <b data-deck="${meI}">${me.deck.length}</b> · Discard <b>${me.discard.length}</b> · Conquered <b>${g.conqueredBy(meI)}</b>/2</span>${holdTags(me, true)}${g.phase === 'trading' && me.passed ? '<span class="flag">PASSED</span>' : ''}</div>
 <div class="panel actions">
  <span class="turnflag ${turnCls}">${ph}</span>
  <button class="btn gold" id="b-pass" ${free ? '' : 'disabled'} title="Hand the move to your opponent. The Trading Floor ends when both players pass in a row.">Pass</button>
  <button class="btn bet${ui.mode === 'liq' ? ' on' : ''}" id="b-liq" ${free && !me.liquidated && me.hand.length ? '' : 'disabled'}>Liquidate a card +1Ƒ</button>
  <button class="btn bet" id="b-pos" ${free && me.positions.length < g.maxPositions(meI) && me.f >= g.positionCost(meI) ? '' : 'disabled'}>Open position (${g.positionCost(meI)}Ƒ)</button>
  <span class="handct" title="Glowing cards are playable. Click any card in play to inspect it; Redeploy your units from there.">Hand <b>${me.hand.length}</b>/7</span>
 </div>
 </div>
 <div class="panel hand-wrap"><div class="hand">${hand}</div></div>
</div>
<div class="side">
 <div class="panel newsbox"><h4>📰 BREAKING NEWS</h4>${news ? `<div class="hl">${esc(news.name)}</div><div>${esc(news.text)}</div>` : '<div class="note">The ticker opens at the first Opening Bell.</div>'}
  ${intel ? `<div class="intel">INSIDER: next News is <b>${esc(intel.name)}</b> — ${esc(intel.text)}</div>` : ''}</div>
 <div class="panel floor-wrap"><h4>THE FLOOR <span>1 Hire per round · Market ${g.market.length} left</span></h4>${hireMsg !== true && g.phase === 'trading' ? `<div class="hiremsg">${esc(hireMsg)}</div>` : ''}<div class="floor">${floor}</div></div>
 <div class="panel positions"><h4 style="margin:0;font:12px Silkscreen,monospace;color:var(--gold)">YOUR POSITIONS ${me.positions.length}/${g.maxPositions(meI)} <span style="color:var(--dim);font:15px VT323,monospace">· closing is free</span></h4>
  ${me.positions.length ? me.positions.map(x => { const t = g.ticks(x); return `<div class="pos"><span>${x.dir === 'L' ? '▲ LONG' : '▼ SHORT'} ${x.sector} x${x.lev}</span><span class="${t < 0 ? 'bad' : 'v'}">${sign(t)} → ${g.positionValue(x)}Ƒ</span><button class="btn" data-close="${x.id}" ${free ? '' : 'disabled'} style="min-height:30px;padding:0 8px">Close</button></div>`; }).join('') : '<div class="note">None open.</div>'}</div>
 <div class="log" id="log">${g.logLines.slice(-160).map(l => `<div class="${l.cls || 'info'}"${LOG_IC[l.cls] ? ` data-ic="${LOG_IC[l.cls]}"` : ''}>${esc(l.msg)}</div>`).join('')}</div>
</div>`;
    hidePeek();
    const lg = $('#log'); lg.scrollTop = lg.scrollHeight;
    L.Anim.decorate();
  }
  ui.render = render;
  const sp = document.getElementById('anim-speed');
  if (sp) { sp.value = String(L.Anim.speed()); sp.addEventListener('change', () => L.Anim.setSpeed(parseFloat(sp.value))); }
  /* card tilt: gallery and hand cards lean toward the pointer, with a light foil shine */
  const tiltOK = () => !matchMedia('(prefers-reduced-motion: reduce)').matches && matchMedia('(hover: hover)').matches;
  document.addEventListener('mousemove', e => {
    const c = e.target.closest && e.target.closest('.grid .card, .hand .card'); if (!c || !tiltOK()) return;
    const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    c.style.setProperty('--ry', ((x - .5) * 16).toFixed(1) + 'deg'); c.style.setProperty('--rx', ((.5 - y) * 12).toFixed(1) + 'deg');
    c.style.setProperty('--mx', (x * 100).toFixed(0) + '%');
    if (!c.querySelector(':scope > .shine')) { const s = document.createElement('i'); s.className = 'shine'; s.setAttribute('aria-hidden', 'true'); c.appendChild(s); }
    c.classList.add('tilt');
  });
  document.addEventListener('mouseout', e => {
    const c = e.target.closest && e.target.closest('.card.tilt'); if (!c || c.contains(e.relatedTarget)) return;
    c.classList.remove('tilt'); ['--rx', '--ry'].forEach(k => c.style.removeProperty(k));
  });
  /* hover preview: a big copy of the card you rest on, beside it (replaces the old sidebar inspector) */
  let peekEl = null, peekFor = null;
  function hidePeek() { if (peekEl) peekEl.hidden = true; peekFor = null; }
  function showPeek(src) {
    const card = C(src.dataset.id); if (!card) return;
    if (!peekEl) { peekEl = document.createElement('div'); peekEl.className = 'peek'; peekEl.setAttribute('aria-hidden', 'true'); document.body.appendChild(peekEl); }
    const kws = L.kwIn(card.text);
    peekEl.innerHTML = L.cardHTML(card, { g: ui.g }) + (kws.length ? `<div class="kws">${kws.map(k => `<div><b>${k}</b> — ${esc(L.KEYWORDS[k])}</div>`).join('')}</div>` : '');
    peekEl.hidden = false; peekFor = src;
    const r = src.getBoundingClientRect(), w = peekEl.offsetWidth, h = peekEl.offsetHeight, gap = 12;
    let x = r.right + gap; if (x + w > innerWidth - 8) x = r.left - gap - w; if (x < 8) x = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2));
    let y = r.top + r.height / 2 - h / 2; y = Math.max(8, Math.min(innerHeight - h - 8, y));
    peekEl.style.left = x + 'px'; peekEl.style.top = y + 'px';
  }
  async function showWin() {
    const g = ui.g; if (!g) return;
    render();
    if (ui.online) L.Net.clearSaved();
    const won = g.winner === ui.me;
    if (!g.recorded) { g.recorded = true; saveResult(ui.online ? 'online' : ui.level || 'medium', won, g.turn, g.winReason); }
    const v = await modal(`<div class="big-win"><p class="note">${won ? 'MARKET CLOSED IN YOUR FAVOR' : 'YOUR PORTFOLIO HAS BEEN LIQUIDATED'}</p><h2>${won ? 'YOU WIN' : esc(g.nameOf(g.winner).toUpperCase()) + ' WINS'}</h2><p>${esc(g.winReason)}</p><p class="note">Round ${g.turn} · Your Solvency ${g.P(ui.me).solvency} · Theirs ${g.P(1 - ui.me).solvency}</p>
<div class="opts" style="justify-content:center">${ui.online ? '' : '<button class="btn gold" data-v="again">Rematch</button>'}<button class="btn" data-v="setup">${ui.online ? 'Back to lobby' : 'Change Portfolio'}</button><button class="btn" data-v="stay">Look at the board</button></div></div>`, t => ({ v: t.dataset.v }));
    if (v === 'again') startAI();
    else if (v === 'setup') { if (ui.online) L.Net.leave(); ui.g = null; route(); }
  }

  /* ---------------- gallery ---------------- */
  function renderGallery() {
    const s = ui.gal, q = s.q.trim().toLowerCase();
    const list = L.CARD_LIST.filter(c => (s.fac === 'ALL' || c.faction === s.fac) && (s.type === 'ALL' || c.type === s.type) && (s.rar === 'ALL' || c.rarity === s.rar)
      && (!q || (c.name + ' ' + c.text + ' ' + c.id).toLowerCase().includes(q)));
    const chip = (key, val, label, color) => `<button class="chip${s[key] === val ? ' on' : ''}" data-gk="${key}" data-gv="${val}" ${color ? `style="--c:${color}"` : ''}>${label}</button>`;
    const sections = Object.keys(L.FACTIONS).map(f => {
      const cards = list.filter(c => c.faction === f); if (!cards.length) return '';
      const F = L.FACTIONS[f];
      return `<div class="g-sec g-ban" style="--c:${F.color}">${SEC_ART[f] && C(SEC_ART[f]) ? `<span class="sa" aria-hidden="true">${L.artHTML(C(SEC_ART[f]))}</span>` : ''}<b>${F.name.toUpperCase()}</b><span>${F.style} · ${cards.length} card${cards.length > 1 ? 's' : ''}</span></div>` + cards.map(c => L.cardHTML(c, { foil: s.foil })).join('');
    }).join('');
    const demo = ['C', 'U', 'R', 'E', 'L', 'P'].map(r => L.cardHTML(C('SY-04'), { rarity: r, foil: s.foil })).join('');
    $('#gallery').innerHTML = `
<div class="g-head g-hero"><h1>CARD GALLERY<small>${L.CARD_LIST.length} cards · 4 factions + Neutral + Mercenary · ${list.length} shown</small></h1>
 <div class="g-fan" aria-hidden="true">${['CO-12', 'SY-10', 'NE-08', 'VO-12', 'GU-12'].map(id => L.cardHTML(C(id))).join('')}</div>
 <input id="g-q" type="search" placeholder="Search name or text" value="${esc(s.q)}" aria-label="Search cards"></div>
<div class="g-head g-filters">
 <div class="chips">${chip('fac', 'ALL', 'All factions')}${Object.keys(L.FACTIONS).map(f => chip('fac', f, L.FACTIONS[f].name, L.FACTIONS[f].color)).join('')}</div>
 <div class="chips">${['ALL', 'Asset', 'Gear', 'Contract', 'Property', 'Title'].map(t => chip('type', t, t === 'ALL' ? 'All types' : t)).join('')}</div>
 <div class="chips">${['ALL', 'C', 'U', 'R', 'E', 'L'].map(r => chip('rar', r, r === 'ALL' ? 'All rarities' : { C: 'Common', U: 'Uncommon', R: 'Rare', E: 'Epic', L: 'Legendary' }[r])).join('')}</div>
 <div class="chips"><button class="chip${s.foil ? ' on' : ''}" data-gt="foil">CRT foil</button></div>
</div>
<div class="grid">${sections || '<p class="note">No cards match.</p>'}
 <div class="g-sec" style="--c:var(--gold)">RARITY AS HARDWARE<span>Debt Collector shown in each frame: Common, Uncommon, Rare, Epic, Legendary, Phantom</span></div>${demo}
 <div class="g-sec" style="--c:var(--red-hi)">NEWS DECK<span>12 shared events, one flipped at every Opening Bell</span></div>
 <div class="news-grid" style="grid-column:1/-1;justify-self:stretch">${L.NEWS.map(n => `<div class="newscard"><h4>${esc(n.name)}</h4>${esc(n.text)}</div>`).join('')}</div>
 <div class="g-sec" style="--c:var(--gold)">COLONIES<span>19 worlds · 3 drawn at random each match · each has one upside and one downside for the units fighting there</span></div>
 <div class="col-grid">${L.COLONIES.map(n => L.colonyCardHTML(n)).join('')}</div>
</div>
<p class="note" style="margin-top:20px">Card art lives in the <code>art/</code> folder as one 4:3 PNG per card (for example <code>art/SY-04.png</code>). Replace a file with your own art to update that card; <code>js/art.js</code> maps the files.</p>`;
  }
  document.addEventListener('click', e => {
    const c = e.target.closest('[data-gk],[data-gt]'); if (!c) return;
    if (c.dataset.gk) ui.gal[c.dataset.gk] = c.dataset.gv; else ui.gal[c.dataset.gt] = !ui.gal[c.dataset.gt];
    renderGallery();
  });
  document.addEventListener('input', e => {
    if (e.target.id !== 'g-q') return;
    ui.gal.q = e.target.value; const pos = e.target.selectionStart;
    renderGallery(); const i = $('#g-q'); i.focus(); i.setSelectionRange(pos, pos);
  });

  window.addEventListener('hashchange', route);
  route();
  L.Net.init().then(() => { if (!$('#setup').hidden) renderSetup(); });
})(window.LIQ = window.LIQ || {});
