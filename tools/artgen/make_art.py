"""Render LIQUIDATION card art: one 64x48 PNG per card into liquidation/art/, plus js/art.js."""
import random, os, sys, json, re
sys.path.insert(0, os.path.dirname(__file__))
from pix import bg, Layer, mix
import subjects as S

FAC = {'CO': '#5fd3ff', 'SY': '#ff3b5c', 'VO': '#b77bff', 'GU': '#ffb52e', 'NE': '#39ff7a', 'MR': '#d8d8c8'}

C = lambda bgk, **d: ('char', bgk, d)
ART = {
    # ---------------- Coalition
    'CO-01': C('corridor', outfit='uniform', oc='navy', hair='cap', hat_c='#1c2a4a', eyes='normal', acc='badge', prop='baton', skin=2),
    'CO-02': C('office', outfit='suit', oc='grey', hair='short', hair_c='brown', eyes='glasses', prop='clipboard', tie='#1c6a9a', skin=0),
    'CO-03': C('street', outfit='jacket', oc='black', hair='slick', hair_c='white', eyes='shades', lens='#3bf0ff', prop='pistol', skin=1),
    'CO-04': ('drone', 'corridor', dict(c='#3a6a8a', eye='#5fd3ff', shield=True, r=10)),
    'CO-05': C('office', outfit='coat', oc='tan', hair='fedora', hat_c='#5a4a2a', band='#2a2420', eyes='normal', mouth='mustache', hair_c='brown', prop='magnifier', skin=3),
    'CO-06': C('office', outfit='suit', oc='navy', hair='short', hair_c='grey', eyes='glasses', prop='briefcase', pc='#1c2a4a', tie='#5fd3ff', skin=1),
    'CO-07': C('office', outfit='suit', oc='teal', hair='bun', hair_c='black', eyes='glasses', prop='tablet', tie='#e8b64a', skin=4),
    'CO-08': C('corridor', outfit='uniform', oc='steel', hair='helmet', hat_c='#2a3a4a', emblem='#5fd3ff', eyes='visor', vc='#5fd3ff', acc='badge', prop='tablet', skin=2),
    'CO-09': C('vault', outfit='suit', oc='black', hair='tophat', eyes='monocle', mouth='flat', prop='gavel', tie='#5fd3ff', skin=0),
    'CO-10': C('corridor', outfit='armor', oc='steel', hair='helmet', hat_c='#3a4a5a', eyes='visor', vc='#ffb52e', prop='rifle', skin=2),
    'CO-11': C('space', outfit='armor', oc='blue', hair='helmet', hat_c='#1c4a8a', emblem='#5fd3ff', eyes='visor', vc='#ff3b5c', prop='shield', big=True, skin=3),
    'CO-12': C('vault', outfit='robe', oc='white', hair='slick', hair_c='grey', eyes='shades', lens='#e8b64a', acc='chain', prop='gavel', skin=0, legend=True),
    'CO-13': ('item', 'pedestal', 'plating'), 'CO-14': ('item', 'pedestal', 'badge'),
    'CO-15': ('icon', 'dossier', 'shield'), 'CO-16': ('icon', 'dossier', 'barrier'), 'CO-17': ('icon', 'dossier', 'siren'), 'CO-18': ('icon', 'dossier', 'map'),
    'CO-19': ('bld', 'skyline', 'tower'), 'CO-20': ('bld', 'skyline', 'booth'),
    # ---------------- Syndicate
    'SY-01': C('street', outfit='hoodie', oc='purple', hair='hood', eyes='shades', lens='#ff3bd0', prop='cash', skin=2),
    'SY-02': C('street', outfit='suit', oc='red', hair='slick', hair_c='black', eyes='shades', mouth='grin', acc='chain', prop='cash', tie='#141418', skin=1),
    'SY-03': C('street', outfit='tank', oc='black', hair='mohawk', hair_c='pink', eyes='normal', mouth='smirk', acc='scar', prop='baton', pc='#6a3a1a', skin=3),
    'SY-04': C('street', outfit='coat', oc='black', hair='fedora', band='#b3122e', eyes='shades', prop='briefcase', pc='#2a1a0a', skin=2),
    'SY-05': C('office', outfit='suit', oc='grey', hair='slick', hair_c='brown', eyes='normal', mouth='smirk', acc='earpiece', prop='phone', pc='#39ff7a', skin=0),
    'SY-06': C('dock', outfit='jacket', oc='brown', hair='cap', hat_c='#2a2a30', emblem='#ff3b5c', eyes='normal', mouth='beard', hair_c='black', prop='box', skin=2),
    'SY-07': C('office', outfit='suit', oc='black', hair='slick', hair_c='black', eyes='shades', prop='tablet', pc='#3a0a14', tie='#ff3b5c', skin=1),
    'SY-08': C('street', outfit='suit', oc='white', hair='long', hair_c='black', eyes='shades', acc='chain', prop='pistol', tie='#b3122e', skin=3),
    'SY-09': C('street', outfit='suit', oc='black', hair='none', eyes='shades', mouth='flat', prop='pistol', tie='#ff3b5c', skin=0),
    'SY-10': C('casino', outfit='suit', oc='crimson', hair='fedora', hat_c='#141418', band='#e8b64a', eyes='normal', mouth='cigar', acc=['chain', 'rose'], tie='#e8b64a', skin=1, big=True, legend=True),
    'SY-11': ('item', 'pedestal', 'knuckles'),
    'SY-12': ('icon', 'dossier', 'chartdown'), 'SY-13': ('icon', 'dossier', 'cashstack'), 'SY-14': ('icon', 'dossier', 'photo'), 'SY-15': ('icon', 'dossier', 'pump'),
    'SY-16': ('icon', 'dossier', 'phone_red'), 'SY-17': ('icon', 'dossier', 'bat'), 'SY-18': ('icon', 'dossier', 'vise'), 'SY-19': ('icon', 'dossier', 'takeover'),
    'SY-20': ('bld', 'skyline', 'garage'),
    # ---------------- Void
    'VO-01': ('drone', 'server', dict(c='#6a5a4a', eye='#ffb52e', rust=True, r=7)),
    'VO-02': ('drone', 'office', dict(c='#5a4a8a', eye='#39ff7a', coin=True, r=9)),
    'VO-03': ('bot', 'server', dict(c='#6a5a8a')),
    'VO-04': ('rat', 'server', {}),
    'VO-05': C('lab', outfit='coat', oc='white', hair='short', hair_c='black', eyes='cyber', vc='#b77bff', mouth='mask', prop='syringe', pc='#b77bff', skin=1),
    'VO-06': ('drone', 'space', dict(c='#4a2a5a', eye='#ff3b5c', guns=True, r=10)),
    'VO-07': C('lab', outfit='coat', oc='green', hair='helmet', hat_c='#1c4a2a', eyes='visor', vc='#39ff7a', mouth='mask', prop='syringe', skin=5),
    'VO-08': C('server', outfit='jacket', oc='violet', hair='antenna', hair_c='cyan', eyes='goggles', prop='remote', skin=2, minis=True),
    'VO-09': ('swarm', 'space', dict(c='#6a3a8a', eye='#ff3b5c', n=9)),
    'VO-10': ('mech', 'factory', dict(c='#4a3a6a', eye='#b77bff')),
    'VO-11': C('space', outfit='flight', oc='violet', hair='helmet', hat_c='#e8e8ee', emblem='#b77bff', eyes='visor', vc='#b77bff', skin=2, portal=True),
    'VO-12': ('overseer', 'server', {}),
    'VO-13': ('item', 'pedestal', 'visor'), 'VO-14': ('item', 'pedestal', 'chip'), 'VO-15': ('item', 'pedestal', 'implant'),
    'VO-16': ('icon', 'dossier', 'progress'), 'VO-17': ('icon', 'dossier', 'eye'), 'VO-18': ('icon', 'dossier', 'cpu'), 'VO-19': ('icon', 'dossier', 'disk'), 'VO-20': ('icon', 'dossier', 'lightning'),
    # ---------------- Guild
    'GU-01': C('dock', outfit='overalls', oc='brown', hair='cap', hat_c='#ffb52e', emblem='#141418', eyes='normal', prop='box', skin=3),
    'GU-02': C('factory', outfit='overalls', oc='amber', hair='hardhat', eyes='normal', mouth='smirk', prop='wrench', skin=1),
    'GU-03': C('dock', outfit='jacket', oc='blue', hair='beanie', hat_c='#b3122e', eyes='normal', mouth='beard', hair_c='red', prop='hook', skin=0),
    'GU-04': C('mine', outfit='overalls', oc='brown', hair='hardhat', lamp=True, eyes='normal', prop='pickaxe', skin=4),
    'GU-05': C('mine', outfit='jacket', oc='amber', hair='hardhat', hat_c='#e8e8ea', lamp=True, eyes='normal', mouth='mustache', hair_c='grey', prop='clipboard', skin=2),
    'GU-06': C('dock', outfit='jacket', oc='olive', hair='cap', hat_c='#b3122e', emblem='#ffb52e', eyes='normal', mouth='smirk', prop='megaphone', skin=3),
    'GU-07': C('factory', outfit='vest', oc='hivis', hair='short', hair_c='blond', eyes='glasses', prop='clipboard', skin=0),
    'GU-08': C('space', outfit='flight', oc='amber', hair='helmet', hat_c='#ffb52e', eyes='goggles', mouth='smirk', skin=2),
    'GU-09': C('mine', outfit='suit', oc='amber', hair='tophat', band='#ffb52e', eyes='monocle', mouth='cigar', acc='chain', tie='#141418', skin=1),
    'GU-10': C('office', outfit='suit', oc='gold', hair='slick', hair_c='blond', eyes='shades', lens='#ffb52e', mouth='smirk', prop='briefcase', pc='#141418', tie='#141418', skin=0),
    'GU-11': C('vault', outfit='robe', oc='amber', hair='crown', hair_c='black', eyes='normal', mouth='smirk', acc='chain', prop='cash', skin=3),
    'GU-12': C('dock', outfit='robe', oc='brown', hair='hood', eyes='glow', vc='#ffb52e', acc='chain', prop='gavel', skin=4, big=True, legend=True),
    'GU-13': ('item', 'pedestal', 'card'), 'GU-14': ('item', 'pedestal', 'exo'), 'GU-15': ('item', 'pedestal', 'truck'),
    'GU-16': ('icon', 'dossier', 'crates'), 'GU-17': ('icon', 'dossier', 'links'), 'GU-18': ('icon', 'dossier', 'strike'),
    'GU-19': ('bld', 'skyline', 'capsules'), 'GU-20': ('bld', 'skyline', 'refinery'),
    # ---------------- Neutral
    'NE-01': C('office', outfit='jacket', oc='cream', hair='messy', hair_c='brown', eyes='tired', prop='mug', skin=1),
    'NE-02': C('factory', outfit='vest', oc='hivis', hair='cap', hat_c='#d9e02a', emblem='#141418', eyes='tired', prop='box', skin=3),
    'NE-03': C('casino', outfit='vest', oc='black', hair='slick', hair_c='black', eyes='normal', mouth='smirk', acc='bowtie', prop='cards', skin=2),
    'NE-04': C('street', outfit='armor', oc='olive', hair='helmet', hat_c='#3a4a2a', eyes='normal', mouth='flat', acc='scar', prop='rifle', skin=3),
    'NE-05': C('casino', outfit='suit', oc='black', hair='none', eyes='shades', mouth='flat', acc='earpiece', prop='phone', pc='#ffd36b', tie='#39ff7a', skin=4),
    'NE-06': C('casino', outfit='suit', oc='purple', hair='slick', hair_c='blond', eyes='shades', lens='#ffd36b', mouth='grin', acc='chain', prop='dice', tie='#ffd36b', skin=0),
    'NE-07': ('slotbot', 'casino', {}),
    'NE-08': C('casino', outfit='robe', oc='crimson', hair='slick', hair_c='white', eyes='monocle', mouth='cigar', acc='chain', prop='drink', skin=1, big=True, legend=True),
    'NE-09': ('item', 'pedestal', 'watch'), 'NE-10': ('item', 'pedestal', 'ring'),
    'NE-11': ('icon', 'dossier', 'dice'), 'NE-12': ('icon', 'dossier', 'coin'), 'NE-13': ('icon', 'dossier', 'hush'), 'NE-14': ('icon', 'dossier', 'magnifier'), 'NE-15': ('icon', 'dossier', 'chips'),
    'NE-16': ('bld', 'skyline', 'slots'),
    'NE-17': ('bld', 'throne', 'throne'), 'NE-18': ('bld', 'throne', 'ticker'), 'NE-19': ('bld', 'throne', 'certificate'), 'NE-20': ('bld', 'throne', 'podium'),
    # ---------------- Mercenary
    'MR-01': C('dock', outfit='tank', oc='grey', hair='bandana', hat_c='#1c4a8a', eyes='normal', prop='wrench', skin=4),
    'MR-02': C('street', outfit='armor', oc='white', hair='helmet', hat_c='#e8e8ee', eyes='normal', acc='cross', prop='medkit', skin=1),
    'MR-03': C('street', outfit='suit', oc='black', hair='none', eyes='shades', mouth='flat', acc='earpiece', tie='#141418', skin=3, big=True),
    'MR-04': C('server', outfit='hoodie', oc='grey', hair='hood', eyes='visor', vc='#39ff7a', prop='laptop', skin=0),
    'MR-05': C('space', outfit='flight', oc='olive', hair='helmet', hat_c='#9aa2aa', eyes='goggles', mouth='smirk', prop='wrench', skin=2),
    'MR-06': C('factory', outfit='overalls', oc='brown', hair='welder', prop='torch', skin=2),
    'MR-07': C('office', outfit='suit', oc='grey', hair='fedora', hat_c='#4a4e58', band='#141418', eyes='shades', prop='phone', pc='#ff3b5c', skin=1),
    'MR-08': C('corridor', outfit='armor', oc='black', hair='helmet', hat_c='#2a2a30', eyes='visor', vc='#ff3b5c', prop='rifle', skin=2, big=True),
    'MR-09': C('street', outfit='coat', oc='brown', hair='wide', eyes='normal', mouth='beard', hair_c='grey', prop='rifle', skin=2),
    'MR-10': C('factory', outfit='jacket', oc='steel', hair='cap', hat_c='#ffb52e', emblem='#141418', eyes='goggles', prop='wrench', skin=4),
    'MR-11': C('space', outfit='armor', oc='olive', hair='helmet', hat_c='#4a5a2a', eyes='visor', vc='#ffb52e', prop='launcher', skin=3, big=True),
    'MR-12': C('office', outfit='suit', oc='navy', hair='short', hair_c='black', eyes='glasses', prop='tablet', tie='#39ff7a', skin=4),
    'MR-13': C('street', outfit='armor', oc='crimson', hair='mohawk', hair_c='red', eyes='cyber', vc='#ff3b5c', acc='scar', prop='rifle', skin=2, big=True),
    'MR-14': ('ghost', 'space', {}),
    'MR-15': ('item', 'pedestal', 'parts'), 'MR-16': ('item', 'pedestal', 'syringe'), 'MR-17': ('item', 'pedestal', 'cloak'), 'MR-18': ('item', 'pedestal', 'jetpack'),
    'MR-19': ('icon', 'dossier', 'contract'), 'MR-20': ('icon', 'dossier', 'beacon'), 'MR-21': ('icon', 'dossier', 'smoke'), 'MR-22': ('icon', 'dossier', 'bomb'),
    'MR-23': ('icon', 'dossier', 'crosshair'), 'MR-24': ('icon', 'dossier', 'bubble'), 'MR-25': ('icon', 'dossier', 'drop'), 'MR-26': ('icon', 'dossier', 'parachute'),
    'MR-27': ('icon', 'dossier', 'fire'),
    'MR-28': ('bld', 'skyline', 'barracks'), 'MR-29': ('bld', 'skyline', 'armory'), 'MR-30': ('bld', 'skyline', 'safehouse'),
}


