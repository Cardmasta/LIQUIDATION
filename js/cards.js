/* LIQUIDATION — card data, transcribed from "LIQUIDATION: Flesh Market Card Game Rules v0.1"
 * Format: ID|Name|Type|Cost|Sector|P/G (or gear bonus)|Rarity|Rules text|* (starter set)
 * To add art: put a URL in LIQ_ART below, e.g. LIQ_ART['CO-01'] = 'art/CO-01.png'
 * Art window is 4:3. Recommended source: 96x72 pixel art, scaled with nearest-neighbor.
 */
(function (L) {
  'use strict';

  L.ART = window.LIQ_ART || {};

  L.FACTIONS = {
    CO: { name: 'Coalition', color: '#5fd3ff', style: 'Control / fortress' },
    SY: { name: 'Syndicate', color: '#ff3b5c', style: 'Aggro / dirty tricks' },
    VO: { name: 'Void', color: '#b77bff', style: 'Tech swarm' },
    GU: { name: 'Guild', color: '#ffb52e', style: 'Economy / mobility' },
    NE: { name: 'Neutral', color: '#39ff7a', style: 'Gambling and utility' },
    MR: { name: 'Mercenary', color: '#d8d8c8', style: 'Floor-only hired guns' }
  };

  // 8 sectors of the Sector Index. Misc and Casino share one sector.
  L.SECTORS = ['FIN', 'BIO', 'INS', 'MFG', 'NRG', 'LOG', 'TEC', 'CAS'];
  L.SECTOR_NAMES = { FIN: 'Finance', BIO: 'Biotech', INS: 'Insurance', MFG: 'Manufacturing', NRG: 'Energy', LOG: 'Logistics', TEC: 'Tech', CAS: 'Casino' };
  const SECTOR_MAP = {
    Finance: ['FIN', 'FIN'], Biotech: ['BIO', 'BIO'], Insurance: ['INS', 'INS'], Manufacturing: ['MFG', 'MFG'],
    Energy: ['NRG', 'NRG'], Logistics: ['LOG', 'LOG'], Tech: ['TEC', 'TEC'], Misc: ['CAS', 'CAS'], Casino: ['CAS', 'CAS'],
    Housing: [null, 'HSG']
  };

  const RAW = `
CO-01|Security Guard|Asset|2|Misc|1/4|C|Armor 1.|
CO-02|Claims Processor|Asset|2|Insurance|1/3|C|On play: gain 2 Solvency.|
CO-03|Contract Cleaner|Asset|2|Misc|2/2|C|On play: Audit.|*
CO-04|Riot Drone|Asset|3|Tech|3/3|C|Enemy Mobile units can't enter this Colony.|
CO-05|Fraud Investigator|Asset|3|Finance|2/3|U|On play: Audit. If it reveals a Contract, Dunce a target enemy unit.|
CO-06|Insurance Adjuster|Asset|4|Insurance|2/5|U|When a friendly unit dies, gain 2 Solvency.|*
CO-07|Policy Underwriter|Asset|4|Insurance|2/4|U|Your other Insurance units have Armor 1.|
CO-08|Compliance Officer|Asset|5|Misc|4/5|R|Enemy Contracts cost 1 more.|*
CO-09|Regulator|Asset|5|Finance|3/6|R|Enemy units with cost 5 or more enter play Dunced.|
CO-10|Last-Resort Officer|Asset|5|Insurance|3/4|R|Once per match: when your Solvency would drop to 0, set it to 5 instead and destroy this.|
CO-11|Warden of Axiom|Asset|6|Misc|4/8|E|Armor 2. The opponent can't conquer the Colony this unit is in.|
CO-12|Director of the FRS|Asset|7|Finance|5/6|L|Your Contracts cost 1 less. At Closing Bell, gain 1 Ƒ for each Colony where your marker is 60% or more.|
CO-13|Ballistic Plating|Gear (Implant)|2|-|+0/+2|C|Chrome.|
CO-14|Badge of Office|Gear (Ring)|3|-|+1/+1|U|Armor 1.|
CO-15|Reinsurance|Contract|2|-|-|C|Gain 4 Solvency.|
CO-16|Blockade|Contract|3|-|-|U|Choose a Colony. Enemies can't enter or conquer it until your next Opening Bell.|*
CO-17|Emergency Powers|Contract|3|-|-|U|Choose a Colony. No damage is dealt there at the next Closing Bell (Clash or Raid).|
CO-18|Zoning Law|Contract|3|-|-|R|Choose a Colony. Until your next Opening Bell, each player may have at most 2 units there. Excess units return to hand (owner chooses).|
CO-19|Insurance Tower|Property|4|Insurance|-|U|At Opening Bell, gain 2 Solvency.|
CO-20|FRS Tax Booth|Property|4|Finance|-|R|Whenever your opponent gains Ƒ from a Dividend, you gain 1 Ƒ.|*
SY-01|Back-Alley Broker|Asset|1|Finance|2/1|C|Off the Books.|
SY-02|Loan Shark|Asset|2|Finance|2/2|C|Embezzle 1.|
SY-03|Street Enforcer|Asset|2|Misc|3/1|C|Overtime.|
SY-04|Debt Collector|Asset|3|Finance|3/2|U|Repo.|*
SY-05|Insider Trader|Asset|3|Finance|2/2|U|Insider. Your Positions cost 0 Ƒ to open.|
SY-06|Smuggler|Asset|3|Logistics|3/2|U|Mobile. Off the Books.|
SY-07|Short Seller|Asset|4|Finance|3/2|R|On play: open a free Short on any sector.|*
SY-08|Cartel Lieutenant|Asset|4|Misc|4/3|U|Union.|
SY-09|Hitman|Asset|5|Misc|6/2|R|On play: destroy target enemy unit with Grit 3 or less.|
SY-10|Don of the Syndicate|Asset|7|Misc|6/6|L|Repo. Whenever a unit you control destroys an enemy unit, gain 2 Ƒ.|
SY-11|Brass Knuckles|Gear (Ring)|1|-|+1/+0|C|-|
SY-12|Insider Dump|Contract|1|-|-|C|Lower a sector by 1. If you hold a Short on it, gain 2 Ƒ.|
SY-13|Extortion|Contract|2|-|-|C|The opponent pays 2 Ƒ, or you Dunce a unit of your choice.|
SY-14|Frame Job|Contract|2|-|-|U|Dunce a target enemy unit and Redeploy it to any Colony.|
SY-15|Pump and Dump|Contract|2|-|-|U|Raise a sector by +2 now. At Closing Bell, lower it by -3.|*
SY-16|Margin Call|Contract|3|-|-|U|Destroy a unit whose sector modifier is -1 or lower.|*
SY-17|Kneecapping|Contract|3|-|-|U|Deal 3 damage to a target unit.|
SY-18|Short Squeeze|Contract|4|-|-|R|Raise a sector by +1. Every Short on it takes a Margin Call.|*
SY-19|Hostile Takeover|Contract|2+|-|-|E|Pay the target's cost +2 more. Take permanent control of an enemy unit.|*
SY-20|Chop Shop|Property|3|Manufacturing|-|U|When a unit you control destroys an enemy unit, gain 1 Ƒ.|
VO-01|Scrap Drone|Asset|1|Tech|1/1|C|Swarm.|
VO-02|Broker Drone|Asset|2|Finance|1/2|C|Dividend 1.|*
VO-03|Repair Bot|Asset|2|Tech|1/3|C|Once per round, when you attach Gear, draw a card.|
VO-04|Wire Rat|Asset|2|Tech|2/2|C|Off the Books.|
VO-05|Black-Market Surgeon|Asset|3|Biotech|2/3|U|On play: attach a Chrome Gear from your hand for free.|
VO-06|Hunter-Killer Drone|Asset|3|Tech|3/2|U|Swarm. Mobile.|
VO-07|Biotech Harvester|Asset|4|Biotech|3/3|U|+1/+1 for each Gear attached to it.|*
VO-08|Drone Wrangler|Asset|4|Tech|2/4|U|Your other Drones have +1/+0.|
VO-09|Rogue Drone Swarm|Asset|5|Tech|4/3|R|Leverage.|*
VO-10|Prototype Mech|Asset|5|Tech|4/5|R|Can carry two Implants.|
VO-11|Wormhole Pilot|Asset|6|Tech|4/4|E|Mobile. On play: Recall a target unit.|
VO-12|AI Overseer|Asset|7|Tech|5/5|L|Swarm. Your Drones have Off the Books. Whenever a friendly Drone is destroyed, draw a card.|
VO-13|Targeting Visor|Gear (Implant)|2|-|+1/+0|C|Chrome.|
VO-14|Neural Chrome|Gear (Implant)|2|-|+1/+1|C|Chrome.|*
VO-15|Reflex Booster|Gear (Implant)|2|-|-|U|Chrome. Overtime.|
VO-16|Firmware Update|Contract|1|-|-|C|Target unit gets +2/+0 until end of round.|
VO-17|Insider Tip|Contract|1|-|-|C|Insider. Draw a card.|*
VO-18|Overclock|Contract|2|-|-|U|Target unit gains Leverage until your next Opening Bell.|
VO-19|Data Heist|Contract|2|-|-|U|Audit, then Insider, then draw a card.|
VO-20|EMP Burst|Contract|3|-|-|R|Dunce all Tech units on the board, yours too.|
GU-01|Freight Hand|Asset|1|Logistics|1/2|C|Mobile.|
GU-02|Forklift Operator|Asset|2|Manufacturing|1/3|C|Union.|
GU-03|New Anchor Dockworker|Asset|2|Logistics|2/1|C|Mobile.|*
GU-04|Ore Hauler|Asset|2|Energy|1/2|C|Dividend 1.|
GU-05|Mining Rig Foreman|Asset|3|Energy|2/4|C|Dividend 1. +1 Power while Energy is +1 or higher.|*
GU-06|Dock Union Rep|Asset|3|Logistics|3/3|U|Union. Your Logistics units can't be Dunced.|
GU-07|Warehouse Manager|Asset|3|Logistics|2/4|U|Your Properties cost 1 less.|
GU-08|Cargo Pilot|Asset|4|Logistics|3/3|U|Mobile. On play: move up to 2 of your units to other Colonies for free.|
GU-09|Energy Baron|Asset|5|Energy|4/4|R|Dividend 2. +1 Power while Energy is +1 or higher.|
GU-10|VP of Acquisitions|Asset|6|Finance|5/5|E|On play: take control of the cheapest enemy unit until Closing Bell.|*
GU-11|Merchant Prince|Asset|6|Finance|4/5|E|Dividend 2. When you hire from the Floor, gain 2 Ƒ.|
GU-12|Guildmaster|Asset|7|Misc|5/7|L|Dividend 3. All your units have Mobile.|
GU-13|Union Card|Gear (Ring)|1|-|-|C|Union.|
GU-14|Power Loader|Gear (Vehicle)|2|-|+2/+1|C|-|
GU-15|Armored Hauler|Gear (Vehicle)|3|-|+0/+3|U|Mobile.|*
GU-16|Bulk Order|Contract|2|-|-|U|You may hire 1 extra card from the Floor this round, and it costs 1 less.|
GU-17|Supply Chain|Contract|3|-|-|U|Gain 1 Ƒ for each Colony where you have a unit.|
GU-18|Work Stoppage|Contract|3|-|-|R|Dunce all units in a chosen Colony, yours too.|
GU-19|Capsule Hotel|Property|4|Housing|-|C|Dividend 2.|*
GU-20|Refinery|Property|4|Energy|-|U|Dividend 1, plus 1 more while Energy is positive.|
NE-01|Unpaid Intern|Asset|1|Misc|1/1|C|When this dies, draw a card.|*
NE-02|Temp Worker|Asset|1|Misc|2/1|C|Destroyed at your next Opening Bell.|
NE-03|Floor Croupier|Asset|3|Casino|2/3|U|On play: Wager 2. Heads: gain 4 Ƒ. Tails: lose the 2.|*
NE-04|Contract Soldier|Asset|3|Misc|4/2|C|At your Opening Bell, pay 1 Ƒ or destroy this.|
NE-05|Pit Boss|Asset|4|Casino|3/4|U|On play: Wager 2 (coin flip). Win: draw 2 cards. Lose: Dunce this unit.|
NE-06|High Roller|Asset|5|Casino|4/4|R|Whenever you win a Wager, this gets +1/+1 permanently.|
NE-07|The House|Asset|7|Casino|4/8|L|Whenever any player loses a Wager, you gain half the stake (rounded up) as Ƒ.|
NE-08|The Chairman|Asset|8|Misc|6/7|L|Dividend 2. At Opening Bell, choose which sector the News card hits.|*
NE-09|Gold Rolex Knockoff|Gear (Watch)|1|-|-|C|Attached unit gains Dividend 1.|*
NE-10|Lucky Chip Ring|Gear (Ring)|2|-|-|U|Once per round, reroll a Wager.|*
NE-11|Loaded Dice|Contract|1|-|-|U|Your next Wager this round succeeds.|
NE-12|Double or Nothing|Contract|2|-|-|C|Wager 2 (coin flip). Win: gain 5 Ƒ. Lose: nothing.|
NE-13|Hush Money|Contract|2|-|-|C|Dunce a target unit.|*
NE-14|Audit|Contract|2|-|-|C|Reveal your opponent's hand. Gain 1 Ƒ for each Contract in it.|*
NE-15|All In|Contract|3|-|-|E|Wager all your remaining Ƒ (min 3). Win: double it and draw 2 cards. Lose: Dunce one of your units.|
NE-16|Slot Machine Bank|Property|3|Casino|-|U|Each player may Wager 1 at Opening Bell. On a 6, the bettor gains 6 Ƒ. Otherwise you gain the 1 Ƒ.|*
NE-17|The Seat|Title|0|-|-|T|Only one copy is active server-wide. Floor Priority: each round, your opponent can't Hire until you have Hired or passed.|*
NE-18|Market Maker|Title|0|-|-|T|You may hold 3 open Positions, and Positions cost 0 Ƒ to open. Your Positions pay +2 Ƒ when you close them.|
NE-19|Shareholder|Title|0|-|-|T|At Opening Bell, gain 1 Ƒ if you have 2 or more units in play.|
NE-20|Lobbyist|Title|0|-|-|T|Once per round at Opening Bell, discard the flipped News card and flip a new one.|
MR-01|Day Laborer|Asset|1|Logistics|1/2|C|Mobile. Severance 1.|
MR-02|Mercenary Medic|Asset|2|Biotech|1/3|C|On play: remove all damage from your units in this Colony.|
MR-03|Bodyguard|Asset|2|Misc|2/3|C|Armor 1.|
MR-04|Cut-Rate Hacker|Asset|2|Tech|1/2|C|Off the Books. On play: Insider.|
MR-05|Salvage Pilot|Asset|3|Logistics|2/3|U|Mobile. When this destroys a unit, draw a card.|
MR-06|Arc Welder|Asset|3|Manufacturing|3/2|U|Overtime. Severance 1.|
MR-07|Corporate Spy|Asset|3|Finance|2/2|U|Off the Books. On play: Audit.|
MR-08|Breacher|Asset|4|Misc|4/3|U|Ignores Armor.|
MR-09|Bounty Hunter|Asset|4|Misc|3/3|U|When this destroys a unit with cost 4 or more, gain 3 Ƒ.|
MR-10|Field Engineer|Asset|4|Tech|2/4|U|Your Gear costs 1 less.|
MR-11|Siege Specialist|Asset|5|Misc|5/4|R|Raid deals 2 damage instead of 1.|
MR-12|Stock Analyst|Asset|5|Finance|2/4|R|On play: raise or lower a sector by 1. Insider.|
MR-13|Hired Muscle Captain|Asset|6|Misc|5/6|E|Union. Severance 2.|
MR-14|Ghost of Deck Zero|Asset|8|Misc|6/6|L|Off the Books. Armor 1. Whenever this destroys a unit, draw a card and gain 2 Ƒ.|
MR-15|Spare Parts|Gear (Vehicle)|1|-|+1/+1|C|-|
MR-16|Combat Stims|Gear (Implant)|2|-|+2/+0|C|Chrome. The attached unit takes 1 damage at Closing Bell.|
MR-17|Cloaking Rig|Gear (Watch)|3|-|-|U|The attached unit has Off the Books.|
MR-18|Jump Pack|Gear (Vehicle)|3|-|+1/+0|U|Mobile.|
MR-19|Quick Hire|Contract|1|-|-|C|Draw a card.|
MR-20|Emergency Extraction|Contract|1|-|-|C|Recall a friendly unit. Gain 1 Ƒ.|
MR-21|Smoke Screen|Contract|2|-|-|C|Until your next Opening Bell, your units can't be targeted by enemy Contracts.|
MR-22|Sabotage|Contract|2|-|-|U|Dunce a target unit and deal 1 damage to it.|
MR-23|Contract Kill|Contract|3|-|-|U|Destroy a target unit with cost 3 or less.|
MR-24|Market Rumor|Contract|2|-|-|U|Raise or lower a sector by 1. Insider.|
MR-25|Supply Drop|Contract|3|-|-|U|Draw 2 cards.|
MR-26|Golden Parachute|Contract|3|-|-|R|Destroy one of your units. Gain Ƒ equal to its cost +1, and draw a card.|
MR-27|Scorched Earth|Contract|5|-|-|E|Destroy all units in a chosen Colony, both sides. Its control marker resets to 50%.|
MR-28|Mercenary Barracks|Property|4|Misc|-|U|Your Hire costs are 1 less (minimum 1).|
MR-29|Armory|Property|3|Manufacturing|-|U|When you attach Gear, gain 1 Ƒ.|
MR-30|Safehouse|Property|3|Misc|-|R|Your units in Colonies with no enemy units have Armor 1 and can't be Dunced.|
`;

  const KW_FLAG = ['Mobile', 'Union', 'Swarm', 'Off the Books', 'Overtime', 'Repo', 'Leverage', 'Chrome', 'Insider', 'Ignores Armor'];
  const KW_NUM = ['Armor', 'Dividend', 'Embezzle', 'Severance'];

  function parseKw(text) {
    const kw = {};
    text.split(/\.\s*/).map(s => s.trim()).filter(Boolean).forEach(s => {
      let m = s.match(/^(Armor|Dividend|Embezzle|Severance) (\d)$/);
      if (m) { kw[m[1]] = +m[2]; return; }
      if (KW_FLAG.includes(s)) kw[s] = true;
      m = s.match(/^On play: (Audit|Insider)$/);
      if (m) kw['OnPlay' + m[1]] = true;
    });
    if (kw.Insider) { kw.OnPlayInsider = true; } // "Insider." on a unit/contract = look at next News
    return kw;
  }

  L.CARDS = {};
  L.CARD_LIST = [];
  RAW.trim().split('\n').forEach(line => {
    const [id, name, typeRaw, cost, sectorRaw, pg, rarity, text, star] = line.split('|');
    const fac = id.slice(0, 2);
    const slotM = typeRaw.match(/Gear \((\w+)\)/);
    const type = slotM ? 'Gear' : typeRaw;
    const sec = SECTOR_MAP[sectorRaw] || [null, null];
    const c = {
      id, name, type, slot: slotM ? slotM[1] : null,
      cost: parseInt(cost, 10), costX: cost.includes('+'),
      sector: sec[0], tick: sec[1], sectorName: sectorRaw === '-' ? null : (sectorRaw === 'Misc' ? 'Casino' : sectorRaw),
      p: 0, g: 0, gp: 0, gg: 0,
      rarity, text: text === '-' ? '' : text, starter: star === '*',
      faction: fac
    };
    if (type === 'Asset') { const [p, g] = pg.split('/'); c.p = +p; c.g = +g; }
    if (type === 'Gear' && pg !== '-') { const m = pg.match(/\+(\d)\/\+(\d)/); c.gp = +m[1]; c.gg = +m[2]; }
    c.kw = parseKw(c.text);
    c.drone = /Drone/.test(name);
    L.CARDS[id] = c;
    L.CARD_LIST.push(c);
  });

  // News deck: 12 shared events. shifts are applied in order.
  L.NEWS = [
    { id: 'N01', name: 'Dock Strike', starter: true, shifts: [['LOG', -2]], special: 'noMobile', text: 'Logistics -2. Mobile units lose Mobile this round.' },
    { id: 'N02', name: 'Quarterly Earnings Beat', starter: true, shifts: [['FIN', 2], ['INS', -1]], text: 'Finance +2, Insurance -1.' },
    { id: 'N03', name: 'Casino Raid', starter: true, shifts: [['CAS', -3]], special: 'freeWagers', text: 'Casino -3. All Wagers this round are free, with half the payout.' },
    { id: 'N04', name: 'Merger Mania', shifts: [['FIN', 2]], text: 'Finance +2.' },
    { id: 'N05', name: 'Plague Outbreak', shifts: [['BIO', 2], ['LOG', -1]], text: 'Biotech +2, Logistics -1.' },
    { id: 'N06', name: 'Power Grid Failure', shifts: [['NRG', -2], ['TEC', -1]], text: 'Energy -2, Tech -1.' },
    { id: 'N07', name: 'Drone Uprising', shifts: [['TEC', 2], ['CAS', -1]], text: 'Tech +2, Casino -1.' },
    { id: 'N08', name: 'Fuel Shortage', shifts: [['NRG', 2], ['LOG', -1]], text: 'Energy +2, Logistics -1.' },
    { id: 'N09', name: 'Data Breach', shifts: [['TEC', -2], ['FIN', -1]], text: 'Tech -2, Finance -1.' },
    { id: 'N10', name: 'Bull Run', shifts: L.SECTORS.map(s => [s, 1]), text: 'All sectors +1.' },
    { id: 'N11', name: 'Flash Crash', shifts: [['FIN', -3], ['INS', 2]], text: 'Finance -3, Insurance +2.' },
    { id: 'N12', name: 'Audit Season', shifts: [['INS', 1], ['CAS', -1]], special: 'audit', text: 'Insurance +1, Casino -1. Both players Audit each other.' }
  ];

  // The 19 Colonies. 3 are drawn at random each match.
  L.COLONIES = ['Dust Basin', 'The Hollow', 'Eyejog', 'New Anchor', 'Axiom', 'Gluttonis', 'Aurora Prime', 'Vein Cluster',
    'Iron Shelf', 'Yujing', 'Houji Fields', 'Shennong Reach', 'Wukong Deep', 'Perun', 'Balaur', 'Baba', 'Nova Reach',
    'Lustandia', 'Scrub Yard'];

  /* Colony effects: one upside (+) and one downside (−) each. They only touch units IN that Colony,
   * or the player who holds 60%+ control of it at the Opening Bell.
   * m keys: pw/gr = [{f, n}] Power/Grit for units here (f: 'all', a sector code, or 'mobile');
   * armor, cost (Assets played here), cap (max units per player), ctrl (% per Power point), burn (damage at Closing Bell),
   * raid (+Raid damage), noRaid, noDunce, noOTB, noMobile, dbl (sector modifiers count double),
   * inc {f|solv|draw} for the 60%+ controller at Opening Bell, scrap (owner gains 1 Ƒ when a unit here dies). */
  L.COLONY_FX = {
    'Dust Basin': { plus: 'Logistics units get +1 Power here.', minus: 'Max 3 units per player here.', m: { pw: [{ f: 'LOG', n: 1 }], cap: 3 } },
    'The Hollow': { plus: 'Units here have +1 Armor.', minus: 'Assets cost 1 more to play here.', m: { armor: 1, cost: 1 } },
    'Eyejog': { plus: 'Hold 60%+ at the Opening Bell: draw 1 extra card.', minus: 'Off the Books doesn\'t work here.', m: { inc: { draw: 1 }, noOTB: true } },
    'New Anchor': { plus: 'Assets cost 1 less to play here.', minus: 'Units here get −1 Grit (min 1).', m: { cost: -1, gr: [{ f: 'all', n: -1 }] } },
    'Axiom': { plus: 'Units here can\'t be Dunced.', minus: 'Control moves only 3% per Power point here.', m: { noDunce: true, ctrl: 3 } },
    'Gluttonis': { plus: 'Units here get +1 Power.', minus: 'Every unit here takes 1 damage at the Closing Bell.', m: { pw: [{ f: 'all', n: 1 }], burn: 1 } },
    'Aurora Prime': { plus: 'Energy units get +1 Power here.', minus: 'Tech units get −1 Power here.', m: { pw: [{ f: 'NRG', n: 1 }, { f: 'TEC', n: -1 }] } },
    'Vein Cluster': { plus: 'Biotech units get +1/+1 here.', minus: 'Insurance units get −1 Power here.', m: { pw: [{ f: 'BIO', n: 1 }, { f: 'INS', n: -1 }], gr: [{ f: 'BIO', n: 1 }] } },
    'Iron Shelf': { plus: 'Manufacturing units get +1 Power here.', minus: 'Units here lose Mobile.', m: { pw: [{ f: 'MFG', n: 1 }], noMobile: true } },
    'Yujing': { plus: 'Hold 60%+ at the Opening Bell: gain 1 Ƒ.', minus: 'Assets cost 1 more to play here.', m: { inc: { f: 1 }, cost: 1 } },
    'Houji Fields': { plus: 'Units here get +1 Grit.', minus: 'Control moves only 3% per Power point here.', m: { gr: [{ f: 'all', n: 1 }], ctrl: 3 } },
    'Shennong Reach': { plus: 'Hold 60%+ at the Opening Bell: gain 2 Solvency.', minus: 'Tech units get −1 Power here.', m: { inc: { solv: 2 }, pw: [{ f: 'TEC', n: -1 }] } },
    'Wukong Deep': { plus: 'Mobile units get +1 Power here.', minus: 'Max 3 units per player here.', m: { pw: [{ f: 'mobile', n: 1 }], cap: 3 } },
    'Perun': { plus: 'Raids from here deal +1 damage.', minus: 'Every unit here takes 1 damage at the Closing Bell.', m: { raid: 1, burn: 1 } },
    'Balaur': { plus: 'Control moves 10% per Power point here.', minus: 'Units here get −1 Grit (min 1).', m: { ctrl: 10, gr: [{ f: 'all', n: -1 }] } },
    'Baba': { plus: 'Casino units get +1 Power here.', minus: 'Finance units get −1 Power here.', m: { pw: [{ f: 'CAS', n: 1 }, { f: 'FIN', n: -1 }] } },
    'Nova Reach': { plus: 'Sector bonuses and penalties count double here.', minus: 'Off the Books doesn\'t work here.', m: { dbl: true, noOTB: true } },
    'Lustandia': { plus: 'Assets cost 1 less to play here.', minus: 'Raids from here deal no damage.', m: { cost: -1, noRaid: true } },
    'Scrub Yard': { plus: 'When a unit here is destroyed, its owner gains 1 Ƒ.', minus: 'Max 3 units per player here.', m: { scrap: true, cap: 3 } }
  };

  L.KEYWORDS = {
    'Dividend': 'Gain X Ƒ at your Opening Bell.', 'Wager': 'Pay X Ƒ and take the random result. Odds are always shown.',
    'Leverage': 'Power is doubled, but it is destroyed if it takes any damage.', 'Dunce': 'Has 0 Power and can\'t Raid until its controller\'s next Opening Bell.',
    'Audit': 'Reveal a random card from the opponent\'s hand.', 'Insider': 'Look at the next News card.', 'Chrome': 'Counts as an Implant for synergy effects.',
    'Mobile': 'Moves between Colonies for free.', 'Repo': 'When this destroys an enemy unit, take that unit\'s Gear.', 'Liquidate': 'Destroy one of your own units.',
    'Raid': 'Damage Solvency by being unopposed in a Colony.', 'Blockade': 'Enemy units can\'t be played into, moved into, or conquer that Colony.',
    'Hostile Takeover': 'Pay extra to permanently take an enemy unit.', 'Hire': 'Pay a Floor card\'s printed Ƒ plus inflation and play it immediately.',
    'Severance': 'When destroyed, its owner gains X Ƒ.', 'Armor': 'Each time this takes damage, reduce it by X.', 'Union': '+1 Power for each other friendly unit in this Colony.',
    'Overtime': 'At Closing Bell, +2 Power, then takes 2 damage after the Clash.', 'Off the Books': 'Can\'t be targeted by enemy Contracts or Audits until it deals or takes damage.',
    'Recall': 'Return a unit to its owner\'s hand.', 'Ignores Armor': 'This unit\'s damage isn\'t reduced by Armor.', 'Embezzle': 'When this Raids, gain X Ƒ.', 'Swarm': '+1 Power for each other friendly Drone.'
  };
})(window.LIQ = window.LIQ || {});
