/* LIQUIDATION — card + unit rendering.
 * Layout follows the TCG convention (Pokémon / Yu-Gi-Oh!): name bar + cost, big art window,
 * type line, rules box, set code + stat boxes. The art window is a 4:3 slot left open for real art;
 * until art exists it shows a seeded pixel placeholder in the faction palette.
 */
(function (L) {
  'use strict';
  const C = id => L.CARDS[id];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  L.esc = esc;

  /* ---------- seeded pixel placeholder art ---------- */
  const PAL = {
    CO: ['#06141c', '#0d3446', '#1f6f8f', '#5fd3ff', '#e8f8ff'],
    SY: ['#170408', '#3d0a14', '#8b1230', '#ff3b5c', '#ffd0d8'],
    VO: ['#0d0618', '#26123f', '#5a2d91', '#b77bff', '#f0e2ff'],
    GU: ['#160d02', '#3d2606', '#8a5a10', '#ffb52e', '#fff0c8'],
    NE: ['#03130a', '#0a2e18', '#176b37', '#39ff7a', '#e0ffe9'],
    MR: ['#0e0e0c', '#2a2a24', '#5c5c50', '#c8c8b4', '#ffffff']
  };
  function seed(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000; }; }
  const artCache = {};
  L.placeholderArt = function (card) {
    if (artCache[card.id]) return artCache[card.id];
    const r = seed(card.id + card.name), pal = PAL[card.faction] || PAL.NE, W = 16, H = 12;
    const px = [];
    const put = (x, y, c) => { if (x >= 0 && x < W && y >= 0 && y < H) px.push(`<rect x="${x}" y="${y}" width="1" height="1" fill="${c}"/>`); };
    // backdrop: neon wall + grimy carpet floor
    let bg = `<rect width="16" height="12" fill="${pal[0]}"/><rect y="8" width="16" height="4" fill="#1a0509"/>`;
    for (let x = 0; x < W; x += 2) bg += `<rect x="${x + ((x / 2) % 2)}" y="${9 + ((x / 2) % 3)}" width="1" height="1" fill="#3a0a12"/>`;
    for (let i = 0; i < 4; i++) bg += `<rect x="${Math.floor(r() * 15)}" y="${Math.floor(r() * 6)}" width="1" height="1" fill="${pal[2]}" opacity=".6"/>`;
    if (card.type === 'Asset' || card.type === 'Title') {
      // mirrored sprite 10x9
      const hw = 5, sh = 9, ox = 3, oy = 1;
      for (let y = 0; y < sh; y++) for (let x = 0; x < hw; x++) {
        const edge = x === 0 || y === 0 || y === sh - 1;
        if (r() < (edge ? 0.35 : 0.62)) {
          const c = r() < 0.12 ? pal[4] : (r() < 0.45 ? pal[3] : pal[2]);
          put(ox + x, oy + y, c); put(ox + 2 * hw - 1 - x, oy + y, c);
        }
      }
      put(ox + 3, oy + 3, '#fff'); put(ox + 6, oy + 3, '#fff');
    } else if (card.type === 'Gear') {
      for (let y = 0; y < 6; y++) for (let x = 0; x < 3; x++) if (r() < 0.7) { const c = r() < 0.3 ? pal[4] : pal[3]; put(5 + x, 3 + y, c); put(10 - x, 3 + y, c); }
    } else if (card.type === 'Property') {
      let x = 1;
      while (x < 15) { const w = 2 + Math.floor(r() * 3), h = 3 + Math.floor(r() * 6); for (let i = 0; i < w && x + i < 15; i++) for (let j = 0; j < h; j++) put(x + i, 9 - j, (j % 2 && i % 2) ? pal[4] : pal[2]); x += w + 1; }
    } else {
      // contract: a stamped document
      for (let y = 1; y < 11; y++) for (let x = 4; x < 12; x++) put(x, y, '#d8d2bc');
      for (let y = 3; y < 10; y += 2) for (let x = 5; x < 5 + 3 + Math.floor(r() * 4); x++) put(x, y, '#555');
      for (let y = 6; y < 10; y++) for (let x = 8; x < 12; x++) if ((x + y) % 3) put(x, y, pal[3]);
    }
    return (artCache[card.id] = `<svg viewBox="0 0 16 12" shape-rendering="crispEdges" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${bg}${px.join('')}</svg>`);
  };
  L.artHTML = function (card) {
    const url = L.ART[card.id];
    return url ? `<img src="${esc(url)}" alt="${esc(card.name)} art">` : L.placeholderArt(card);
  };

  /* ---------- Colonies: seeded pixel planet + info card ---------- */
  const PLANETS = [['#3a1f0e', '#8a4a1c', '#d98a3a', '#ffd08a'], ['#0e2a3a', '#1c5a8a', '#3aa0d9', '#bfe8ff'], ['#1f0e3a', '#4a1c8a', '#8a3ad9', '#e0bfff'],
    ['#0e3a1f', '#1c8a4a', '#3ad98a', '#c8ffd9'], ['#3a0e14', '#8a1c2a', '#d93a4a', '#ffbfc8'], ['#2a2a2a', '#5a5a52', '#9a9a8a', '#e8e8d8']];
  const colArtCache = {};
  L.colonyArt = function (name) {
    if (colArtCache[name]) return colArtCache[name];
    const r = seed('colony:' + name), W = 32, H = 18, pal = PLANETS[Math.floor(r() * PLANETS.length)];
    let out = `<rect width="${W}" height="${H}" fill="#04060a"/>`;
    for (let i = 0; i < 14; i++) out += `<rect x="${Math.floor(r() * W)}" y="${Math.floor(r() * H)}" width="1" height="1" fill="#fff" opacity="${(0.3 + r() * 0.6).toFixed(2)}"/>`;
    const cx = 16 + Math.floor(r() * 5) - 2, cy = 9, rad = 6 + Math.floor(r() * 2), tilt = r() * 2 - 1, ring = r() < 0.4;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const dx = x - cx + 0.5, dy = y - cy + 0.5, d = Math.sqrt(dx * dx + dy * dy);
      if (d > rad) continue;
      const band = Math.floor((dy + dx * tilt * 0.3 + rad) / 2.2 + r() * 0.6) % 3;
      let col = pal[1 + band % 2];
      if (dx + dy < -rad * 0.6) col = pal[3]; else if (dx + dy > rad * 0.7) col = pal[0];
      out += `<rect x="${x}" y="${y}" width="1" height="1" fill="${col}"/>`;
    }
    if (ring) for (let x = cx - rad - 4; x <= cx + rad + 4; x++) { const y = Math.round(cy + (x - cx) * 0.18); const dx = x - cx + 0.5; if (Math.abs(dx) > rad - 1 || y > cy) out += `<rect x="${x}" y="${y}" width="1" height="1" fill="${pal[3]}" opacity=".8"/>`; }
    return (colArtCache[name] = `<svg viewBox="0 0 ${W} ${H}" shape-rendering="crispEdges" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${out}</svg>`);
  };
  L.colonyCardHTML = function (name, o) {
    o = o || {};
    const fx = L.COLONY_FX[name] || { plus: '', minus: '' };
    return `<div class="colcard">
 <div class="cc-head"><span>${esc(name.toUpperCase())}</span><em>COLONY</em></div>
 <div class="cc-art">${L.colonyArt(name)}</div>
 <div class="cc-fx plus"><b>+</b><span>${L.fmtText(fx.plus)}</span></div>
 <div class="cc-fx minus"><b>−</b><span>${L.fmtText(fx.minus)}</span></div>
 ${o.extra || ''}</div>`;
  };

  /* ---------- rules text ---------- */
  const KW_RE = /\b(Armor \d|Dividend \d|Embezzle \d|Severance \d|Wager \d|Wager all|Mobile|Union|Swarm|Off the Books|Overtime|Repo|Leverage|Chrome|Insider|Audit|Dunced?|Recall|Raid|Blockade|Liquidate|Hire|Ignores Armor)\b/g;
  const TRIG_RE = /(On play:|At Opening Bell,|At your Opening Bell,|At Closing Bell,|Whenever [^,.]+,|When [^,.]+,|Once per (?:turn|round|match)[^,.:]*[,:])/g;
  L.fmtText = function (t) {
    if (!t) return '<span class="fl">No rules text. Pure stats.</span>';
    return esc(t).replace(TRIG_RE, '<em>$1</em>').replace(KW_RE, m => {
      const k = kwKey(m), n = (m.match(/ (\d)$/) || [])[1];
      return L.KEYWORDS[k] ? `<b class="kw" data-kw="${k}"${n ? ` data-n="${n}"` : ''} tabindex="0">${m}</b>` : `<b>${m}</b>`;
    });
  };
  const kwKey = m => m.replace(/ \d$/, '').replace('Dunced', 'Dunce').replace('Wager all', 'Wager');

  /* ---------- keyword tooltips: hover (or focus) a highlighted keyword on any card ---------- */
  let tip = null, tipFor = null;
  function showTip(el) {
    const k = el.dataset.kw, def = L.KEYWORDS[k]; if (!def) return;
    const n = el.dataset.n;
    if (!tip) { tip = document.createElement('div'); tip.className = 'kw-tip'; tip.setAttribute('role', 'tooltip'); document.body.appendChild(tip); }
    tip.innerHTML = `<b>${esc(n ? k + ' ' + n : k)}</b><span>${esc(n ? def.replace(/\bX\b/g, n) : def)}</span>`;
    tip.style.display = 'block';
    const r = el.getBoundingClientRect(), tw = tip.offsetWidth, th = tip.offsetHeight;
    let x = r.left + r.width / 2 - tw / 2, y = r.top - th - 8;
    x = Math.max(8, Math.min(innerWidth - tw - 8, x));
    if (y < 8) y = r.bottom + 8;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
    tipFor = el;
  }
  function hideTip() { if (tip) tip.style.display = 'none'; tipFor = null; }
  document.addEventListener('mouseover', e => { const el = e.target.closest && e.target.closest('.kw'); if (el) showTip(el); else if (tipFor) hideTip(); });
  document.addEventListener('mouseout', e => { const el = e.target.closest && e.target.closest('.kw'); if (el && !el.contains(e.relatedTarget)) hideTip(); });
  document.addEventListener('focusin', e => { if (e.target.classList && e.target.classList.contains('kw')) showTip(e.target); });
  document.addEventListener('focusout', e => { if (e.target.classList && e.target.classList.contains('kw')) hideTip(); });
  document.addEventListener('scroll', hideTip, true);
  document.addEventListener('click', e => { if (!(e.target.closest && e.target.closest('.kw'))) hideTip(); });
  L.kwIn = function (t) {
    const out = new Set(); (t || '').replace(KW_RE, m => { out.add(kwKey(m)); return m; });
    return [...out].filter(k => L.KEYWORDS[k]);
  };

  /* ---------- full card ---------- */
  const TYPE_LABEL = { Asset: 'Asset', Gear: 'Gear', Contract: 'Contract', Property: 'Property', Title: 'Title' };
  L.cardHTML = function (card, o) {
    o = o || {};
    const fac = L.FACTIONS[card.faction];
    const rar = o.rarity || card.rarity;
    const cls = ['card', 'r-' + rar, 't-' + card.type.toLowerCase()];
    if (o.cls) cls.push(o.cls);
    if (o.foil) cls.push('foil');
    // live sector ticker
    let tick = '';
    if (card.tick) {
      const s = card.sector, v = (o.g && s) ? o.g.sectors[s] : null;
      if (v == null || !s) tick = `<span class="c-tick">${card.tick}${s ? ' ■0' : ''}</span>`;
      else tick = `<span class="c-tick ${v > 0 ? 'up' : v < 0 ? 'dn' : ''}">${card.tick} ${v > 0 ? '▲' : v < 0 ? '▼' : '■'}${L.sign(v)}</span>`;
    }
    const baseCost = card.costX ? card.cost + '+' : card.cost;
    const cost = o.cost != null ? o.cost : baseCost;
    const costCls = (o.cost != null && o.cost > card.cost) ? 'up' : (o.cost != null && o.cost < card.cost) ? 'down' : '';
    let stats;
    if (card.type === 'Asset') {
      const p = o.p != null ? o.p : card.p, gr = o.gr != null ? o.gr : card.g;
      stats = `<span class="st pw${p !== card.p ? ' buff' : ''}" title="Power">${p}</span><span class="st gr" title="Grit">${gr}</span>`;
    } else if (card.type === 'Gear') stats = (card.gp || card.gg) ? `<span class="st pw" title="Power bonus">+${card.gp}</span><span class="st gr" title="Grit bonus">+${card.gg}</span>` : `<span class="st tag">${card.slot}</span>`;
    else stats = `<span class="st tag">${{ Contract: 'ONE-SHOT', Property: 'HOLDING', Title: 'PASSIVE' }[card.type]}</span>`;
    const typeL = TYPE_LABEL[card.type] + (card.slot ? ' · ' + card.slot : '') + (card.type === 'Asset' && card.sectorName ? ' · ' + card.sectorName : '');
    const attrs = [`data-id="${card.id}"`];
    if (o.iid != null) attrs.push(`data-iid="${o.iid}"`);
    if (o.fiid != null) attrs.push(`data-fiid="${o.fiid}"`);
    if (o.tab) attrs.push('tabindex="0" role="button"');
    return `<div class="${cls.join(' ')}" style="--fc:${fac.color}" ${attrs.join(' ')} aria-label="${esc(card.name)}">
<div class="in">
 <div class="c-head"><span class="c-name">${esc(card.name)}</span><span class="c-cost ${costCls}" title="Cost">${cost}<i>Ƒ</i></span></div>
 <div class="c-art">${L.artHTML(card)}${tick}<span class="slot${L.ART[card.id] ? ' has' : ''}">art · 4:3</span></div>
 <div class="c-type"><span>${typeL}</span><span>${fac.name.slice(0, 3)} ${rar === 'T' ? '<span class="rar">♛ TITLE</span>' : `<span class="rar">◆${rar}</span>`}</span></div>
 <div class="c-text">${L.fmtText(card.text)}</div>
 <div class="c-foot"><span>LQ·${card.id}${card.starter ? ' ★' : ''}</span><span class="c-stats">${stats}</span></div>
</div>${o.extra || ''}</div>`;
  };

  /* ---------- unit on the board ---------- */
  L.unitHTML = function (g, u, o) {
    o = o || {};
    const c = C(u.id), fac = L.FACTIONS[c.faction];
    const p = g.power(u), gr = g.grit(u), left = gr - u.damage;
    const badges = [];
    if (u.dunced) badges.push('<i>DUNCE</i>');
    if (g.isLev(u)) badges.push('<i>LEV</i>');
    if (g.offBooks(u)) badges.push('<i class="g">OTB</i>');
    const arm = g.armor(u); if (arm) badges.push(`<i class="g">A${arm}</i>`);
    u.gear.forEach(x => badges.push(`<i class="g" title="${esc(C(x.id).name)}">${C(x.id).slot[0]}</i>`));
    const cls = ['unit', o.mine ? 'mine' : 'them'];
    if (u.dunced) cls.push('dunced');
    if (u.borrowedFrom != null) cls.push('borrowed');
    if (o.pick) cls.push('pick');
    return `<div class="${cls.join(' ')}" style="--fc:${fac.color}" data-uid="${u.uid}" data-id="${u.id}" title="${esc(c.name)}">
 <div class="u-art">${L.artHTML(c)}</div><div class="u-b">${badges.join('')}</div>
 <div class="u-n">${esc(c.name)}</div>
 <div class="u-s"><span class="p" title="Power">P${p}</span><span class="g${u.damage ? ' hurt' : ''}" title="Grit left">G${left}/${gr}</span></div></div>`;
  };
})(window.LIQ = window.LIQ || {});
