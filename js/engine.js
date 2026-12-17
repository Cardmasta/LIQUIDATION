/* LIQUIDATION — rules engine (rulebook v0.1 + shared-round Trading Floor)
 *
 * ROUND STRUCTURE
 *   1. Opening Bell  — both players refill, collect Dividends, draw, heal; then one Floor refresh and one News flip.
 *   2. Trading Floor — players ALTERNATE single actions, starting with the player who has initiative.
 *                      An action is: play a card, Hire, Redeploy, open a Position, Liquidate a card, or Pass.
 *                      Closing a Position is free and doesn't use your action.
 *                      The phase ends when both players pass in a row (passing doesn't lock you out).
 *   3. Closing Bell  — one shared Clash, then Raids, Control, Conquest, market hype/crash and Margin Calls for both.
 *   Initiative alternates each round.
 *
 * The engine is UI-agnostic and deterministic for a given seed + sequence of decisions, so two browsers can
 * run the same match in lockstep by exchanging only decisions. Every decision goes through a controller:
 *   takeAction, chooseColony, chooseUnit, chooseSector, chooseOption, chooseHand, chooseMulti, reveal(info only)
 */
(function (L) {
  'use strict';
  const C = id => L.CARDS[id];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const isMerc = id => id.startsWith('MR');
  const SIGN = n => (n > 0 ? '+' + n : '' + n);
  L.sign = SIGN;
  L.CONQUER_PCT = 90; // control needed at two Closing Bells in a row to conquer
  L.TITLES = ['NE-17', 'NE-18', 'NE-19', 'NE-20'];
  // a fair coin from the browser's cryptographic random source (Math.random as a fallback)
  L.coinFlip = function () {
    try { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] & 1; } catch (e) { return Math.random() < 0.5 ? 0 : 1; }
  };
  L.randSeed = function () {
    try { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] >>> 1; } catch (e) { return Math.floor(Math.random() * 2 ** 31); }
  };

  /* seeded RNG (mulberry32) */
  L.rng = function (seed) {
    let a = seed >>> 0;
    return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  };
  function shuffleWith(a, r) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  L.shuffle = a => shuffleWith(a, Math.random);

  /* Deck building: 40 cards, 2 factions + Neutral, max 3 copies, max 1 Legendary */
  L.buildDeck = function (facs, r) {
    r = r || Math.random;
    const pool = L.CARD_LIST.filter(c => (facs.includes(c.faction) || c.faction === 'NE') && c.type !== 'Title' && c.faction !== 'MR');
    const legend = shuffleWith(pool.filter(c => c.rarity === 'L'), r)[0];
    const copies = c => c.faction === 'NE' ? { C: 1, U: 1, R: 1, E: 1 }[c.rarity] : { C: 3, U: 2, R: 1, E: 1 }[c.rarity];
    const units = [], other = [];
    pool.filter(c => c.rarity !== 'L').forEach(c => { for (let i = 0; i < copies(c); i++) (c.type === 'Asset' ? units : other).push(c.id); });
    shuffleWith(units, r); shuffleWith(other, r);
    const deck = [legend.id];
    deck.push(...units.slice(0, legend.type === 'Asset' ? 21 : 22));
    deck.push(...other.slice(0, 40 - deck.length));
    while (deck.length < 40) deck.push(units[deck.length % units.length]);
    return deck;
  };

  class Game {
    /* o: { seed, names:[a,b], facs:[[..],[..]] or decks:[[ids],[ids]], titles?:[id|null,id|null], ctrl:[c0,c1], first }
     * first: who won the coin flip (0 = heads = host / human vs AI, 1 = tails). Without titles, each player picks a
     * different Title at the start of the match, coin-flip winner first. */
    constructor(o) {
      this.seed = (o.seed != null ? o.seed : Math.floor(Math.random() * 2 ** 31)) >>> 0;
      this.rand = L.rng(this.seed);
      this.nid = 1;
      this.ctrl = o.ctrl;
      this.sectors = {}; L.SECTORS.forEach(s => (this.sectors[s] = 0));
      const decks = o.decks || o.facs.map(f => L.buildDeck(f, this.rand));
      this.players = [0, 1].map(i => ({
        i, name: o.names[i], solvency: 30, maxF: 0, f: 0, bank: 0, savings: 0,
        deck: this.shuf(decks[i].map(id => this.inst(id))), hand: [], discard: [], holdings: [], title: o.titles ? o.titles[i] || null : null,
        positions: [], hires: 0, hireLimit: 1, hireDiscount: 0, liquidated: false, intel: null, loaded: false,
        rerollUsed: false, smoke: false, lastResortUsed: false, lobbyistUsed: false, repairDrawUsed: false,
        factions: o.facs ? o.facs[i].slice() : (o.factions ? o.factions[i] : []), passed: false
      }));
      this.colonies = this.shuf(L.COLONIES.slice()).slice(0, 3).map((name, k) => ({
        k, name, marker: 50, units: [[], []], streak: [0, 0], conqueredBy: null, blockade: null, zoning: null, noDamage: false
      }));
      this.market = this.shuf(L.CARD_LIST.filter(c => c.faction === 'MR').map(c => this.inst(c.id)));
      this.marketDiscard = []; this.floor = [];
      this.newsDeck = this.shuf(L.NEWS.map(n => n.id)); this.newsDiscard = []; this.currentNews = null;
      this.turn = 0;
      this.first = o.first != null ? o.first : this.rint(2);
      this.initiative = this.first; this.actor = null;
      this.pickTitles = !o.titles;
      this.titlePicker = null;
      this.anyHire = false;
      this.logLines = []; this.winner = null; this.winReason = ''; this.phase = 'setup';
      this.listeners = []; this.pendingDrops = []; this.lost = {}; this.noMobile = false; this.freeWagers = false;
      this.lastAudit = null; this.actions = 0;
      for (let i = 0; i < 5; i++) this.dealFloor();
    }

    /* ---- determinism helpers ---- */
    rint(n) { return Math.floor(this.rand() * n); }
    shuf(a) { return shuffleWith(a, this.rand); }
    inst(id) { return { iid: this.nid++, id }; }
    // Deep copy for AI lookahead. The copy gets its own RNG stream and no listeners.
    clone(ctrl) {
      const src = {};
      for (const k of Object.keys(this)) if (!['ctrl', 'listeners', 'logLines', 'rand', 'hook'].includes(k)) src[k] = this[k];
      const c = Object.create(Game.prototype);
      Object.assign(c, structuredClone(src));
      c.ctrl = ctrl; c.listeners = []; c.logLines = []; c.sim = true;
      c.rand = L.rng((this.seed ^ (this.actions * 2654435761)) >>> 0);
      return c;
    }

    /* ---- plumbing ---- */
    // Presentation hook: the UI may set g.hook = async (event) => {...} to play an animation.
    // It only adds waiting, never changes state, so lockstep online play stays deterministic.
    async anim(e) { if (!this.hook || this.sim) return; try { await this.hook(e); } catch (err) { } }
    on(fn) { this.listeners.push(fn); }
    emit() { for (const fn of this.listeners) fn(this); }
    log(msg, cls) { if (this.sim) return; this.logLines.push({ t: this.turn, msg, cls: cls || '' }); if (this.logLines.length > 500) this.logLines.shift(); this.emit(); }
    P(p) { return this.players[p]; }
    nameOf(p) { return this.players[p].name; }
    news(id) { return L.NEWS.find(n => n.id === id); }

    /* ---- queries ---- */
    unitsOf(p) { return this.colonies.flatMap(c => c.units[p]); }
    allUnits() { return this.colonies.flatMap(c => c.units[0].concat(c.units[1])); }
    unit(uid) { return this.allUnits().find(u => u.uid === uid) || null; }
    has(p, id) { return this.unitsOf(p).filter(u => u.id === id).length; }
    hasProp(p, id) { return this.P(p).holdings.filter(h => h.id === id).length; }
    hasGearOnBoard(p, id) { return this.unitsOf(p).some(u => u.gear.some(g => g.id === id)); }
    sectorMod(s) { return s ? this.sectors[s] || 0 : 0; }
    // Colony effects (L.COLONY_FX)
    cm(k) { const c = this.colonies[k]; const fx = c && L.COLONY_FX[c.name]; return fx ? fx.m : {}; }
    colMod(u, list) {
      if (!list) return 0;
      const c = C(u.id); let n = 0;
      for (const x of list) if (x.f === 'all' || x.f === c.sector || (x.f === 'mobile' && this.hasKw(u, 'Mobile'))) n += x.n;
      return n;
    }
    deployCost(p, card, k, base) { return Math.max(0, base + (card.type === 'Asset' ? (this.cm(k).cost || 0) : 0)); }

    hasKw(u, k) {
      const c = C(u.id);
      if (k === 'Mobile' && (this.noMobile || this.cm(u.col).noMobile)) return 0;
      if (c.kw[k]) return c.kw[k];
      for (const g of u.gear) {
        if (C(g.id).kw[k]) return C(g.id).kw[k];
        if (k === 'Off the Books' && g.id === 'MR-17') return true;
      }
      if (k === 'Mobile' && this.has(u.owner, 'GU-12')) return true;
      if (k === 'Off the Books' && c.drone && this.has(u.owner, 'VO-12')) return true;
      return 0;
    }
    isLev(u) { return !!(this.hasKw(u, 'Leverage') || u.ocLev != null); }
    offBooks(u) { return !!this.hasKw(u, 'Off the Books') && !u.exposed && !this.cm(u.col).noOTB; }
    armor(u) {
      let a = C(u.id).kw.Armor || 0;
      u.gear.forEach(g => (a += C(g.id).kw.Armor || 0));
      if (C(u.id).sector === 'INS' && this.unitsOf(u.owner).some(x => x !== u && x.id === 'CO-07')) a += 1;
      if (this.hasProp(u.owner, 'MR-30') && this.colonies[u.col].units[1 - u.owner].length === 0) a += 1;
      a += this.cm(u.col).armor || 0;
      return a;
    }
    dividendOf(u) { let d = C(u.id).kw.Dividend || 0; u.gear.forEach(g => { if (g.id === 'NE-09') d += 1; }); return d; }
    power(u) {
      if (u.dunced) return 0;
      const c = C(u.id);
      let p = c.p + u.permP + u.tempP;
      u.gear.forEach(g => (p += C(g.id).gp));
      const cmod = this.cm(u.col);
      p += this.sectorMod(c.sector) * (cmod.dbl ? 2 : 1);
      p += this.colMod(u, cmod.pw);
      if (this.hasKw(u, 'Union')) p += this.colonies[u.col].units[u.owner].length - 1;
      if (this.hasKw(u, 'Swarm')) p += this.unitsOf(u.owner).filter(x => x !== u && C(x.id).drone).length;
      if (c.drone) p += this.unitsOf(u.owner).filter(x => x !== u && x.id === 'VO-08').length;
      if (u.id === 'VO-07') p += u.gear.length;
      if ((u.id === 'GU-05' || u.id === 'GU-09') && this.sectors.NRG >= 1) p += 1;
      if (this.phase === 'closing' && this.hasKw(u, 'Overtime')) p += 2;
      p = Math.max(0, p);
      if (this.isLev(u)) p *= 2;
      return p;
    }
    grit(u) {
      let g = C(u.id).g + u.permG;
      u.gear.forEach(x => (g += C(x.id).gg));
      if (u.id === 'VO-07') g += u.gear.length;
      const gm = this.colMod(u, this.cm(u.col).gr);
      if (gm) g = Math.max(1, g + gm);
      return g;
    }
    sidePower(c, p) { return c.units[p].reduce((s, u) => s + this.power(u), 0); }
    pct(c, p) { return p === 0 ? c.marker : 100 - c.marker; }
    conqueredBy(p) { return this.colonies.filter(c => c.conqueredBy === p).length; }
    inflation(fc) { return Math.min(2, Math.max(0, this.turn - fc.dealt)); }

    cost(p, card, via, fc) {
      let c = card.cost;
      if (card.type === 'Contract') { c += this.has(1 - p, 'CO-08'); c -= this.has(p, 'CO-12'); }
      if (card.type === 'Property') c -= this.has(p, 'GU-07');
      if (card.type === 'Gear') c -= this.has(p, 'MR-10');
      if (via === 'hire') {
        c += fc ? this.inflation(fc) : 0;
        c -= this.P(p).hireDiscount;
        if (this.hasProp(p, 'MR-28')) c = Math.max(1, c - 1);
      }
      return Math.max(0, c);
    }
    maxPositions(p) { return 2; }
    positionCost(p) { return (this.P(p).title === 'NE-18' || this.has(p, 'SY-05')) ? 0 : 1; }
    ticks(pos) { const d = this.sectors[pos.sector] - pos.entry; return pos.dir === 'L' ? d : -d; }
    // Closing pays back the stake (what was paid to open it) +/- ticks x leverage; Market Maker adds +2 only on a profit
    positionValue(pos) { const t = this.ticks(pos) * pos.lev; return Math.max(0, (pos.stake == null ? 1 : pos.stake) + t) + (pos.mm && t > 0 ? 2 : 0); }
    capOf(c) { return Math.min(c.zoning != null ? 2 : 4, (L.COLONY_FX[c.name] && L.COLONY_FX[c.name].m.cap) || 4); }
    ctrlStep(c) { return (L.COLONY_FX[c.name] && L.COLONY_FX[c.name].m.ctrl) || 5; }
    canEnter(p, k, mobile) {
      const c = this.colonies[k];
      if (c.units[p].length >= this.capOf(c)) return false;
      if (c.blockade != null && c.blockade !== p) return false;
      if (mobile && c.units[1 - p].some(x => x.id === 'CO-04')) return false;
      return true;
    }
    cardMobile(p, card) { return !this.noMobile && (!!card.kw.Mobile || this.has(p, 'GU-12') > 0); }
    canAttach(u, gc) {
      const same = u.gear.filter(g => C(g.id).slot === gc.slot).length;
      return same < ((u.id === 'VO-10' && gc.slot === 'Implant') ? 2 : 1);
    }
    targetable(u, p, contract) {
      if (u.owner === p) return true;
      if (this.offBooks(u)) return false;
      if (contract && this.P(u.owner).smoke) return false;
      return true;
    }
    canHire(p) {
      const me = this.P(p);
      if (me.hires >= me.hireLimit) return 'Already hired this round.';
      { const o = this.P(1 - p); if (o.title === 'NE-17' && o.hires === 0 && !o.passed) return `${o.name} has Floor Priority (The Seat): they Hire or pass first.`; }
      return true;
    }

    /* ---- resource changes ---- */
    gainF(p, n, why) {
      if (n <= 0) return;
      const me = this.P(p);
      if (this.phase === 'opening' || this.phase === 'trading') me.f += n; else me.savings += n;
      if (why) this.log(`${me.name} gains ${n} Ƒ (${why}).`, 'gain');
    }
    gainSolv(p, n, why) { this.P(p).solvency += n; this.log(`${this.nameOf(p)} +${n} Solvency${why ? ' (' + why + ')' : ''}.`, 'gain'); }
    async loseSolv(p, n, why) {
      const me = this.P(p);
      me.solvency -= n;
      this.log(`${me.name} −${n} Solvency${why ? ' (' + why + ')' : ''}. Now ${me.solvency}.`, 'hurt');
      if (me.solvency <= 0 && !me.lastResortUsed) {
        const off = this.unitsOf(p).find(u => u.id === 'CO-10');
        if (off) {
          me.lastResortUsed = true; me.solvency = 5;
          this.log(`Last-Resort Officer saves ${me.name}: Solvency set to 5.`, 'event');
          await this.destroy(off, 'Last-Resort Officer');
        }
      }
      this.checkWin();
    }
    checkWin() {
      if (this.winner != null) return;
      const s = this.players.map(x => x.solvency <= 0);
      if (s[0] && s[1]) {
        const a = this.conqueredBy(0), b = this.conqueredBy(1);
        this.winner = a !== b ? (a > b ? 0 : 1) : 1 - this.initiative;
        this.winReason = 'Both players hit 0 Solvency — tiebreak.';
      } else if (s[0] || s[1]) {
        this.winner = s[0] ? 1 : 0;
        this.winReason = `${this.nameOf(1 - this.winner)} is Dunced: Solvency 0.`;
      } else {
        for (const p of [0, 1]) if (this.conqueredBy(p) >= 2) { this.winner = p; this.winReason = `${this.nameOf(p)} conquered 2 Colonies.`; }
      }
      if (this.winner != null) { this.phase = 'over'; this.log(`★ ${this.nameOf(this.winner)} WINS. ${this.winReason}`, 'win'); }
    }

    async draw(p, n) {
      const me = this.P(p);
      const can = Math.min(n, me.deck.length);
      if (can > 0) await this.anim({ type: 'draw', p, n: can });
      for (let i = 0; i < n; i++) {
        if (!me.deck.length) { await this.loseSolv(p, 2, 'deck out'); continue; }
        me.hand.push(me.deck.shift());
      }
      this.emit();
    }
    discardCard(ci, owner) {
      if (isMerc(ci.id)) this.marketDiscard.push({ iid: ci.iid, id: ci.id });
      else this.P(owner).discard.push({ iid: ci.iid, id: ci.id });
    }
    dealFloor() {
      if (!this.market.length) {
        if (!this.marketDiscard.length) return;
        this.market = this.shuf(this.marketDiscard); this.marketDiscard = [];
      }
      const c = this.market.shift();
      this.floor.push({ iid: c.iid, id: c.id, dealt: Math.max(1, this.turn) });
    }
    peekNews() {
      if (!this.newsDeck.length) { this.newsDeck = this.shuf(this.newsDiscard); this.newsDiscard = []; }
      return this.news(this.newsDeck[0]);
    }
    shiftSector(s, d, why) {
      const before = this.sectors[s];
      this.sectors[s] = clamp(before + d, -3, 3);
      if (this.sectors[s] !== before) this.log(`${L.SECTOR_NAMES[s]} ${SIGN(d)} → ${SIGN(this.sectors[s])}${why ? ' (' + why + ')' : ''}.`, 'market');
    }

    /* ---- unit lifecycle ---- */
    async enterPlay(p, ci, k, hired) {
      const card = C(ci.id);
      const u = { uid: ci.iid, id: ci.id, owner: p, orig: p, col: k, damage: 0, dunced: false, gear: [], permP: 0, permG: 0, tempP: 0, ocLev: null, exposed: false, borrowedFrom: null, killer: null };
      this.colonies[k].units[p].push(u);
      this.log(`${this.nameOf(p)} ${hired ? 'hires' : 'plays'} ${card.name} into ${this.colonies[k].name}.`, 'play');
      if (card.cost >= 5 && this.has(1 - p, 'CO-09')) { if (this.dunce(u)) this.log(`${card.name} enters Dunced (Regulator).`, 'event'); }
      this.lastAudit = null;
      if (card.kw.OnPlayAudit) await this.audit(p);
      if (card.kw.OnPlayInsider) this.insider(p);
      const fx = FX[card.id];
      if (fx && fx.onPlay) await fx.onPlay(this, p, u);
      return u;
    }
    dunce(u) {
      if (this.cm(u.col).noDunce) return false;
      if (C(u.id).sector === 'LOG' && this.has(u.owner, 'GU-06')) return false;
      if (this.hasProp(u.owner, 'MR-30') && this.colonies[u.col].units[1 - u.owner].length === 0) return false;
      u.dunced = true; return true;
    }
    removeFromBoard(u) { const arr = this.colonies[u.col].units[u.owner]; const i = arr.indexOf(u); if (i >= 0) arr.splice(i, 1); }
    moveUnit(u, k) { this.removeFromBoard(u); u.col = k; this.colonies[k].units[u.owner].push(u); }
    damage(u, amt, src) {
      if (amt <= 0) return 0;
      const ign = src && C(src.id).kw['Ignores Armor'];
      const a = amt - (ign ? 0 : this.armor(u));
      if (a <= 0) return 0;
      u.damage += a; u.exposed = true; if (src) src.exposed = true;
      if (this.isLev(u)) u.damage = Math.max(u.damage, 99);
      if (u.damage >= this.grit(u) && !u.killer) u.killer = src || null;
      return a;
    }
    async checkDeaths() {
      let dead;
      while ((dead = this.allUnits().filter(u => u.damage >= this.grit(u))).length) {
        await this.anim({ type: 'death', uids: dead.map(u => u.uid) });
        for (const u of dead) await this.destroy(u, undefined, true);
      }
    }
    async destroy(u, why, quiet) {
      if (!this.allUnits().includes(u)) return;
      if (!quiet) await this.anim({ type: 'death', uids: [u.uid] });
      if (!this.allUnits().includes(u)) return;
      const card = C(u.id), owner = u.owner, killer = u.killer;
      const scrap = this.cm(u.col).scrap;
      this.removeFromBoard(u);
      this.log(`✖ ${card.name} (${this.nameOf(owner)}) destroyed${why ? ' — ' + why : ''}.`, 'death');
      if (scrap) this.gainF(u.orig, 1, this.colonies[u.col].name);
      this.lost[card.sector] = (this.lost[card.sector] || 0) + 1;
      for (const g of u.gear) {
        const gc = C(g.id);
        if (killer && killer.owner !== owner && this.hasKw(killer, 'Repo') && this.allUnits().includes(killer) && this.canAttach(killer, gc)) {
          killer.gear.push(g); this.log(`Repo: ${C(killer.id).name} takes ${gc.name}.`, 'event');
        } else this.discardCard(g, g.orig != null ? g.orig : u.orig);
      }
      u.gear = [];
      this.discardCard(u, u.orig);
      if (card.kw.Severance) this.gainF(u.orig, card.kw.Severance, 'Severance');
      if (u.id === 'NE-01') { await this.draw(u.orig, 1); this.log('Unpaid Intern: draw a card.'); }
      const adj = this.has(owner, 'CO-06'); if (adj) this.gainSolv(owner, 2 * adj, 'Insurance Adjuster');
      if (card.drone) { const ov = this.has(owner, 'VO-12'); if (ov) { await this.draw(owner, ov); this.log('AI Overseer: draw.'); } }
      if (killer) {
        const kp = killer.owner;
        if (kp !== owner) {
          const don = this.has(kp, 'SY-10'); if (don) this.gainF(kp, 2 * don, 'Don of the Syndicate');
          const cs = this.hasProp(kp, 'SY-20'); if (cs) this.gainF(kp, cs, 'Chop Shop');
        }
        if (killer.id === 'MR-05') { await this.draw(kp, 1); this.log('Salvage Pilot: draw.'); }
        if (killer.id === 'MR-09' && card.cost >= 4) this.gainF(kp, 3, 'Bounty Hunter');
        if (killer.id === 'MR-14') await this.draw(kp, 1);
      }
      this.emit();
    }
    recall(u) {
      if (!this.allUnits().includes(u)) return;
      this.removeFromBoard(u);
      u.gear.forEach(g => this.discardCard(g, g.orig != null ? g.orig : u.orig));
      if (isMerc(u.id)) this.marketDiscard.push({ iid: u.uid, id: u.id });
      else this.P(u.orig).hand.push({ iid: u.uid, id: u.id });
      this.log(`↩ ${C(u.id).name} returns to ${isMerc(u.id) ? 'the Market discard' : this.nameOf(u.orig) + "'s hand"}.`, 'event');
      this.emit();
    }
    async attach(p, u, gi, free) {
      const gc = C(gi.id);
      u.gear.push({ iid: gi.iid, id: gi.id, orig: p });
      this.log(`${this.nameOf(p)} attaches ${gc.name} to ${C(u.id).name}${free ? ' (free)' : ''}.`, 'play');
      const me = this.P(p);
      if (this.has(p, 'VO-03') && !me.repairDrawUsed) { me.repairDrawUsed = true; await this.draw(p, 1); this.log('Repair Bot: draw a card.'); }
      const arm = this.hasProp(p, 'MR-29'); if (arm) this.gainF(p, arm, 'Armory');
    }

    /* ---- info effects ---- */
    async audit(p) {
      const opp = this.P(1 - p);
      if (!opp.hand.length) { this.log(`${this.nameOf(p)} Audits: hand is empty.`); this.lastAudit = null; return null; }
      const c = opp.hand[this.rint(opp.hand.length)];
      this.lastAudit = C(c.id);
      this.log(`Audit: ${this.nameOf(p)} reveals ${C(c.id).name} from ${opp.name}'s hand.`, 'info');
      if (!this.sim) await this.ctrl[p].reveal(this, p, 'Audit', [c.id]);
      return C(c.id);
    }
    insider(p) {
      const n = this.peekNews();
      this.P(p).intel = n ? n.id : null;
      this.log(`${this.nameOf(p)} uses Insider and looks at the next News card.`, 'info');
    }
    async wager(p, stake, label) {
      const me = this.P(p);
      const free = this.freeWagers;
      if (!free) { if (me.f < stake) { this.log(`${label}: can't afford Wager ${stake}.`); return null; } me.f -= stake; }
      let win, loaded = false, reroll = false;
      if (me.loaded) { me.loaded = false; win = true; loaded = true; this.log('Loaded Dice: the Wager succeeds.', 'event'); }
      else win = this.rand() < 0.5;
      if (!win && this.hasGearOnBoard(p, 'NE-10') && !me.rerollUsed) { me.rerollUsed = true; reroll = true; win = this.rand() < 0.5; this.log('Lucky Chip Ring: reroll.', 'event'); }
      // both players see the flip (online too: each browser runs the same engine); display only, the result is already set
      await this.anim({ type: 'wager', p, stake, label, free: !!free, loaded, reroll, win });
      this.log(`🎲 ${me.name} Wagers ${stake}${free ? ' (free)' : ''} on ${label}: ${win ? 'WIN' : 'LOSE'}.`, win ? 'gain' : 'hurt');
      if (win) this.unitsOf(p).filter(u => u.id === 'NE-06').forEach(u => { u.permP++; u.permG++; this.log('High Roller grows +1/+1.'); });
      else [0, 1].forEach(q => { const h = this.has(q, 'NE-07'); if (h) this.gainF(q, h * Math.ceil(stake / 2), 'The House'); });
      return { win, half: free };
    }
    async pickSectorDir(p, prompt, cancel) {
      const s = await this.ctrl[p].chooseSector(this, p, prompt, cancel, { why: 'move' });
      if (s == null) return null;
      const d = await this.ctrl[p].chooseOption(this, p, `${L.SECTOR_NAMES[s]}: raise or lower?`, [{ label: 'Raise +1', value: 1 }, { label: 'Lower −1', value: -1 }], cancel, { why: 'dir', sector: s });
      if (d == null) return null;
      return { sector: s, d };
    }
    async pickUnit(p, filter, prompt, cancel, ctx) {
      const opts = this.allUnits().filter(filter).map(u => u.uid);
      if (!opts.length) return null;
      const uid = await this.ctrl[p].chooseUnit(this, p, opts, prompt, cancel, ctx || {});
      return uid == null ? null : this.unit(uid);
    }

    /* ---- positions ---- */
    async openPosition(p, sector, dir, lev, free) {
      const me = this.P(p);
      if (!L.SECTORS.includes(sector) || ![1, 2, 3].includes(lev) || !['L', 'S'].includes(dir)) return false;
      if (me.positions.length >= this.maxPositions(p)) return false;
      const cost = free ? 0 : this.positionCost(p);
      if (me.f < cost) return false;
      me.f -= cost;
      me.positions.push({ id: this.nid++, sector, dir, lev, entry: this.sectors[sector], mm: me.title === 'NE-18', stake: cost });
      this.log(`${me.name} opens ${dir === 'L' ? 'LONG' : 'SHORT'} ${L.SECTOR_NAMES[sector]} x${lev} @ ${SIGN(this.sectors[sector])}.`, 'market');
      this.emit(); return true;
    }
    closePosition(p, id) {
      const me = this.P(p);
      const i = me.positions.findIndex(x => x.id === id); if (i < 0) return false;
      const pos = me.positions[i]; me.positions.splice(i, 1);
      const pay = this.positionValue(pos);
      this.log(`${me.name} closes ${pos.dir === 'L' ? 'LONG' : 'SHORT'} ${L.SECTOR_NAMES[pos.sector]} x${pos.lev} for ${pay} Ƒ.`, 'market');
      this.gainF(p, pay); this.emit(); return true;
    }
    async marginCall(q, pos) {
      const me = this.P(q);
      me.positions = me.positions.filter(x => x !== pos);
      this.log(`⚠ MARGIN CALL: ${me.name}'s ${pos.dir === 'L' ? 'LONG' : 'SHORT'} ${L.SECTOR_NAMES[pos.sector]} x${pos.lev} closes at 0.`, 'hurt');
      const opts = this.unitsOf(q).filter(u => C(u.id).sector === pos.sector).map(u => u.uid);
      if (opts.length) {
        const uid = await this.ctrl[q].chooseUnit(this, q, opts, `Margin Call: Liquidate one of your ${L.SECTOR_NAMES[pos.sector]} units.`, false, { why: 'sacrifice' });
        await this.destroy(this.unit(opts.includes(uid) ? uid : opts[0]), 'Liquidated');
      } else await this.loseSolv(q, 2, 'Margin Call, nothing to Liquidate');
    }

    /* =============== MATCH FLOW =============== */
    async start() {
      await this.anim({ type: 'title' });
      if (this.pickTitles) await this.chooseTitles();
      await this.anim({ type: 'bell', bell: 'opening' });
      for (const p of [0, 1]) await this.draw(p, p === this.first ? 6 : 5); // round-1 initiative player starts with 6
      for (const p of [0, 1]) {
        const me = this.P(p);
        let back = await this.ctrl[p].chooseMulti(this, p, me.hand.map(h => h.iid), 'Reorg: mark cards to shuffle back and redraw (or keep all).', { why: 'reorg' });
        back = Array.isArray(back) ? back : [];
        const ret = me.hand.filter(h => back.includes(h.iid));
        if (ret.length) {
          me.hand = me.hand.filter(h => !back.includes(h.iid));
          me.deck.push(...ret); this.shuf(me.deck);
          await this.draw(p, ret.length);
          this.log(`${me.name} Reorgs ${ret.length} card(s).`);
        }
      }
      this.log(`${this.nameOf(this.first)} has initiative in round 1.`, 'event');
      while (this.winner == null) {
        await this.playRound();
        if (this.turn >= 200 && this.winner == null) {
          this.winner = this.P(0).solvency >= this.P(1).solvency ? 0 : 1; this.winReason = 'Round limit reached.'; this.phase = 'over';
        }
      }
      this.emit();
      return this.winner;
    }

    // Coin flip (heads = seat 0, tails = seat 1), then each player picks a different Title, winner first.
    async chooseTitles() {
      await this.anim({ type: 'coin', first: this.first });
      this.log(`Coin flip: ${this.first === 0 ? 'HEADS' : 'TAILS'}. ${this.nameOf(this.first)} goes first.`, 'event');
      this.phase = 'titles';
      const left = L.TITLES.slice();
      for (const p of [this.first, 1 - this.first]) {
        this.titlePicker = p; this.emit();
        let id = await this.ctrl[p].chooseOption(this, p, 'Choose your Title', left.map(t => ({ label: C(t).name, value: t })), false, { why: 'title', left: left.slice() });
        if (!left.includes(id)) id = left[0];
        left.splice(left.indexOf(id), 1);
        this.P(p).title = id;
        this.log(`${this.nameOf(p)} takes the Title ${C(id).name}.`, 'event');
        await this.anim({ type: 'title-picked', p, id });
      }
      this.titlePicker = null; this.phase = 'setup';
      this.emit();
    }

    async playRound() {
      this.turn++;
      this.initiative = (this.first + this.turn - 1) % 2;
      const ini = this.initiative, order = [ini, 1 - ini];
      this.phase = 'opening'; this.lost = {}; this.noMobile = false; this.freeWagers = false; this.actor = null;
      this.log(`━━ Round ${this.turn} · ${this.nameOf(ini)} has initiative ━━`, 'turn');
      if (this.turn > 1) await this.anim({ type: 'bell', bell: 'opening' });
      for (const p of order) { await this.openingFor(p); if (this.winner != null) return; }
      await this.sharedOpening();
      if (this.winner != null) return;
      await this.tradingFloor();
      if (this.winner != null) return;
      await this.closingBell();
    }

    async openingFor(p) {
      const me = this.P(p), op = 1 - p;
      // expirations
      const exp = [];
      this.colonies.forEach(c => { if (c.blockade === p) { exp.push(`Blockade on ${c.name}`); c.blockade = null; } if (c.zoning === p) { exp.push(`Zoning Law on ${c.name}`); c.zoning = null; } });
      if (me.smoke) exp.push('Smoke Screen');
      me.smoke = false;
      this.allUnits().forEach(u => { if (u.ocLev === p) { exp.push(`Overclock on ${C(u.id).name}`); u.ocLev = null; } });
      if (exp.length) { this.emit(); await this.anim({ type: 'step', text: `${me.name} · EXPIRED · ${exp.join(' · ')}` }); }
      // healing: damage wears off and Dunce ends
      const heals = this.unitsOf(p).filter(u => u.damage > 0 || u.dunced).map(u => ({ uid: u.uid, from: Math.max(0, this.grit(u) - u.damage), to: this.grit(u), dunced: u.dunced }));
      if (heals.length) await this.anim({ type: 'heal', p, heals, text: `${me.name} · UNITS RECOVER` });
      this.unitsOf(p).forEach(u => { u.damage = 0; u.dunced = false; u.killer = null; });
      this.emit();
      for (const u of this.unitsOf(p).filter(u => u.id === 'NE-02')) await this.destroy(u, 'Temp Worker shift ends');
      // refill
      const newMax = Math.min(10, me.maxF + 1);
      let nf = newMax + me.bank + me.savings;
      const extra = []; if (me.bank) extra.push(`${me.bank} banked`); if (me.savings) extra.push(`${me.savings} savings`);
      await this.anim({ type: 'refill', p, from: me.f, to: nf, text: `${me.name} · REFILL · ${nf} Ƒ` });
      me.maxF = newMax; me.f = nf; me.bank = 0; me.savings = 0;
      Object.assign(me, { hires: 0, hireLimit: 1, hireDiscount: 0, liquidated: false, loaded: false, rerollUsed: false, repairDrawUsed: false, passed: false });
      this.log(`Opening Bell: ${me.name} refills to ${me.f} Ƒ (max ${me.maxF}${extra.length ? ', ' + extra.join(', ') : ''}).`);
      for (const u of this.unitsOf(p).filter(u => u.id === 'NE-04')) {
        let pay = false;
        if (me.f >= 1) pay = await this.ctrl[p].chooseOption(this, p, 'Contract Soldier: pay 1 Ƒ to keep it?', [{ label: 'Pay 1 Ƒ', value: true }, { label: 'Let it go', value: false }], false, { why: 'upkeep' });
        if (pay) { me.f -= 1; this.log('Contract Soldier paid (1 Ƒ).'); } else await this.destroy(u, 'unpaid');
      }
      // dividends, one source at a time
      const src = [];
      this.unitsOf(p).forEach(u => { const d = this.dividendOf(u); if (d) src.push({ kind: 'unit', uid: u.uid, amt: d }); });
      me.holdings.forEach((h, i) => {
        if (h.id === 'GU-19') src.push({ kind: 'hold', i, amt: 2 });
        if (h.id === 'GU-20') src.push({ kind: 'hold', i, amt: 1 + (this.sectors.NRG > 0 ? 1 : 0) });
      });
      this.colonies.forEach(c => { if (c.conqueredBy === p) src.push({ kind: 'col', k: c.k, amt: 1 }); });
      this.colonies.forEach(c => { const inc = this.cm(c.k).inc; if (inc && inc.f && this.pct(c, p) >= 60) src.push({ kind: 'col', k: c.k, amt: inc.f }); });
      const div = src.reduce((t, x) => t + x.amt, 0);
      if (me.title === 'NE-19' && this.unitsOf(p).length >= 2) src.push({ kind: 'title', amt: 2 });
      const tot = src.reduce((t, x) => t + x.amt, 0);
      if (tot) await this.anim({ type: 'div', p, sources: src, from: me.f, to: me.f + tot, text: `${me.name} · DIVIDENDS · +${tot} Ƒ` });
      if (div > 0) {
        me.f += div; this.log(`Dividends: ${me.name} +${div} Ƒ.`, 'gain');
        const booth = this.hasProp(op, 'CO-20'); if (booth) this.gainF(op, booth, 'FRS Tax Booth');
      }
      if (me.title === 'NE-19' && this.unitsOf(p).length >= 2) { me.f += 2; this.log('Shareholder: +2 Ƒ.', 'gain'); }
      for (const c of this.colonies) {
        const inc = this.cm(c.k).inc; if (!inc || this.pct(c, p) < 60) continue;
        if (inc.solv) { await this.anim({ type: 'solv', p, amt: inc.solv, text: `${me.name} · ${c.name.toUpperCase()} · +${inc.solv} Solvency` }); this.gainSolv(p, inc.solv, c.name); }
        if (inc.draw) { await this.anim({ type: 'step', k: c.k, text: `${me.name} · ${c.name.toUpperCase()} · draw 1 extra card` }); await this.draw(p, inc.draw); }
      }
      const tow = this.hasProp(p, 'CO-19');
      if (tow) { await this.anim({ type: 'solv', p, amt: 2 * tow, text: `${me.name} · INSURANCE TOWER · +${2 * tow} Solvency` }); this.gainSolv(p, 2 * tow, 'Insurance Tower'); }
      this.emit();
      if (!(this.turn === 1 && p === this.first)) await this.draw(p, 1);
      while (me.hand.length > 7) {
        const opts = me.hand.map(h => h.iid);
        const iid = await this.ctrl[p].chooseHand(this, p, opts, 'Hand limit 7: discard a card.', false, { why: 'discard' });
        const i = me.hand.findIndex(h => h.iid === iid); const c = me.hand.splice(i >= 0 ? i : 0, 1)[0];
        this.discardCard(c, p); this.log(`${me.name} discards ${C(c.id).name} (hand limit).`);
      }
      for (const h of me.holdings.filter(h => h.id === 'NE-16')) {
        const roll = this.rint(6) + 1;
        await this.anim({ type: 'step', text: `${me.name} · SLOT MACHINE BANK · rolls ${roll}${roll === 6 ? ' · JACKPOT +6 Ƒ' : ''}` });
        this.log(`Slot Machine Bank: ${me.name} rolls ${roll}${roll === 6 ? ' — JACKPOT +6 Ƒ' : ''}.`, roll === 6 ? 'gain' : '');
        if (roll === 6) me.f += 6;
      }
    }

    async sharedOpening() {
      if (this.turn > 1 && this.floor.length) {
        await this.anim({ type: 'floorOut', iid: this.floor[0].iid, text: `THE FLOOR · ${C(this.floor[0].id).name} leaves` });
        const old = this.floor.shift(); this.marketDiscard.push({ iid: old.iid, id: old.id });
        this.log(`Floor: ${C(old.id).name} leaves the Floor.`);
      }
      const had = new Set(this.floor.map(f => f.iid));
      while (this.floor.length < 5 && (this.market.length || this.marketDiscard.length)) this.dealFloor();
      const fresh = this.floor.filter(f => !had.has(f.iid)).map(f => f.iid);
      this.emit();
      if (fresh.length) await this.anim({ type: 'floorIn', iids: fresh, text: `THE FLOOR · ${fresh.map(i => C(this.floor.find(f => f.iid === i).id).name).join(', ')} for hire` });
      let n = this.peekNews(); this.newsDeck.shift();
      this.log(`📰 BREAKING NEWS: ${n.name} — ${n.text}`, 'news');
      await this.anim({ type: 'news', id: n.id });
      for (const p of [this.initiative, 1 - this.initiative]) {
        const me = this.P(p);
        if (me.title === 'NE-20' && me.lobbyistUsed !== this.turn) {
          const re = await this.ctrl[p].chooseOption(this, p, `Lobbyist (once per round): bury "${n.name}", flip a new News card and draw 2?`, [{ label: 'Keep it', value: false }, { label: 'Bury & reflip', value: true }], false, { why: 'lobbyist', news: n });
          if (re) { me.lobbyistUsed = this.turn; await this.draw(p, 2); this.newsDiscard.push(n.id); n = this.peekNews(); this.newsDeck.shift(); this.log(`${me.name} lobbies — new News: ${n.name} — ${n.text}`, 'news'); await this.anim({ type: 'news', id: n.id }); break; }
        }
      }
      const shifts = n.shifts.map(x => x.slice());
      const chair = [this.initiative, 1 - this.initiative].find(p => this.has(p, 'NE-08'));
      if (chair != null && shifts.length < 8) {
        const s = await this.ctrl[chair].chooseSector(this, chair, `The Chairman: which sector does "${n.name}" (${SIGN(shifts[0][1])}) hit?`, false, { why: 'chairman', delta: shifts[0][1] });
        if (s && L.SECTORS.includes(s)) { shifts[0][0] = s; this.log(`The Chairman redirects the News to ${L.SECTOR_NAMES[s]}.`, 'event'); }
      }
      const ticks = shifts.map(([s, d]) => ({ s, from: this.sectors[s], to: clamp(this.sectors[s] + d, -3, 3) })).filter(t => t.from !== t.to);
      if (ticks.length) await this.anim({ type: 'ticks', ticks, text: `SECTOR INDEX · ${n.name}` });
      shifts.forEach(([s, d]) => this.shiftSector(s, d, n.name));
      if (n.special === 'noMobile') this.noMobile = true;
      if (n.special === 'freeWagers') this.freeWagers = true;
      this.currentNews = n.id; this.newsDiscard.push(n.id);
      this.players.forEach(x => (x.intel = null));
      if (n.special === 'audit') { await this.audit(this.initiative); await this.audit(1 - this.initiative); }
      this.emit();
    }

    async tradingFloor() {
      this.phase = 'trading';
      this.emit();
      await this.anim({ type: 'sweep', text: 'TRADING FLOOR' });
      let cur = this.initiative, passes = 0, fails = 0, guard = 0;
      this.players.forEach(x => (x.passed = false));
      while (passes < 2 && this.winner == null && guard++ < 300) {
        this.actor = cur; this.emit();
        const a = await this.ctrl[cur].takeAction(this, cur);
        if (!a || a.t === 'pass' || fails >= 20) {
          passes++; fails = 0; this.P(cur).passed = true;
          this.log(`${this.nameOf(cur)} passes.`, 'phase');
          cur = 1 - cur; continue;
        }
        const ok = await this.doAction(cur, a);
        this.actions++;
        if (this.winner != null) break;
        if (!ok) { fails++; continue; }
        fails = 0;
        if (a.t === 'close') continue; // free: same player acts again
        passes = 0; this.P(cur).passed = false;
        cur = 1 - cur;
      }
      this.actor = null;
    }

    async doAction(p, a) {
      if (!a || typeof a !== 'object') return false;
      switch (a.t) {
        case 'play': return this.play(p, a.src === 'floor' ? 'floor' : 'hand', a.ref);
        case 'redeploy': return this.redeploy(p, a.uid);
        case 'open': return this.openPosition(p, a.s, a.d, a.l);
        case 'close': return this.closePosition(p, a.id);
        case 'liq': return this.liquidateCard(p, a.iid);
        default: return false;
      }
    }

    async closingBell() {
      this.phase = 'closing'; this.actor = null;
      this.log('🔔 Closing Bell.', 'phase');
      this.emit();
      await this.anim({ type: 'bell', bell: 'closing' });
      // 1. Clash — planned for every Colony first so damage is simultaneous, then shown one Colony at a time
      const clashes = [];
      for (const c of this.colonies) {
        if (!c.units[0].length || !c.units[1].length) continue;
        if (c.noDamage) { clashes.push({ c, noDamage: true }); continue; }
        const hits = [];
        for (const side of [0, 1]) this.planClash(c.units[side], c.units[1 - side], hits);
        clashes.push({ c, hits, pw: [this.sidePower(c, 0), this.sidePower(c, 1)] });
      }
      for (const x of clashes) {
        if (x.noDamage) { this.log(`${x.c.name}: Emergency Powers — no damage.`); await this.anim({ type: 'step', k: x.c.k, text: `${x.c.name} · Emergency Powers · no damage` }); continue; }
        const dmg = x.hits.map(h => ({ uid: h.t.uid, a: this.damage(h.t, h.amt, h.src) }));
        this.log(`⚔ Clash at ${x.c.name}: ${x.pw[0]} vs ${x.pw[1]} Power.`, 'clash');
        this.emit();
        await this.anim({ type: 'clash', k: x.c.k, dmg, text: `CLASH · ${x.c.name} · ${x.pw[0]} vs ${x.pw[1]}` });
      }
      await this.checkDeaths();
      // 2. Overtime and Combat Stims
      const burns = [];
      for (const u of this.allUnits()) {
        if (this.hasKw(u, 'Overtime')) burns.push({ uid: u.uid, a: this.damage(u, 2, null) });
        const st = u.gear.filter(g => g.id === 'MR-16').length; if (st) burns.push({ uid: u.uid, a: this.damage(u, st, null) });
      }
      if (burns.length) { this.emit(); await this.anim({ type: 'clash', dmg: burns, text: 'OVERTIME · units burn out' }); }
      for (const c of this.colonies) {
        const b = this.cm(c.k).burn; if (!b) continue;
        const us = c.units[0].concat(c.units[1]); if (!us.length) continue;
        const dmg = us.map(u => ({ uid: u.uid, a: this.damage(u, b, null) }));
        this.log(`${c.name}: every unit takes ${b} damage.`, 'event');
        this.emit(); await this.anim({ type: 'clash', k: c.k, dmg, text: `${c.name.toUpperCase()} · every unit takes ${b} damage`, nobump: true });
      }
      await this.checkDeaths();
      if (this.winner != null) return;
      // 3. Raids: every unopposed, un-Dunced unit hits the other side's Solvency, one at a time
      for (const p of [this.initiative, 1 - this.initiative]) {
        for (const c of this.colonies) {
          const rm = this.cm(c.k);
          if (c.noDamage || c.units[1 - p].length || rm.noRaid) continue;
          for (const u of c.units[p].slice()) {
            if (u.dunced) continue;
            const dmg = (u.id === 'MR-11' ? 2 : 1) + (rm.raid || 0);
            await this.anim({ type: 'raid', p, uid: u.uid, k: c.k, dmg, text: `RAID · ${C(u.id).name} hits ${this.nameOf(1 - p)} for ${dmg}` });
            await this.loseSolv(1 - p, dmg, `Raid by ${C(u.id).name} at ${c.name}`);
            const em = this.hasKw(u, 'Embezzle'); if (em) this.gainF(p, em, 'Embezzle');
            if (this.winner != null) return;
          }
        }
      }
      // 4. Control
      for (const c of this.colonies) {
        const diff = this.sidePower(c, 0) - this.sidePower(c, 1);
        if (!diff) continue;
        const before = c.marker; c.marker = clamp(c.marker + this.ctrlStep(c) * diff, 0, 100);
        if (c.marker === before) continue;
        const lead = diff > 0 ? 0 : 1;
        this.log(`${c.name}: control ${this.pct(c, 0)}% ${this.nameOf(0)} / ${this.pct(c, 1)}% ${this.nameOf(1)}.`, 'control');
        this.emit();
        await this.anim({ type: 'control', k: c.k, before, after: c.marker, text: `CONTROL · ${c.name} · ${this.nameOf(lead)} pushes to ${this.pct(c, lead)}%` });
      }
      // 5. Conquest: 90%+ at two consecutive Closing Bells
      for (const c of this.colonies) for (const p of [this.initiative, 1 - this.initiative]) {
        if (this.pct(c, p) >= L.CONQUER_PCT) c.streak[p]++; else c.streak[p] = 0;
        const blocked = (c.blockade != null && c.blockade !== p) || c.units[1 - p].some(u => u.id === 'CO-11');
        if (c.streak[p] >= 2 && c.conqueredBy == null && !blocked) {
          c.conqueredBy = p; this.log(`🏴 ${this.nameOf(p)} CONQUERS ${c.name}! (Dividend 1 for the rest of the match)`, 'win');
          this.emit();
          await this.anim({ type: 'conquer', k: c.k, p, text: `${this.nameOf(p)} CONQUERS ${c.name}` });
        }
      }
      this.checkWin(); if (this.winner != null) return;
      for (const p of [0, 1]) {
        const dir = this.has(p, 'CO-12');
        if (dir) {
          const cs = this.colonies.filter(c => this.pct(c, p) >= 60);
          const n = cs.length * dir;
          if (n) { await this.anim({ type: 'div', p, sources: cs.map(c => ({ kind: 'col', k: c.k, amt: dir })), text: `${this.nameOf(p)} · DIRECTOR OF THE FRS · +${n} Ƒ` }); this.gainF(p, n, 'Director of the FRS'); }
        }
      }
      const counts = {};
      this.allUnits().forEach(u => { const s = C(u.id).sector; if (s) counts[s] = (counts[s] || 0) + 1; });
      const moves = [], why = [];
      L.SECTORS.forEach(s => {
        if ((counts[s] || 0) >= 3) { moves.push([s, 1, 'hype']); why.push(`${s} +1 hype`); }
        if ((this.lost[s] || 0) >= 2) { moves.push([s, -1, 'crash']); why.push(`${s} −1 crash`); }
      });
      this.pendingDrops.filter(d => d.turn === this.turn).forEach(d => { moves.push([d.sector, d.delta, 'Pump and Dump']); why.push(`${d.sector} ${d.delta} dump`); });
      if (moves.length) {
        const sim = Object.assign({}, this.sectors), ticks = [];
        moves.forEach(([s, d]) => { const f = sim[s]; sim[s] = clamp(f + d, -3, 3); if (sim[s] !== f) ticks.push({ s, from: f, to: sim[s] }); });
        if (ticks.length) await this.anim({ type: 'ticks', ticks, text: `MARKET · ${why.join(' · ')}` });
        moves.forEach(([s, d, w]) => this.shiftSector(s, d, w));
      }
      this.pendingDrops = this.pendingDrops.filter(d => d.turn !== this.turn);
      for (const q of [this.initiative, 1 - this.initiative]) {
        for (const pos of this.P(q).positions.slice()) {
          if (-this.ticks(pos) >= 4 - pos.lev) {
            await this.anim({ type: 'step', text: `MARGIN CALL · ${this.nameOf(q)} · ${pos.dir === 'L' ? 'LONG' : 'SHORT'} ${pos.sector} x${pos.lev}` });
            await this.marginCall(q, pos);
          }
          if (this.winner != null) return;
        }
      }
      for (const u of this.allUnits()) {
        u.tempP = 0;
        if (u.borrowedFrom != null && u.borrowedFrom !== u.owner) {
          const back = u.borrowedFrom; this.removeFromBoard(u); u.owner = back; u.borrowedFrom = null;
          let k = u.col; if (this.colonies[k].units[back].length >= 4) { const alt = this.colonies.find(c => c.units[back].length < 4); k = alt ? alt.k : k; }
          u.col = k; this.colonies[k].units[back].push(u);
          this.log(`${C(u.id).name} returns to ${this.nameOf(back)}.`, 'event');
          this.emit(); await this.anim({ type: 'step', k, text: `${C(u.id).name} returns to ${this.nameOf(back)}` });
        }
      }
      this.colonies.forEach(c => (c.noDamage = false));
      const banks = this.players.map(me => Math.min(2, me.f));
      await this.anim({ type: 'bank', banks, from: this.players.map(me => me.f), text: `BANK · ${this.nameOf(0)} keeps ${banks[0]} Ƒ · ${this.nameOf(1)} keeps ${banks[1]} Ƒ · the rest is lost` });
      this.players.forEach(me => { me.bank = Math.min(2, me.f); me.f = 0; });
      this.phase = 'end';
      this.emit();
    }

    planClash(att, def, hits) {
      const planned = new Map();
      const order = att.map(u => ({ u, pw: this.power(u) })).filter(x => x.pw > 0).sort((a, b) => b.pw - a.pw || a.u.uid - b.u.uid);
      for (const { u, pw } of order) {
        const ign = C(u.id).kw['Ignores Armor'];
        const left = t => this.hpLeft(t) - (planned.get(t) || 0);
        const cand = def.filter(t => left(t) > 0);
        if (!cand.length) break;
        const eff = t => pw - (ign ? 0 : this.armor(t));
        const killable = cand.filter(t => eff(t) > 0 && eff(t) >= left(t));
        let t;
        if (killable.length) t = killable.slice().sort((a, b) => (C(b.id).cost + this.power(b)) - (C(a.id).cost + this.power(a)) || a.uid - b.uid)[0];
        else t = cand.filter(x => eff(x) > 0).sort((a, b) => left(a) - left(b) || a.uid - b.uid)[0] || cand[0];
        planned.set(t, (planned.get(t) || 0) + Math.max(0, eff(t)));
        hits.push({ src: u, t, amt: pw });
      }
    }
    hpLeft(u) { return this.isLev(u) ? 1 : this.grit(u) - u.damage; }

    /* ---- Trading Floor actions ---- */
    msg(p, text) { this.log(text, 'warn'); return false; }
    canAct(p) { return this.winner == null && this.phase === 'trading' && this.actor === p; }

    playCheck(p, src, ref) {
      if (!this.canAct(p)) return false;
      const me = this.P(p);
      let card, fc = null;
      if (src === 'hand') { const h = me.hand.find(x => x.iid === ref); if (!h) return false; card = C(h.id); }
      else { fc = this.floor.find(x => x.iid === ref); if (!fc) return false; card = C(fc.id); if (this.canHire(p) !== true) return false; }
      if (card.type === 'Title') return false;
      const cost = this.cost(p, card, src === 'hand' ? 'hand' : 'hire', fc);
      if (card.type === 'Asset') return this.colonies.some(c => this.canEnter(p, c.k, this.cardMobile(p, card)) && me.f >= this.deployCost(p, card, c.k, cost));
      if (me.f < cost) return false;
      if (card.type === 'Gear') return this.unitsOf(p).some(u => this.canAttach(u, card));
      if (card.type === 'Property') return me.holdings.length < 3;
      if (card.type === 'Contract') { const fx = FX[card.id]; return !fx || !fx.can || fx.can(this, p, cost); }
      return false;
    }

    async play(p, src, ref) {
      if (!this.canAct(p)) return false;
      const me = this.P(p), ct = this.ctrl[p];
      let ci, card, fc = null;
      if (src === 'hand') { ci = me.hand.find(x => x.iid === ref); if (!ci) return false; card = C(ci.id); if (card.type === 'Title') return false; }
      else {
        fc = this.floor.find(x => x.iid === ref); if (!fc) return false; ci = fc; card = C(fc.id);
        const ok = this.canHire(p); if (ok !== true) return this.msg(p, ok);
      }
      const via = src === 'hand' ? 'hand' : 'hire';
      let cost = this.cost(p, card, via, fc);
      if (card.id !== 'SY-19' && card.type !== 'Asset' && me.f < cost) return this.msg(p, `Not enough Ƒ for ${card.name} (${cost}).`);
      let t = {};
      if (card.type === 'Asset') {
        const mob = this.cardMobile(p, card);
        const opts = this.colonies.filter(c => this.canEnter(p, c.k, mob) && me.f >= this.deployCost(p, card, c.k, cost)).map(c => c.k);
        if (!opts.length) return this.msg(p, 'No Colony you can afford has room (unit limits, Blockades, Riot Drones).');
        const k = await ct.chooseColony(this, p, opts, `Deploy ${card.name} to which Colony?`, true, { why: 'deploy', card });
        if (k == null || !opts.includes(k)) return false; t.col = k;
        cost = this.deployCost(p, card, k, cost);
      } else if (card.type === 'Gear') {
        const opts = this.unitsOf(p).filter(u => this.canAttach(u, card)).map(u => u.uid);
        if (!opts.length) return this.msg(p, `No unit with a free ${card.slot} slot.`);
        const uid = await ct.chooseUnit(this, p, opts, `Attach ${card.name} to which unit?`, true, { why: 'gear', card });
        if (uid == null || !opts.includes(uid)) return false; t.unit = this.unit(uid);
      } else if (card.type === 'Property') {
        if (me.holdings.length >= 3) return this.msg(p, 'Holdings are full (max 3).');
      } else if (card.type === 'Contract') {
        const fx = FX[card.id];
        if (fx.can && !fx.can(this, p, cost)) return this.msg(p, `${card.name}: no legal target.`);
        if (fx.tgt) { t = await fx.tgt(this, p, card); if (t == null) return false; }
        if (card.id === 'SY-19') cost += C(t.unit.id).cost;
      }
      if (me.f < cost) return this.msg(p, `Not enough Ƒ for ${card.name} (${cost}).`);
      const dest = card.type === 'Asset' ? { kind: 'col', k: t.col } : card.type === 'Gear' ? { kind: 'unit', uid: t.unit.uid } : card.type === 'Property' ? { kind: 'hold' } : { kind: 'center' };
      await this.anim({ type: 'play', p, id: card.id, src, ref, dest });
      me.f -= cost;
      if (src === 'hand') me.hand = me.hand.filter(x => x !== ci);
      else {
        this.floor = this.floor.filter(x => x !== fc); me.hires++; this.anyHire = true;
        const mp = this.has(p, 'GU-11'); if (mp) this.gainF(p, 2 * mp, 'Merchant Prince');
        this.dealFloor();
      }
      if (card.type !== 'Asset' && card.type !== 'Gear') this.log(`${me.name} ${src === 'hand' ? 'plays' : 'hires'} ${card.name} (${cost} Ƒ).`, 'play');
      if (card.type === 'Asset') await this.enterPlay(p, ci, t.col, src !== 'hand');
      else if (card.type === 'Gear') await this.attach(p, t.unit, ci);
      else if (card.type === 'Property') me.holdings.push({ iid: ci.iid, id: ci.id });
      else if (card.type === 'Contract') { await FX[card.id].fx(this, p, t, card); this.discardCard(ci, p); }
      await this.checkDeaths();
      this.checkWin(); this.emit();
      return true;
    }
    redeployCost(u) { return this.hasKw(u, 'Mobile') ? 0 : 1; }
    async redeploy(p, uid) {
      if (!this.canAct(p)) return false;
      const u = this.unit(uid); if (!u || u.owner !== p) return false;
      const me = this.P(p);
      const mob = !!this.hasKw(u, 'Mobile'), cost = mob ? 0 : 1;
      if (me.f < cost) return this.msg(p, 'Redeploy costs 1 Ƒ.');
      const opts = this.colonies.filter(c => c.k !== u.col && this.canEnter(p, c.k, mob)).map(c => c.k);
      if (!opts.length) return this.msg(p, 'No Colony to move to.');
      const k = await this.ctrl[p].chooseColony(this, p, opts, `Redeploy ${C(u.id).name} to? (${cost ? '1 Ƒ' : 'free: Mobile'})`, true, { why: 'redeploy', unit: u });
      if (k == null || !opts.includes(k)) return false;
      me.f -= cost; this.moveUnit(u, k);
      this.log(`${me.name} redeploys ${C(u.id).name} to ${this.colonies[k].name}${cost ? '' : ' (Mobile)'}.`);
      this.emit(); return true;
    }
    liquidateCard(p, iid) {
      const me = this.P(p);
      if (!this.canAct(p)) return false;
      if (me.liquidated) return this.msg(p, 'You can Liquidate only 1 card per round.');
      const i = me.hand.findIndex(h => h.iid === iid); if (i < 0) return false;
      const c = me.hand.splice(i, 1)[0]; this.discardCard(c, p);
      me.liquidated = true; me.f += 1;
      this.log(`${me.name} Liquidates ${C(c.id).name} from hand: +1 Ƒ.`, 'gain');
      this.emit(); return true;
    }
  }
  L.Game = Game;

  /* =============== Card effects =============== */
  const anyUnit = (g, p, extra) => u => g.targetable(u, p, true) && (!extra || extra(u));
  const enemyUnit = (g, p, extra) => u => u.owner !== p && g.targetable(u, p, true) && (!extra || extra(u));
  const friendly = (g, p, extra) => u => u.owner === p && (!extra || extra(u));
  const unitTgt = (filterMaker, prompt, why) => ({
    can: (g, p) => g.allUnits().some(filterMaker(g, p)),
    tgt: async (g, p, card) => { const u = await g.pickUnit(p, filterMaker(g, p), prompt(card), true, { why }); return u && filterMaker(g, p)(u) ? { unit: u } : null; }
  });
  const colTgt = (prompt, why) => ({
    tgt: async (g, p, card) => { const k = await g.ctrl[p].chooseColony(g, p, g.colonies.map(c => c.k), prompt(card), true, { why }); return k == null || !g.colonies[k] ? null : { col: k }; }
  });
  const secTgt = (prompt, why) => ({
    tgt: async (g, p, card) => { const s = await g.ctrl[p].chooseSector(g, p, prompt(card), true, { why }); return s == null || !L.SECTORS.includes(s) ? null : { sector: s }; }
  });

  const FX = L.FX = {
    'CO-02': { onPlay: (g, p) => g.gainSolv(p, 2, 'Claims Processor') },
    'CO-05': {
      onPlay: async (g, p) => {
        if (g.lastAudit && g.lastAudit.type === 'Contract') {
          const u = await g.pickUnit(p, enemyUnit(g, p), 'Fraud Investigator: Dunce a target enemy unit.', false, { why: 'harm' });
          if (u && g.dunce(u)) g.log(`${C(u.id).name} is Dunced.`, 'event');
        }
      }
    },
    'CO-15': { fx: async (g, p) => { g.gainSolv(p, 4, 'Reinsurance'); await g.draw(p, 1); } },
    'CO-16': Object.assign(colTgt(() => 'Blockade which Colony?', 'blockade'), { fx: (g, p, t) => { const c = g.colonies[t.col]; c.blockade = p; c.streak[1 - p] = 0; g.log(`${c.name} is under Blockade. ${g.nameOf(1 - p)}'s conquest streak there resets.`, 'event'); } }),
    'CO-17': Object.assign(colTgt(() => 'Emergency Powers: which Colony?', 'protect'), { fx: (g, p, t) => { g.colonies[t.col].noDamage = true; g.log(`Emergency Powers at ${g.colonies[t.col].name}.`, 'event'); } }),
    'CO-18': Object.assign(colTgt(() => 'Zoning Law: which Colony?', 'zoning'), {
      fx: async (g, p, t) => {
        const c = g.colonies[t.col]; c.zoning = p; g.log(`Zoning Law at ${c.name}: max 2 units per player.`, 'event');
        for (const q of [p, 1 - p]) while (c.units[q].length > 2) {
          const uid = await g.ctrl[q].chooseUnit(g, q, c.units[q].map(u => u.uid), `Zoning Law: return a unit from ${c.name} to hand.`, false, { why: 'sacrifice' });
          g.recall(c.units[q].find(u => u.uid === uid) || c.units[q][0]);
        }
      }
    }),
    'SY-07': {
      onPlay: async (g, p) => {
        if (g.P(p).positions.length >= g.maxPositions(p)) return g.log('Short Seller: no free Position slot.');
        const s = await g.ctrl[p].chooseSector(g, p, 'Short Seller: open a free SHORT on which sector?', false, { why: 'short' });
        const lev = await g.ctrl[p].chooseOption(g, p, 'Leverage?', [{ label: 'x1', value: 1 }, { label: 'x2', value: 2 }, { label: 'x3', value: 3 }], false, { why: 'lev' });
        await g.openPosition(p, L.SECTORS.includes(s) ? s : 'FIN', 'S', lev || 1, true);
      }
    },
    'SY-09': {
      onPlay: async (g, p, self) => {
        const u = await g.pickUnit(p, x => x.owner !== p && g.grit(x) <= 3, 'Hitman: destroy target enemy unit with Grit 3 or less.', false, { why: 'kill' });
        if (u) { u.killer = self; await g.destroy(u, 'Hitman'); }
      }
    },
    'SY-12': Object.assign(secTgt(() => 'Insider Dump: lower which sector?', 'lower'), {
      fx: (g, p, t) => { g.shiftSector(t.sector, -1, 'Insider Dump'); if (g.P(p).positions.some(x => x.sector === t.sector && x.dir === 'S')) g.gainF(p, 2, 'Insider Dump'); return g.draw(p, 1); }
    }),
    'SY-13': {
      fx: async (g, p) => {
        const o = g.P(1 - p);
        let pay = false;
        if (o.f >= 2) pay = await g.ctrl[1 - p].chooseOption(g, 1 - p, `Extortion: pay ${g.nameOf(p)} 2 Ƒ, or let them Dunce one of your units?`, [{ label: 'Pay 2 Ƒ', value: true }, { label: 'Refuse', value: false }], false, { why: 'extortion' });
        if (pay) { o.f -= 2; g.gainF(p, 2, 'Extortion'); }
        else { const u = await g.pickUnit(p, enemyUnit(g, p), 'Extortion: Dunce a unit of your choice.', false, { why: 'harm' }); if (u && g.dunce(u)) g.log(`${C(u.id).name} is Dunced.`, 'event'); }
      }
    },
    'SY-14': Object.assign(unitTgt(enemyUnit, () => 'Frame Job: target enemy unit.', 'harm'), {
      fx: async (g, p, t) => {
        g.dunce(t.unit); g.log(`${C(t.unit.id).name} is framed and Dunced.`, 'event');
        const opts = g.colonies.filter(c => c.k !== t.unit.col && c.units[t.unit.owner].length < 4).map(c => c.k);
        if (opts.length) { const k = await g.ctrl[p].chooseColony(g, p, opts, 'Frame Job: Redeploy it to which Colony?', false, { why: 'dump' }); g.moveUnit(t.unit, opts.includes(k) ? k : opts[0]); }
      }
    }),
    'SY-15': Object.assign(secTgt(() => 'Pump and Dump: which sector?', 'raise'), {
      fx: (g, p, t) => { g.shiftSector(t.sector, 2, 'Pump'); g.pendingDrops.push({ sector: t.sector, delta: -3, turn: g.turn }); }
    }),
    'SY-16': Object.assign(unitTgt((g, p) => anyUnit(g, p, u => g.sectorMod(C(u.id).sector) <= -1), () => 'Margin Call: destroy a unit whose sector is −1 or lower.', 'kill'), {
      fx: async (g, p, t) => g.destroy(t.unit, 'Margin Call')
    }),
    'SY-17': Object.assign(unitTgt(anyUnit, () => 'Kneecapping: deal 3 damage to a target unit.', 'harm'), {
      fx: (g, p, t) => { const d = g.damage(t.unit, 3, null); g.log(`Kneecapping deals ${d} to ${C(t.unit.id).name}.`, 'event'); }
    }),
    'SY-18': Object.assign(secTgt(() => 'Short Squeeze: raise which sector?', 'squeeze'), {
      fx: async (g, p, t) => {
        g.shiftSector(t.sector, 1, 'Short Squeeze');
        for (const q of [1 - p, p]) for (const pos of g.P(q).positions.filter(x => x.sector === t.sector && x.dir === 'S')) await g.marginCall(q, pos);
      }
    }),
    'SY-19': {
      can: (g, p, base) => g.unitsOf(1 - p).some(u => g.targetable(u, p, true) && C(u.id).cost <= 4 && g.P(p).f >= (base || 3) + C(u.id).cost),
      tgt: async (g, p, card) => {
        const base = g.cost(p, card, 'hand');
        const f = enemyUnit(g, p, x => C(x.id).cost <= 4 && g.P(p).f >= base + C(x.id).cost);
        const u = await g.pickUnit(p, f, 'Hostile Takeover: take which enemy unit with cost 4 or less? (its cost +3)', true, { why: 'steal' });
        return u && f(u) ? { unit: u } : null;
      },
      fx: async (g, p, t) => {
        const u = t.unit; let k = u.col;
        if (g.colonies[k].units[p].length >= 4) { const alt = g.colonies.find(c => c.units[p].length < 4); if (!alt) return g.log('No room for the acquired unit.'); k = alt.k; }
        g.removeFromBoard(u); u.owner = p; u.borrowedFrom = null; u.col = k; g.colonies[k].units[p].push(u);
        g.log(`HOSTILE TAKEOVER: ${g.nameOf(p)} now owns ${C(u.id).name}.`, 'event');
      }
    },
    'VO-05': {
      onPlay: async (g, p, self) => {
        const me = g.P(p);
        const opts = me.hand.filter(h => C(h.id).kw.Chrome && g.canAttach(self, C(h.id))).map(h => h.iid);
        if (!opts.length) return;
        const iid = await g.ctrl[p].chooseHand(g, p, opts, 'Black-Market Surgeon: attach a Chrome Gear for free?', true, { why: 'gear-free' });
        if (iid == null || !opts.includes(iid)) return;
        const gi = me.hand.find(h => h.iid === iid); me.hand = me.hand.filter(h => h !== gi);
        await g.attach(p, self, gi, true);
      }
    },
    'VO-11': {
      onPlay: async (g, p, self) => {
        const u = await g.pickUnit(p, x => x !== self && (x.owner === p || !g.offBooks(x)), 'Wormhole Pilot: Recall a target unit (or skip).', true, { why: 'recall' });
        if (u && u !== self) g.recall(u);
      }
    },
    'VO-16': Object.assign(unitTgt(anyUnit, () => 'Firmware Update: +2/+0 to which unit?', 'buff'), { fx: (g, p, t) => { t.unit.tempP += 2; g.log(`${C(t.unit.id).name} +2 Power this round.`, 'event'); } }),
    'VO-17': { fx: async (g, p) => { g.insider(p); await g.draw(p, 1); } },
    'VO-18': Object.assign(unitTgt(anyUnit, () => 'Overclock: give which unit Leverage?', 'buff'), { fx: (g, p, t) => { t.unit.ocLev = p; g.log(`${C(t.unit.id).name} is Overclocked (Leverage).`, 'event'); } }),
    'VO-19': { fx: async (g, p) => { await g.audit(p); g.insider(p); await g.draw(p, 1); } },
    'VO-20': { fx: (g) => { g.allUnits().filter(u => C(u.id).sector === 'TEC').forEach(u => g.dunce(u)); g.log('EMP Burst: all Tech units are Dunced.', 'event'); } },
    'GU-08': {
      onPlay: async (g, p) => {
        for (let i = 0; i < 2; i++) {
          const opts = g.unitsOf(p).filter(u => g.colonies.some(c => c.k !== u.col && g.canEnter(p, c.k, false))).map(u => u.uid);
          if (!opts.length) return;
          const uid = await g.ctrl[p].chooseUnit(g, p, opts, `Cargo Pilot: move a unit for free (${i + 1}/2) or skip.`, true, { why: 'cargo' });
          if (uid == null || !opts.includes(uid)) return;
          const u = g.unit(uid);
          const ks = g.colonies.filter(c => c.k !== u.col && g.canEnter(p, c.k, false)).map(c => c.k);
          const k = await g.ctrl[p].chooseColony(g, p, ks, `Move ${C(u.id).name} to?`, true, { why: 'redeploy', unit: u });
          if (k == null || !ks.includes(k)) return;
          g.moveUnit(u, k); g.log(`Cargo Pilot moves ${C(u.id).name} to ${g.colonies[k].name}.`);
        }
      }
    },
    'GU-10': {
      onPlay: async (g, p) => {
        const en = g.unitsOf(1 - p); if (!en.length) return;
        const min = Math.min(...en.map(u => C(u.id).cost));
        const u = g.shuf(en.filter(x => C(x.id).cost === min))[0];
        let k = u.col;
        if (g.colonies[k].units[p].length >= 4) { const alt = g.colonies.find(c => c.units[p].length < 4); if (!alt) return; k = alt.k; }
        g.removeFromBoard(u); u.borrowedFrom = u.owner; u.owner = p; u.col = k; g.colonies[k].units[p].push(u);
        g.log(`VP of Acquisitions takes ${C(u.id).name} until Closing Bell.`, 'event');
      }
    },
    'GU-16': { fx: (g, p) => { const me = g.P(p); me.hireLimit += 1; g.log('Bulk Order: +1 Hire this round.'); } },
    'GU-17': { fx: (g, p) => g.gainF(p, Math.min(2, g.colonies.filter(c => c.units[p].length).length), 'Supply Chain') },
    'GU-18': Object.assign(colTgt(() => 'Work Stoppage: Dunce all enemy units in which Colony?', 'stoppage'), {
      fx: (g, p, t) => { const c = g.colonies[t.col]; c.units[1 - p].forEach(u => g.dunce(u)); g.log(`Work Stoppage at ${c.name}.`, 'event'); }
    }),
    'NE-03': { onPlay: async (g, p) => { const r = await g.wager(p, 2, 'Floor Croupier'); if (!r) return; if (r.win) g.gainF(p, r.half ? 2 : 4, 'Croupier pays out'); else if (!r.half) { g.P(p).f += 1; g.log('Floor Croupier: 1 Ƒ of the stake comes back.'); } } },
    'NE-05': { onPlay: async (g, p, self) => { const r = await g.wager(p, 2, 'Pit Boss'); if (!r) return; if (r.win) await g.draw(p, r.half ? 1 : 2); } },
    'NE-11': { fx: (g, p) => { g.P(p).loaded = true; } },
    'NE-12': { can: (g, p, cost) => g.freeWagers || g.P(p).f >= cost + 2, fx: async (g, p) => { const r = await g.wager(p, 2, 'Double or Nothing'); if (r && r.win) g.gainF(p, r.half ? 2 : 5, 'Double or Nothing'); } },
    'NE-13': Object.assign(unitTgt(anyUnit, () => 'Hush Money: Dunce which unit?', 'harm'), { fx: (g, p, t) => { if (g.dunce(t.unit)) g.log(`${C(t.unit.id).name} is Dunced.`, 'event'); else g.log('It can\'t be Dunced.'); } }),
    'NE-14': {
      fx: async (g, p) => {
        const h = g.P(1 - p).hand; const n = h.filter(c => C(c.id).type === 'Contract').length;
        g.log(`Audit: ${g.nameOf(1 - p)}'s hand is revealed (${n} Contract${n === 1 ? '' : 's'}).`, 'info');
        if (!g.sim) await g.ctrl[p].reveal(g, p, 'Audit — full hand', h.map(c => c.id));
        g.gainF(p, n, 'Audit');
      }
    },
    'NE-15': {
      can: (g, p, cost) => g.P(p).f - cost >= 3,
      fx: async (g, p) => {
        const stake = g.P(p).f; const r = await g.wager(p, stake, 'All In'); if (!r) return;
        if (r.win) { g.gainF(p, r.half ? stake : stake * 2, 'All In'); await g.draw(p, 2); }
      }
    },
    'MR-02': { onPlay: (g, p, self) => { g.colonies[self.col].units[p].forEach(u => (u.damage = 0)); g.log('Mercenary Medic patches up the squad.'); } },
    'MR-12': { onPlay: async (g, p) => { const t = await g.pickSectorDir(p, 'Stock Analyst: move which sector?', false); if (t && L.SECTORS.includes(t.sector)) g.shiftSector(t.sector, t.d === -1 ? -1 : 1, 'Stock Analyst'); } },
    'MR-19': { fx: (g, p) => g.draw(p, 1) },
    'MR-20': Object.assign(unitTgt(friendly, () => 'Emergency Extraction: Recall which of your units?', 'save'), { fx: (g, p, t) => { g.recall(t.unit); } }),
    'MR-21': { fx: (g, p) => { g.P(p).smoke = true; g.log('Smoke Screen: your units can\'t be targeted by enemy Contracts.', 'event'); } },
    'MR-22': Object.assign(unitTgt(anyUnit, () => 'Sabotage: Dunce + 2 damage to which unit?', 'harm'), { fx: (g, p, t) => { g.dunce(t.unit); g.damage(t.unit, 2, null); g.log(`${C(t.unit.id).name} is sabotaged.`, 'event'); } }),
    'MR-23': Object.assign(unitTgt((g, p) => anyUnit(g, p, u => C(u.id).cost <= 3), () => 'Contract Kill: destroy a unit with cost 3 or less.', 'kill'), { fx: (g, p, t) => g.destroy(t.unit, 'Contract Kill') }),
    'MR-24': {
      tgt: async (g, p) => { const t = await g.pickSectorDir(p, 'Market Rumor: move which sector?', true); return t && L.SECTORS.includes(t.sector) ? t : null; },
      fx: (g, p, t) => { g.shiftSector(t.sector, t.d === -1 ? -1 : 1, 'Market Rumor'); g.insider(p); }
    },
    'MR-25': { fx: (g, p) => g.draw(p, 2) },
    'MR-26': Object.assign(unitTgt(friendly, () => 'Golden Parachute: destroy which of your units?', 'parachute'), {
      fx: async (g, p, t) => { const c = C(t.unit.id).cost; await g.destroy(t.unit, 'Golden Parachute'); g.gainF(p, c + 1, 'Golden Parachute'); await g.draw(p, 1); }
    }),
    'MR-27': Object.assign(colTgt(() => 'Scorched Earth: destroy everything in which Colony?', 'scorch'), {
      fx: async (g, p, t) => { const c = g.colonies[t.col]; for (const u of c.units[0].concat(c.units[1])) await g.destroy(u, 'Scorched Earth'); c.marker = 50; c.streak = [0, 0]; g.log(`${c.name} burns. Control resets to 50%.`, 'event'); }
    })
  };
})(window.LIQ = window.LIQ || {});
