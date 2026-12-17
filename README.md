# LIQUIDATION — Flesh Market card battler (rulebook v0.1)

Open `index.html` in a browser. No build step, no dependencies.

| File | What it holds |
| --- | --- |
| `js/cards.js` | All 130 cards (100 Portfolio + 30 Mercenary), 12 News cards, Colony names, keyword glossary. One line per card — edit text/costs/stats here. |
| `js/engine.js` | Rules engine: Opening Bell / Trading Floor / Closing Bell, Clash, Raid, Control, Conquest, Sector Index, Positions + Margin Calls, the Floor + inflation, Wagers, every card effect (`FX` map). UI-agnostic. |
| `js/ai.js` | AI opponent: easy (random), medium (heuristics), hard (simulates each move through a Closing Bell). |
| `js/render.js` | Card frame (TCG layout, 63:88) + board unit chips. |
| `js/net.js` | Online play: lockstep (decisions only, resend on loss, resume after reload) over one of two connections: the claude.ai artifact `room`, or direct browser-to-browser PeerJS join codes on any other website. |
| `lib/peerjs.min.js` | PeerJS 1.5.5 (MIT, see `lib/PEERJS-LICENSE.txt`), loaded only when the game runs off claude.ai. |
| `.github/workflows/pages.yml` | Publishes the game to GitHub Pages on every push to `main`. |
| `js/fx.js` | Transition screens (LIQUIDATION title, Opening/Closing Bell, Trading Floor sweep), cards flying from hand to board, step-by-step Closing Bell. Click a full-screen transition to skip it. |
| `js/ui.js` | Setup (vs AI Easy/Medium/Hard, or Online host/join), match board, card gallery. |
| `js/art.js` | **Art registry.** `window.LIQ_ART['SY-04'] = 'art/SY-04.png';` Art window is 4:3 (≈96×72 pixel art, nearest-neighbor scaled). |
| `css/liquidation.css` | All styling, incl. rarity frames (C plain, U dashed, R gold, E neon flicker, L marquee, P glitch) and CRT foil. |

Headless test: the engine runs in Node if you set `globalThis.window = globalThis` and require cards/engine/ai.

## Round structure (v2)
Each round: shared Opening Bell (both refill/draw/heal, one Floor refresh, one News card) -> Trading Floor where players
alternate ONE action each (play, Hire, Redeploy, open Position, Liquidate, or Pass; closing a Position is free) until both
pass in a row -> one shared Closing Bell (Clash, Raids for both sides, Control, Conquest, hype/crash, Margin Calls).
Initiative alternates each round. "Per turn" limits (1 Hire, 1 Liquidate, Loaded Dice, Firmware) are per round.

## Match setup
After the LIQUIDATION title screen, a coin flip decides who goes first. The host (or you, against The Algorithm) is
always heads; the other player is tails. The flip uses the browser's cryptographic random source and is decided before
the animation plays. The winner takes initiative in round 1 and picks a Title first from the 4 Titles; the other player
picks from the 3 left, so both players always hold different Titles. Then the first Opening Bell rings. There is no
signing bonus and no first-Hire rule, and no Title gives Ƒ at the start of the match. The Seat has Floor Priority:
each round its holder's opponent can't Hire until the holder has Hired or passed.
The round-1 initiative player starts with 6 cards instead of 5.

## Online play
Host picks Online -> Host a match and shares the 5-letter code; the other player opens the same page, picks Online -> Join.
- **On your own website** (GitHub Pages, Netlify, itch.io, any https host): guests need no account. Browsers connect
  directly with WebRTC; PeerJS's free public server is only used to introduce the two browsers. A few strict corporate or
  school networks block direct connections — if a match never connects, try another network.
- **On the claude.ai artifact**: uses the artifact's live room. Both players need claude.ai access to the artifact.
- Opened as a local file (file://), the game offers vs-AI only.
- A player who reloads mid-match picks Online -> Resume and the match continues where it was.

## Publishing (GitHub Pages, automatic)
1. Create a public GitHub repo and push this folder to `main`.
2. Repo Settings -> Pages -> Build and deployment -> Source: **GitHub Actions**.
3. Every push to `main` republishes the site at `https://<user>.github.io/<repo>/` (takes about a minute).

## Rules the code had to interpret (rulebook v0.1 is silent or ambiguous)
- Clash damage is auto-split by the engine (focus-fires to kill the most valuable units) instead of the owner choosing the split.
- A hired Floor card is replaced right away so the Floor stays at 5.
- Mobile "free moves at Closing Bell" are done during the Trading Floor (click a Mobile unit: Redeploy costs 0).
- Conquest: 90%+ at two Closing Bells in a row (one Closing Bell per round now).
- Raids happen for both players at every Closing Bell.
- Ƒ gained outside your own Trading Floor (Severance, Embezzle, Director, Tax Booth) is stored as Savings and added at your next refill.
- Extortion's 2 Ƒ comes out of the opponent's current Ƒ and goes to you.
- Slot Machine Bank: only the owner bets, at their own Opening Bell.
- VP of Acquisitions returns the unit at the end of Closing Bell (so it fights for you once).
- Recalled Mercenaries go to the Market discard (they can't enter a hand).
