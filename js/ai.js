/* LIQUIDATION — AI opponent ("The Algorithm") with three levels.
 *   easy   — plays random legal cards, passes often, picks targets at random, never trades Positions.
 *   medium — greedy heuristics: best-scoring card each action, sensible targets, simple Positions and Raid moves.
 *   hard   — lookahead: copies the game for every candidate action (and each first target choice), plays up to 2
 *            follow-up cards it could still afford this round, runs a Closing Bell on the copy, scores the result and
 *            picks the best. The follow-ups are what give card draw and Ƒ gain their value. Passes when nothing beats passing.
 * Each call to takeAction returns ONE action, because the Trading Floor alternates single actions.
 */
(function (L) {
  'use strict';
  const C = id => L.CARDS[id];
  const sleep = ms => (ms ? new Promise(r => setTimeout(r, ms)) : Promise.resolve());
  const best = (arr, f) => arr.reduce((b, x) => (b == null || f(x) > f(b) ? x : b), null);
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];

  function unitVal(g, u) { return C(u.id).cost + g.power(u) + (g.grit(u) - u.damage) * 0.5; }
  function sectorWeight(g, p, s) { let w = 0; g.allUnits().forEach(u => { if (C(u.id).sector === s) w += u.owner === p ? 1 : -1; }); return w; }

  const CONTRACT_VALUE = {
    'CO-15': (g, p) => (g.P(p).solvency < 22 ? 4 : 0.3),
    'CO-16': (g, p) => (g.colonies.some(c => g.pct(c, p) >= 75 && c.conqueredBy == null) ? 3 : 0.2),
    'CO-17': (g, p) => (g.colonies.some(c => c.units[p].length && g.sidePower(c, 1 - p) > g.sidePower(c, p) + 2) ? 2 : 0),
    'CO-18': (g, p) => (g.colonies.some(c => c.units[1 - p].length > 2 && c.units[p].length <= 2) ? 2.5 : 0),
    'SY-12': () => 1.5, 'SY-13': () => 2.5, 'SY-14': () => 3, 'SY-15': () => 1,
    'SY-16': () => 4, 'SY-17': () => 3.5, 'SY-18': (g, p) => (g.P(1 - p).positions.some(x => x.dir === 'S') ? 4 : 0.5), 'SY-19': () => 7,
    'VO-16': (g, p) => (g.unitsOf(p).some(u => g.colonies[u.col].units[1 - p].length) ? 2 : 0), 'VO-17': (g, p) => (g.P(p).hand.length <= 3 ? 3.2 : 2.5),
    'VO-18': (g, p) => (g.unitsOf(p).some(u => g.power(u) >= 3 && !g.colonies[u.col].units[1 - p].length) ? 2 : 0), 'VO-19': (g, p) => 2.6 + Math.min(2, g.P(1 - p).hand.length) * 0.2 + (g.P(p).hand.length <= 3 ? 0.6 : 0),
    'VO-20': (g, p) => { const n = q => g.unitsOf(q).filter(u => C(u.id).sector === 'TEC').length; return n(1 - p) - n(p) >= 2 ? 4 : 0; },
    'GU-16': (g, p) => (g.P(p).f >= 4 && g.floor.some(f => C(f.id).cost <= g.P(p).f - 2) ? 2.6 : 0),
    // Ƒ gain: worth it when it pays back more than it costs and there's still something to spend it on
    'GU-17': (g, p) => { const n = g.colonies.filter(c => c.units[p].length).length; return n >= 3 ? 3.4 : n === 2 && g.P(p).hand.length >= 2 ? 1.6 : 0; },
    'GU-18': (g, p) => (g.colonies.some(c => g.sidePower(c, 1 - p) - g.sidePower(c, p) >= 4) ? 3 : 0),
    'NE-11': (g, p) => (g.P(p).hand.some(h => ['NE-12', 'NE-15', 'NE-03', 'NE-05'].includes(h.id)) && g.P(p).f >= 4 ? 2.8 : 0), 'NE-12': () => 2, 'NE-13': (g, p) => (g.unitsOf(1 - p).length ? 2.5 : 0), 'NE-14': (g, p) => 1 + g.P(1 - p).hand.length * 0.3, 'NE-15': (g, p) => (g.P(p).f >= 6 ? 1.5 : 0),
    'MR-19': () => 2, 'MR-20': () => 0, 'MR-21': () => 0.5, 'MR-22': () => 2.8, 'MR-23': () => 4, 'MR-24': () => 1.5, 'MR-25': () => 4,
    'MR-26': () => 0, 'MR-27': (g, p) => (g.colonies.some(c => c.units[1 - p].length - c.units[p].length >= 2) ? 6 : 0)
  };
  function scoreCard(g, p, card, src) {
    let s;
    if (card.type === 'Asset') s = 3 + card.p + card.g * 0.6 + card.cost * 0.4;
    else if (card.type === 'Gear') s = 2 + card.gp * 1.5 + card.gg + (card.text ? 1 : 0);
    else if (card.type === 'Property') s = 3.5 + (g.turn < 8 ? 1.5 : 0);
    else s = (CONTRACT_VALUE[card.id] || (() => 1.5))(g, p);
    if (src === 'floor') s -= 0.5;
    return s;
  }
  function playable(g, p) {
    const out = [];
    g.P(p).hand.forEach(h => { if (g.playCheck(p, 'hand', h.iid)) out.push({ t: 'play', src: 'hand', ref: h.iid, card: C(h.id) }); });
    g.floor.forEach(f => { if (g.playCheck(p, 'floor', f.iid)) out.push({ t: 'play', src: 'floor', ref: f.iid, card: C(f.id) }); });
    return out;
  }

  /* ---------- heuristic choosers (medium; also the fallback for hard) ---------- */
  const H = {
    chooseColony(g, p, opts, ctx) {
      const why = ctx.why;
      const my = k => g.sidePower(g.colonies[k], p), en = k => g.sidePower(g.colonies[k], 1 - p);
      let f;
      if (why === 'deploy') {
        const card = ctx.card;
        f = k => {
          const c = g.colonies[k]; let s = Math.random() * 0.6;
          if (!c.units[1 - p].length) s += 2 + (c.units[p].length ? 0 : 1.5);
          else { const gap = en(k) - my(k); s += gap > -3 && gap < card.p + 4 ? 4 : 1; }
          if (g.pct(c, p) >= 70 && c.conqueredBy == null) s += 2;
          if (g.pct(c, 1 - p) >= 75 && c.conqueredBy == null) s += 2.5;
          if (c.conqueredBy != null) s -= 1;
          return s;
        };
      } else if (why === 'blockade') f = k => g.pct(g.colonies[k], p);
      else if (why === 'protect') f = k => (g.colonies[k].units[p].length ? en(k) - my(k) : -99);
      else if (why === 'stoppage') f = k => en(k) - my(k);
      else if (why === 'scorch') f = k => g.colonies[k].units[1 - p].reduce((s, u) => s + unitVal(g, u), 0) - g.colonies[k].units[p].reduce((s, u) => s + unitVal(g, u), 0);
      else if (why === 'zoning') f = k => g.colonies[k].units[1 - p].length - g.colonies[k].units[p].length;
      else if (why === 'dump') f = k => my(k) - en(k);
      else if (why === 'redeploy') f = k => (g.colonies[k].units[1 - p].length ? 0 : 2) + Math.random();
      else f = () => Math.random();
      return best(opts, f);
    },
    chooseUnit(g, p, opts, ctx, cancel) {
      const us = opts.map(id => g.unit(id)).filter(Boolean);
      const why = ctx.why;
      const mine = us.filter(u => u.owner === p), theirs = us.filter(u => u.owner !== p);
      if (why === 'cargo') return null;
      if (['gear', 'buff', 'save'].includes(why)) {
        if (why === 'buff' && !mine.length) return cancel ? null : us[0].uid;
        return best(mine.length ? mine : us, u => g.power(u) + g.grit(u) - (u.dunced ? 10 : 0)).uid;
      }
      if (['harm', 'kill', 'steal', 'recall'].includes(why)) {
        if (!theirs.length) return cancel ? null : us[0].uid;
        return best(theirs, u => unitVal(g, u)).uid;
      }
      if (why === 'sacrifice' || why === 'parachute') return best(mine.length ? mine : us, u => -unitVal(g, u)).uid;
      return us[0].uid;
    },
    chooseSector(g, p, ctx) {
      const w = s => sectorWeight(g, p, s), why = ctx.why;
      if (why === 'short' || why === 'lower') return best(L.SECTORS, s => -w(s) + g.sectors[s] * 0.3);
      if (why === 'chairman') return ctx.delta > 0 ? best(L.SECTORS, s => w(s)) : best(L.SECTORS, s => -w(s));
      if (why === 'squeeze') return best(L.SECTORS, s => g.P(1 - p).positions.filter(x => x.sector === s && x.dir === 'S').length * 3 + w(s));
      return best(L.SECTORS, s => Math.abs(w(s)) + Math.random() * 0.1);
    },
    chooseOption(g, p, options, ctx) {
      const why = ctx.why;
      if (why === 'dir') return sectorWeight(g, p, ctx.sector) >= 0 ? 1 : -1;
      if (why === 'upkeep' || why === 'extortion') return true;
      if (why === 'lev') return 1;
      if (why === 'title') { const pref = ['NE-17', 'NE-20', 'NE-19', 'NE-18']; /* by tested win rate */ return pref.find(t => options.some(o => o.value === t)) || options[0].value; }
      if (why === 'lobbyist') return ctx.news.shifts.reduce((s, [sec, d]) => s + d * sectorWeight(g, p, sec), 0) < -1;
      return options[0].value;
    },
    chooseHand(g, p, opts, ctx) {
      if (ctx.why === 'discard') return best(opts, iid => C(g.P(p).hand.find(h => h.iid === iid).id).cost);
      return opts[0];
    },
    chooseMulti(g, p, opts) { return opts.filter(iid => C(g.P(p).hand.find(h => h.iid === iid).id).cost >= 6); }
  };

  /* ---------- medium action policy ---------- */
  function mediumAction(g, p, self) {
    const me = g.P(p);
    for (const pos of me.positions) { const t = g.ticks(pos); if (t >= 2 || -t >= 3 - pos.lev) return { t: 'close', id: pos.id }; }
    const cands = playable(g, p).map(c => Object.assign(c, { s: scoreCard(g, p, c.card, c.src) })).filter(c => c.s > 0.9);
    const top = best(cands, c => c.s + Math.random() * 0.5);
    if (top) return { t: 'play', src: top.src, ref: top.ref };
    if (me.positions.length < g.maxPositions(p) && me.f >= g.positionCost(p) + (g.positionCost(p) ? 1 : 0)) {
      const ranked = L.SECTORS.map(s => ({ s, w: sectorWeight(g, p, s), v: g.sectors[s] })).filter(x => !me.positions.some(q => q.sector === x.s));
      const lp = best(ranked.filter(x => x.w >= 2 && x.v <= 1), x => x.w), sp = best(ranked.filter(x => x.w <= -2 && x.v >= -1), x => -x.w);
      if (lp) return { t: 'open', s: lp.s, d: 'L', l: 1 };
      if (sp) return { t: 'open', s: sp.s, d: 'S', l: 1 };
    }
    for (const u of g.unitsOf(p)) {
      if (!g.hasKw(u, 'Mobile') || u.dunced) continue;
      const here = g.colonies[u.col];
      if (!here.units[1 - p].length || g.sidePower(here, p) - g.power(u) <= g.sidePower(here, 1 - p)) continue;
      const tgt = g.colonies.find(c => c.k !== u.col && !c.units[1 - p].length && g.canEnter(p, c.k, true));
      if (tgt) { self.plan = tgt.k; return { t: 'redeploy', uid: u.uid }; }
    }
    if (me.hand.length >= 6 && !me.liquidated) {
      const worst = best(me.hand, h => C(h.id).cost);
      if (worst && C(worst.id).cost > me.maxF + 2) return { t: 'liq', iid: worst.iid };
    }
    return { t: 'pass' };
  }

  /* ---------- easy action policy ---------- */
  function easyAction(g, p) {
    const c = playable(g, p);
    if (!c.length || Math.random() < 0.3) return { t: 'pass' };
    const x = pick(c);
    return { t: 'play', src: x.src, ref: x.ref };
  }

  /* ---------- hard: evaluation + lookahead ---------- */
  function evaluate(g, p) {
    const o = 1 - p, me = g.P(p), op = g.P(o);
    if (g.winner != null) return g.winner === p ? 1e6 : -1e6;
    let s = (me.solvency - op.solvency) * 1.3 + (g.conqueredBy(p) - g.conqueredBy(o)) * 45;
    for (const c of g.colonies) {
      const pct = g.pct(c, p);
      s += (pct - 50) / 5;
      if (c.conqueredBy == null) {
        if (pct >= L.CONQUER_PCT) s += 7 + 9 * c.streak[p];
        if (100 - pct >= L.CONQUER_PCT) s -= 7 + 9 * c.streak[o];
        if (pct >= 75) s += 3; if (100 - pct >= 75) s -= 3;
      }
    }
    // Dividend = Ƒ every round: worth more than a one-off
    const uv = u => C(u.id).cost * 0.8 + g.power(u) * 0.7 + (g.grit(u) - u.damage) * 0.35 + u.gear.length * 0.8 + g.dividendOf(u) * 1.5;
    g.unitsOf(p).forEach(u => (s += uv(u))); g.unitsOf(o).forEach(u => (s -= uv(u)));
    s += (me.hand.length - op.hand.length) * 1.1;
    s += (me.holdings.length - op.holdings.length) * 4;
    s += (me.bank + me.savings) * 0.6 - (op.bank + op.savings) * 0.6;
    me.positions.forEach(x => (s += g.positionValue(x) * 0.6)); op.positions.forEach(x => (s -= g.positionValue(x) * 0.6));
    return s;
  }
  // a controller for simulated games: replays a script of choices for `seat`, then falls back to heuristics
  function simCtrl(script, record) {
    const q = script ? script.slice() : [];
    let recorded = false;
    const take = (opts, fallback) => {
      if (record && !recorded) { recorded = true; record.opts = opts.slice(0, 8); }
      if (q.length) return q.shift();
      return fallback();
    };
    return {
      async takeAction() { return { t: 'pass' }; },
      async chooseColony(g, p, opts, pr, cancel, ctx) { return take(opts, () => H.chooseColony(g, p, opts, ctx)); },
      async chooseUnit(g, p, opts, pr, cancel, ctx) { return take(opts, () => H.chooseUnit(g, p, opts, ctx, cancel)); },
      async chooseSector(g, p, pr, cancel, ctx) { return take(L.SECTORS, () => H.chooseSector(g, p, ctx)); },
      async chooseOption(g, p, pr, options, cancel, ctx) { return take(options.map(o => o.value), () => H.chooseOption(g, p, options, ctx)); },
      async chooseHand(g, p, opts, pr, cancel, ctx) { return take(opts, () => H.chooseHand(g, p, opts, ctx)); },
      async chooseMulti(g, p, opts) { return H.chooseMulti(g, p, opts); },
      async reveal() { }
    };
  }
  const FOLLOW_UPS = 2;
  // the best card the medium heuristic would still play (units, Gear, Properties and scored Contracts)
  function followUp(g, p) {
    const cands = playable(g, p).map(c => Object.assign(c, { s: scoreCard(g, p, c.card, c.src) })).filter(c => c.s > 1.5);
    const top = best(cands, c => c.s);
    return top ? { t: 'play', src: top.src, ref: top.ref } : null;
  }
  async function simulate(g, p, a, script, record) {
    const ctrl = [null, null];
    ctrl[p] = simCtrl(script, record); ctrl[1 - p] = simCtrl(null);
    const c = g.clone(ctrl);
    if (a.t !== 'pass') {
      const ok = await c.doAction(p, a); if (!ok) return -Infinity;
      // Look past this one action: with the Ƒ and cards it leaves, what would I still play this round?
      // This is what makes card draw and Ƒ gain worth something: they turn into extra plays.
      for (let k = 0; k < FOLLOW_UPS && c.winner == null && c.canAct(p); k++) {
        const nxt = followUp(c, p); if (!nxt) break;
        if (!(await c.doAction(p, nxt))) break;
      }
    }
    if (c.winner == null) await c.closingBell();
    return evaluate(c, p);
  }
  async function hardAction(g, p, self) {
    const me = g.P(p);
    const cands = [{ t: 'pass' }];
    playable(g, p).forEach(x => cands.push({ t: 'play', src: x.src, ref: x.ref }));
    me.positions.forEach(x => cands.push({ t: 'close', id: x.id }));
    if (me.positions.length < g.maxPositions(p) && me.f >= g.positionCost(p)) {
      L.SECTORS.forEach(s => { if (!me.positions.some(x => x.sector === s)) { cands.push({ t: 'open', s, d: 'L', l: 1 }); cands.push({ t: 'open', s, d: 'S', l: 1 }); } });
    }
    g.unitsOf(p).forEach(u => { if (me.f >= g.redeployCost(u)) cands.push({ t: 'redeploy', uid: u.uid }); });
    if (!me.liquidated && me.hand.length >= 6) { const w = best(me.hand, h => C(h.id).cost); cands.push({ t: 'liq', iid: w.iid }); }

    let bestA = { t: 'pass' }, bestS = -Infinity, bestScript = [];
    let passScore = null;
    for (const a of cands) {
      if (a.t === 'pass') { passScore = await simulate(g, p, a, []); if (passScore > bestS) { bestS = passScore; bestA = a; bestScript = []; } continue; }
      const rec = {};
      const first = await simulate(g, p, a, [], rec);
      const variants = rec.opts && rec.opts.length > 1 ? rec.opts.map(o => [o]) : [null];
      for (const v of variants) {
        const s = v ? await simulate(g, p, a, v) : first;
        // Positions and redeploys only pay off over time: demand a clear margin before taking them
        const adj = (a.t === 'open' ? -1.2 : 0) + (a.t === 'redeploy' ? -0.6 : 0);
        if (s + adj > bestS + 0.05) { bestS = s + adj; bestA = a; bestScript = v || []; }
      }
    }
    self.script = bestScript.slice();
    return bestA;
  }

  /* ---------- controller factory ---------- */
  L.AIController = function (opts) {
    opts = opts || {};
    const level = opts.level || 'medium';
    const delay = opts.delay || 0;
    const self = {
      isAI: true, level, plan: null, script: [],
      async takeAction(g, p) {
        self.plan = null; self.script = [];
        await sleep(delay);
        if (level === 'easy') return easyAction(g, p);
        if (level === 'hard') return hardAction(g, p, self);
        return mediumAction(g, p, self);
      },
      async chooseColony(g, p, opts, prompt, cancel, ctx) {
        if (self.script.length) { const v = self.script.shift(); if (opts.includes(v)) return v; }
        if (self.plan != null && opts.includes(self.plan)) { const k = self.plan; self.plan = null; return k; }
        return level === 'easy' ? pick(opts) : H.chooseColony(g, p, opts, ctx);
      },
      async chooseUnit(g, p, opts, prompt, cancel, ctx) {
        if (self.script.length) { const v = self.script.shift(); if (opts.includes(v)) return v; }
        if (level === 'easy') return ctx.why === 'cargo' ? null : pick(opts);
        return H.chooseUnit(g, p, opts, ctx, cancel);
      },
      async chooseSector(g, p, prompt, cancel, ctx) {
        if (self.script.length) { const v = self.script.shift(); if (L.SECTORS.includes(v)) return v; }
        return level === 'easy' ? pick(L.SECTORS) : H.chooseSector(g, p, ctx);
      },
      async chooseOption(g, p, prompt, options, cancel, ctx) {
        if (self.script.length) { const v = self.script.shift(); if (options.some(o => o.value === v)) return v; }
        return level === 'easy' ? pick(options).value : H.chooseOption(g, p, options, ctx);
      },
      async chooseHand(g, p, opts, prompt, cancel, ctx) {
        if (self.script.length) { const v = self.script.shift(); if (opts.includes(v)) return v; }
        return level === 'easy' ? pick(opts) : H.chooseHand(g, p, opts, ctx);
      },
      async chooseMulti(g, p, opts) { return level === 'easy' ? [] : H.chooseMulti(g, p, opts); },
      async reveal() { }
    };
    return self;
  };
  L.AI_EVAL = evaluate;
})(window.LIQ = window.LIQ || {});
