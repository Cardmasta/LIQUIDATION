/* LIQUIDATION — online play over the artifact "room" capability (lockstep).
 * Both browsers run the same seeded Game. Each player's decisions (actions and choices) are numbered,
 * broadcast as tiny messages, and replayed by the other browser in the same order, so the two games stay
 * identical. Messages can drop, so each side sends a heartbeat saying how many of the other side's decisions
 * it has; the other side re-sends what's missing. The match is saved in localStorage so a reload can resume.
 */
(function (L) {
  'use strict';
  const KEY = 'liquidation-online-v1';
  const Net = L.Net = {
    room: null, r: null, seat: null, code: null, setup: null, started: false,
    logs: [[], []], waiters: [[], []], peerHere: false, onChange: null, onStart: null, hb: null, startTimer: null, heardGuest: false, me: null
  };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ code: Net.code, seat: Net.seat, setup: Net.setup, mine: Net.logs[Net.seat].map(x => x.v), me: Net.me })); } catch (e) { } };
  Net.saved = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } };
  Net.clearSaved = () => { try { localStorage.removeItem(KEY); } catch (e) { } };
  const changed = () => { if (Net.onChange) Net.onChange(); };

  /* Two transports, same interface (join → emit/on/presence/onPeers/leave):
   *   'claude' — the claude.ai artifact's live room (players need claude.ai access to the artifact)
   *   'p2p'    — direct browser-to-browser WebRTC via PeerJS, for the game hosted on any normal website.
   *              Guests need no account: the host's join code becomes the host's peer id. */
  Net.init = async function () {
    if (window.claude && typeof window.claude.use === 'function') {
      try { Net.room = await window.claude.use('room'); } catch (e) { Net.room = null; }
      if (Net.room) { Net.mode = 'claude'; return Net.room; }
    }
    const onClaude = /(^|\.)claude(usercontent)?\.(ai|com)$/.test(location.hostname);
    if (!onClaude && /^https?:$/.test(location.protocol) && window.RTCPeerConnection) { Net.room = P2P; Net.mode = 'p2p'; }
    return Net.room;
  };

  /* ---------- PeerJS transport ---------- */
  let peerLib = null;
  function loadPeer() {
    if (window.Peer) return Promise.resolve();
    if (!peerLib) peerLib = new Promise((res, rej) => {
      const sc = document.createElement('script'); sc.src = 'lib/peerjs.min.js';
      sc.onload = () => res(); sc.onerror = () => rej(new Error('Could not load lib/peerjs.min.js'));
      document.head.appendChild(sc);
    });
    return peerLib;
  }
  const P2P = {
    async join(name, opt) {
      await loadPeer();
      return new P2PRoom(name, !!(opt && opt.host));
    }
  };
  class P2PRoom {
    constructor(name, host) {
      this.name = name; this.host = host; this.pid = 'liquidation-game-' + name;
      this.handlers = {}; this.peerFns = []; this.mine = {}; this.other = null; this.conn = null; this.closed = false; this.ok = false;
      this.last = Date.now();
      // Keep-alive: a reloaded or vanished opponent can leave a dead connection that never reports 'close'.
      this.tick = setInterval(() => {
        if (this.closed) return;
        if (this.conn && this.conn.open) { try { this.conn.send({ k: 'k' }); } catch (e) { } }
        if (this.conn && Date.now() - this.last > 9000) {
          const c = this.conn; this.conn = null; this.other = null; this.fire();
          try { c.close(); } catch (e) { }
          if (!this.host) this.dial();
        } else if (!this.conn && !this.host) this.dial();
      }, 3000);
      this.start();
    }
    start() {
      if (this.closed) return;
      const P = window.Peer;
      this.peer = this.host ? new P(this.pid) : new P();
      this.peer.on('open', () => { this.ok = true; if (!this.host) this.dial(); });
      if (this.host) this.peer.on('connection', c => { if (this.conn && this.conn !== c) { try { this.conn.close(); } catch (e) { } } this.attach(c); });
      this.peer.on('disconnected', () => { if (!this.closed) setTimeout(() => { try { this.peer.reconnect(); } catch (e) { } }, 1500); });
      this.peer.on('error', e => {
        if (this.closed) return;
        if (e.type === 'unavailable-id') { try { this.peer.destroy(); } catch (x) { } setTimeout(() => this.start(), 3000); }       // host id still held after a reload: retry
        else if (e.type === 'peer-unavailable') setTimeout(() => this.dial(), 2500);                                                 // host not there yet: keep looking
        else if (e.type === 'network' || e.type === 'server-error' || e.type === 'socket-error') setTimeout(() => { try { this.peer.reconnect(); } catch (x) { } }, 3000);
      });
    }
    dial() {
      if (this.closed || this.host || !this.peer || this.peer.disconnected) return;
      if (this.conn && this.conn.open) return;
      this.attach(this.peer.connect(this.pid, { reliable: true, serialization: 'json' }));
    }
    attach(c) {
      if (!c) return;
      this.conn = c; this.last = Date.now();
      c.on('open', () => { c.send({ k: 'p', p: this.mine }); });
      c.on('data', m => this.recv(m));
      c.on('close', () => {
        if (this.conn !== c) return;
        this.other = null; this.conn = null; this.fire();
        if (!this.host && !this.closed) setTimeout(() => this.dial(), 2000);
      });
      c.on('error', () => { });
    }
    recv(m) {
      if (!m || typeof m !== 'object') return;
      this.last = Date.now();
      if (m.k === 'p' && m.p && typeof m.p === 'object') { const first = !this.other; this.other = m.p; this.fire(); if (first && this.conn && this.conn.open) this.conn.send({ k: 'p', p: this.mine }); }
      else if (m.k === 'e' && typeof m.t === 'string') (this.handlers[m.t] || []).forEach(f => f({ topic: m.t, data: m.d, isMe: false, sameTab: false, peer: 'remote', kind: 'viewer', guest: false, by: null }));
    }
    fire() {
      const peers = [{ isMe: true, sameTab: true, presence: this.mine }];
      if (this.other) peers.push({ isMe: false, sameTab: false, presence: this.other });
      this.peerFns.forEach(f => f({ peers, joined: [], left: [], updated: [] }));
    }
    async emit(t, d) {
      (this.handlers[t] || []).forEach(f => f({ topic: t, data: d, isMe: true, sameTab: true }));
      if (this.conn && this.conn.open) { try { this.conn.send({ k: 'e', t, d }); } catch (e) { } }
    }
    on(t, f) { (this.handlers[t] = this.handlers[t] || []).push(f); return () => { }; }
    async presence(p) {
      Object.assign(this.mine, p);
      if (this.conn && this.conn.open) { try { this.conn.send({ k: 'p', p: this.mine }); } catch (e) { } }
      this.fire();
    }
    onPeers(f) { this.peerFns.push(f); setTimeout(() => this.fire(), 0); return () => { }; }
    connected() { return !!(this.conn && this.conn.open); }
    async leave() { this.closed = true; clearInterval(this.tick); try { if (this.conn) this.conn.close(); } catch (e) { } try { this.peer.destroy(); } catch (e) { } }
  }
  L.P2PRoom = P2PRoom;
  const randCode = () => { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 5; i++) s += a[Math.floor(Math.random() * a.length)]; return s; };

  async function enter(code, seat, me) {
    Net.code = code; Net.seat = seat; Net.me = me;
    Net.r = await Net.room.join('lq-' + code.toLowerCase(), { host: seat === 0 });
    await Net.r.presence({ role: seat === 0 ? 'host' : 'guest', name: me.name, facs: me.facs, v: 2 });
    Net.r.onPeers(ch => {
      const other = ch.peers.find(p => !p.isMe && p.presence && (p.presence.role === (seat === 0 ? 'guest' : 'host')));
      Net.peerHere = !!other;
      if (seat === 0 && other && !Net.setup) hostStart(other.presence);
      changed();
    });
    Net.r.on('start', msg => {
      if (msg.isMe || Net.seat !== 1) return;
      const d = msg.data;
      if (!Net.setup && d && d.code === Net.code && Array.isArray(d.facs)) {
        if (d.v !== 2) { if (!Net.oldPeer) { Net.oldPeer = true; changed(); } return; }
        Net.setup = d; begin();
      }
    });
    Net.r.on('act', msg => {
      if (msg.isMe) return;
      const d = msg.data; if (!d || d.s !== 1 - Net.seat || typeof d.n !== 'number') return;
      if (Net.seat === 0) Net.heardGuest = true;
      if (!Net.logs[d.s][d.n]) { Net.logs[d.s][d.n] = { v: d.v === undefined ? null : d.v }; wake(d.s); }
    });
    Net.r.on('hb', msg => {
      if (msg.isMe) return;
      const d = msg.data; if (!d || d.s !== 1 - Net.seat) return;
      if (Net.seat === 0) Net.heardGuest = true;
      const mine = Net.logs[Net.seat];
      for (let n = d.have, k = 0; n < mine.length && k < 40; n++, k++) Net.r.emit('act', { s: Net.seat, n, v: mine[n].v }).catch(() => { });
    });
    Net.hb = setInterval(() => {
      if (!Net.r || !Net.setup) return;
      Net.r.emit('hb', { s: Net.seat, have: contiguous(1 - Net.seat), sent: Net.logs[Net.seat].length }).catch(() => { });
    }, 1500);
  }
  function contiguous(s) { let n = 0; while (Net.logs[s][n]) n++; return n; }
  function wake(s) {
    const w = Net.waiters[s];
    for (let i = w.length - 1; i >= 0; i--) { const x = w[i]; if (Net.logs[s][x.n]) { w.splice(i, 1); x.res(Net.logs[s][x.n].v); } }
  }
  function hostStart(guest) {
    if (!guest || !Array.isArray(guest.facs) || guest.facs.length !== 2) return;
    const ok = f => ['CO', 'SY', 'VO', 'GU'].includes(f);
    if (!guest.facs.every(ok)) return;
    if (guest.v !== 2) { if (!Net.oldPeer) { Net.oldPeer = true; changed(); } return; } // opponent's page is an older version
    Net.oldPeer = false;
    // Titles are no longer sent here: both players pick them in the match, after the coin flip.
    // first: the coin flip. The host is always heads (seat 0), the guest tails (seat 1).
    Net.setup = {
      v: 2, code: Net.code, seed: L.randSeed(), first: L.coinFlip(),
      facs: [Net.me.facs, guest.facs.slice(0, 2)],
      names: [String(Net.me.name || 'Host').slice(0, 20), String(guest.name || 'Guest').slice(0, 20)]
    };
    const send = () => { if (!Net.heardGuest) Net.r.emit('start', Net.setup).catch(() => { }); else clearInterval(Net.startTimer); };
    send(); Net.startTimer = setInterval(send, 1500);
    begin();
  }
  function begin() {
    if (Net.started) return;
    Net.started = true; save(); changed();
    const replay = Net.replay || []; Net.replay = null;
    if (Net.onStart) Net.onStart(Net.setup, Net.seat, replay);
  }

  Net.host = async function (me) { await enter(randCode(), 0, me); changed(); return Net.code; };
  Net.join = async function (code, me) { await enter(String(code).trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8), 1, me); changed(); };
  Net.resume = async function (saved) {
    Net.setup = saved.setup;
    Net.logs[saved.seat] = (saved.mine || []).map(v => ({ v }));
    Net.replay = (saved.mine || []).slice();
    await enter(saved.code, saved.seat, saved.me || { name: 'Player', facs: saved.setup.facs[saved.seat] });
    if (saved.seat === 0) Net.heardGuest = true;
    begin();
    return saved.mine || [];
  };
  Net.leave = function () {
    clearInterval(Net.hb); clearInterval(Net.startTimer);
    if (Net.r) Net.r.leave().catch(() => { });
    Object.assign(Net, { r: null, seat: null, code: null, setup: null, started: false, logs: [[], []], waiters: [[], []], peerHere: false, heardGuest: false, oldPeer: false });
  };

  /* record one of MY decisions and broadcast it */
  Net.send = function (v) {
    const n = Net.logs[Net.seat].length;
    v = v === undefined ? null : v;
    Net.logs[Net.seat].push({ v }); save();
    if (Net.r) Net.r.emit('act', { s: Net.seat, n, v }).catch(() => { });
  };
  /* wait for the opponent's n-th decision */
  Net.next = function (s, n) {
    if (Net.logs[s][n]) return Promise.resolve(Net.logs[s][n].v);
    return new Promise(res => Net.waiters[s].push({ n, res }));
  };

  /* controller for the opponent's seat: every decision comes from the network */
  L.RemoteController = function (seat) {
    let i = 0;
    const nx = () => Net.next(seat, i++);
    return {
      isRemote: true,
      takeAction: nx, chooseColony: nx, chooseUnit: nx, chooseSector: nx, chooseOption: nx, chooseHand: nx, chooseMulti: nx,
      async reveal() { }
    };
  };
  /* wraps the local human controller: replays saved decisions first (after a reload), then asks the UI and broadcasts */
  L.RecordingController = function (inner, replay, sink) {
    const queue = replay ? replay.slice() : [];
    const wrap = name => async function (...args) {
      if (queue.length) return queue.shift();
      const v = await inner[name](...args);
      sink(v === undefined ? null : v);
      return v === undefined ? null : v;
    };
    return {
      isLocal: true,
      replaying: () => queue.length > 0,
      takeAction: wrap('takeAction'), chooseColony: wrap('chooseColony'), chooseUnit: wrap('chooseUnit'), chooseSector: wrap('chooseSector'),
      chooseOption: wrap('chooseOption'), chooseHand: wrap('chooseHand'), chooseMulti: wrap('chooseMulti'),
      reveal: (...a) => (queue.length ? Promise.resolve() : inner.reveal(...a))
    };
  };
})(window.LIQ = window.LIQ || {});