def render(cid):
    kind, bgk, d = ART[cid]
    fac = FAC[cid[:2]]
    R = random.Random(cid)
    L = bg(bgk, R, fac)
    if kind == 'char':
        if d.get('portal'):
            import math
            L.glow(32, 20, 24, '#b77bff', .55)
            for k in range(220):
                a = k * 0.21; r = 10 + (k % 40) * .3
                L.set(32 + math.cos(a) * r * 1.3, 20 + math.sin(a) * r, ['#b77bff', '#e0bfff', '#6a2a9a'][k % 3])
        L.glow(32, 26, 24, fac, .3 if not d.get('legend') else .45)
        if d.get('legend'):
            for k in range(14): L.set(R.randint(2, 61), R.randint(2, 30), '#ffe39a')
        sub = S.char(d)
        if d.get('minis'):
            sw = S.swarm(dict(c='#5a3a7a', eye='#3bf0ff', n=4, seed=4))
            for y in range(sw.h):
                for x in range(sw.w):
                    if 14 < x < 50: sw.px[y][x] = None
            L.paste(sw)
    elif kind == 'drone': L.glow(32, 22, 22, fac, .3); sub = S.drone(d)
    elif kind == 'swarm': L.glow(32, 22, 28, fac, .3); sub = S.swarm(d)
    elif kind == 'mech': L.glow(32, 26, 26, fac, .3); sub = S.mech(d)
    elif kind == 'rat': L.glow(32, 30, 22, fac, .3); sub = S.rat(d)
    elif kind == 'bot': L.glow(32, 26, 22, fac, .3); sub = S.bot(d)
    elif kind == 'overseer': sub = S.overseer(d)
    elif kind == 'slotbot': sub = S.slotbot(d)
    elif kind == 'ghost': L.glow(32, 26, 26, '#3bf0ff', .35); sub = S.ghost(d)
    elif kind == 'item': sub = S.item(d)
    elif kind == 'icon': sub = S.icon(d)
    elif kind == 'bld': sub = S.building(d)
    L.paste(sub)
    # faint scanlines tie everything to the terminal look
    for y in range(0, 48, 2):
        for x in range(64):
            c = L.px[y][x]
            if c: L.px[y][x] = tuple(int(v * .9) for v in c)
    return L


if __name__ == '__main__':
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    ids = sorted(ART)
    for cid in ids:
        render(cid).image().save(os.path.join(out, cid + '.png'))
    print(len(ids), 'cards rendered')
