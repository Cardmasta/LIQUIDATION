"""Subject drawers for LIQUIDATION card art. Each returns a Layer (transparent where empty)."""
import math
from pix import Layer, shade, mix, W, H

SKIN = ['#f1c7a0', '#d9a57a', '#b07a52', '#8a5a3a', '#5a3a26', '#c8d0d8']  # last: pale synth
HAIR = {'black': '#16121a', 'brown': '#4a2a14', 'blond': '#d9b45a', 'grey': '#9a9aa2', 'white': '#e8e8ee', 'red': '#a8341c', 'pink': '#ff3bd0', 'cyan': '#3bf0ff', 'green': '#39ff7a'}
OUTFIT = {
    'navy': '#1c2a4a', 'black': '#18181e', 'grey': '#4a4e58', 'red': '#8a1222', 'white': '#d8dce0', 'teal': '#1c5a5a', 'tan': '#8a6a3a',
    'purple': '#4a1c6a', 'brown': '#5a3a1c', 'blue': '#1c4a8a', 'olive': '#4a5a2a', 'gold': '#b8862a', 'amber': '#c87a1a', 'steel': '#5a6a7a',
    'hivis': '#d9e02a', 'green': '#1c6a3a', 'crimson': '#a8102a', 'violet': '#6a2a9a', 'cream': '#d9c8a0'
}


def char(d):
    """humanoid bust. d keys: skin, outfit, oc(outfit color), hair, hc, eyes, mouth, acc, prop, tie, x"""
    L = Layer()
    cx = d.get('x', 32)
    sk = SKIN[d.get('skin', 1)]
    oc = OUTFIT.get(d.get('oc', 'grey'), d.get('oc', '#4a4e58'))
    outfit = d.get('outfit', 'suit')
    big = d.get('big', False)
    tw = 30 if big else 26
    # torso
    L.trap(cx, 29, tw - 8, tw, 19, oc, shade(oc, .65), shade(oc, 1.25))
    if outfit == 'suit':
        L.trap(cx, 29, 4, 8, 10, '#e8e8ea')
        tie = d.get('tie', '#8a1222')
        L.vline(cx - 1, 30, 37, tie); L.vline(cx, 30, 37, tie)
        L.line(cx - 4, 29, cx - 1, 37, shade(oc, .5)); L.line(cx + 3, 29, cx, 37, shade(oc, .5))
    elif outfit == 'armor':
        L.trap(cx, 30, tw - 10, tw - 4, 9, shade(oc, 1.3), shade(oc, .8))
        L.hline(cx - 9, cx + 8, 39, shade(oc, .5)); L.hline(cx - 10, cx + 9, 43, shade(oc, .5))
        L.rect(cx - tw // 2 - 1, 29, 6, 5, shade(oc, 1.4)); L.rect(cx + tw // 2 - 5, 29, 6, 5, shade(oc, 1.1))
    elif outfit == 'coat':
        L.line(cx - 1, 30, cx - 5, 47, shade(oc, .6)); L.line(cx, 30, cx + 4, 47, shade(oc, .6))
        L.rect(cx - 2, 30, 4, 4, '#2a2a2a')
    elif outfit == 'overalls':
        L.rect(cx - 6, 34, 12, 14, OUTFIT['blue']); L.vline(cx - 5, 29, 34, OUTFIT['blue']); L.vline(cx + 4, 29, 34, OUTFIT['blue'])
        L.set(cx - 5, 35, '#e8b64a'); L.set(cx + 4, 35, '#e8b64a')
    elif outfit == 'jacket':
        L.vline(cx, 30, 47, shade(oc, .5)); L.rect(cx - 3, 29, 6, 2, shade(oc, 1.4))
        L.trap(cx, 29, 4, 6, 5, '#2a2a30')
    elif outfit == 'robe':
        L.trap(cx, 29, 8, 12, 19, shade(oc, 1.3))
        L.vline(cx, 29, 47, '#e8b64a')
        L.rect(cx - tw // 2, 29, tw, 3, '#e8b64a')
    elif outfit == 'uniform':
        L.vline(cx, 31, 47, '#e8b64a')
        for y in (34, 38, 42): L.set(cx, y, '#ffe39a')
        L.rect(cx - tw // 2 + 1, 29, 6, 2, '#e8b64a'); L.rect(cx + tw // 2 - 7, 29, 6, 2, '#e8b64a')
    elif outfit == 'vest':
        L.trap(cx, 29, 6, 10, 19, '#e8e8ea')
        L.set(cx - 1, 30, '#8a1222'); L.set(cx, 30, '#8a1222'); L.set(cx - 2, 30, '#8a1222'); L.set(cx + 1, 30, '#8a1222')
    elif outfit == 'hoodie':
        L.trap(cx, 29, 10, 12, 4, shade(oc, 1.2)); L.rect(cx - 4, 40, 8, 5, shade(oc, .7))
    elif outfit == 'flight':
        L.line(cx - 6, 30, cx + 6, 46, shade(oc, .6))
        L.rect(cx + 4, 33, 4, 3, '#ff7a1c'); L.rect(cx - 8, 36, 3, 3, '#3bf0ff')
    elif outfit == 'tank':
        L.trap(cx, 29, tw - 8, tw, 19, sk, shade(sk, .8))
        L.trap(cx, 32, 10, 14, 16, oc, shade(oc, .7))
    # arms hint
    L.rect(cx - tw // 2 - 1, 34, 3, 14, shade(oc, .85)); L.rect(cx + tw // 2 - 2, 34, 3, 14, shade(oc, .6))
    # neck + head
    L.rect(cx - 2, 25, 4, 5, shade(sk, .8))
    hx0, hy0 = cx - 6, 12
    L.rect(hx0, hy0, 12, 13, sk); L.rect(hx0 + 9, hy0, 3, 13, shade(sk, .82)); L.rect(hx0 + 1, hy0 + 12, 10, 1, shade(sk, .75))
    L.set(hx0 - 1, hy0 + 6, shade(sk, .9)); L.set(hx0 + 12, hy0 + 6, shade(sk, .75))
    # eyes
    eyes = d.get('eyes', 'normal')
    ey = hy0 + 6
    if eyes == 'normal':
        L.set(hx0 + 3, ey, '#141418'); L.set(hx0 + 8, ey, '#141418'); L.hline(hx0 + 2, hx0 + 4, ey - 2, shade(sk, .6)); L.hline(hx0 + 7, hx0 + 9, ey - 2, shade(sk, .6))
    elif eyes == 'shades':
        L.hline(hx0 + 1, hx0 + 10, ey, '#0a0a0e'); L.rect(hx0 + 2, ey, 3, 2, '#0a0a0e'); L.rect(hx0 + 7, ey, 3, 2, '#0a0a0e'); L.set(hx0 + 2, ey, d.get('lens', '#5a7a9a')); L.set(hx0 + 7, ey, d.get('lens', '#5a7a9a'))
    elif eyes == 'visor':
        vc = d.get('vc', '#3bf0ff'); L.rect(hx0, ey - 1, 12, 3, '#0a0a0e'); L.hline(hx0 + 1, hx0 + 10, ey, vc)
    elif eyes == 'cyber':
        L.set(hx0 + 3, ey, '#141418'); L.rect(hx0 + 7, ey - 1, 3, 3, '#2a2a30'); L.set(hx0 + 8, ey, d.get('vc', '#ff3b5c'))
    elif eyes == 'glasses':
        L.rect(hx0 + 2, ey - 1, 3, 3, '#c8d0d8'); L.rect(hx0 + 7, ey - 1, 3, 3, '#c8d0d8'); L.set(hx0 + 3, ey, '#141418'); L.set(hx0 + 8, ey, '#141418'); L.hline(hx0 + 5, hx0 + 6, ey - 1, '#c8d0d8')
    elif eyes == 'monocle':
        L.set(hx0 + 3, ey, '#141418'); L.rect(hx0 + 7, ey - 1, 3, 3, '#e8b64a'); L.set(hx0 + 8, ey, '#141418'); L.vline(hx0 + 9, ey + 2, ey + 6, '#e8b64a')
    elif eyes == 'glow':
        L.set(hx0 + 3, ey, d.get('vc', '#39ff7a')); L.set(hx0 + 8, ey, d.get('vc', '#39ff7a')); L.set(hx0 + 4, ey, d.get('vc', '#39ff7a')); L.set(hx0 + 7, ey, d.get('vc', '#39ff7a'))
    elif eyes == 'goggles':
        L.rect(hx0, ey - 1, 12, 1, '#3a2a1a'); L.rect(hx0 + 1, ey - 1, 4, 3, '#5a4a2a'); L.rect(hx0 + 7, ey - 1, 4, 3, '#5a4a2a'); L.set(hx0 + 2, ey, '#ffb52e'); L.set(hx0 + 8, ey, '#ffb52e')
    elif eyes == 'tired':
        L.set(hx0 + 3, ey, '#141418'); L.set(hx0 + 8, ey, '#141418'); L.hline(hx0 + 2, hx0 + 4, ey + 1, shade(sk, .7)); L.hline(hx0 + 7, hx0 + 9, ey + 1, shade(sk, .7))
    # mouth
    m = d.get('mouth', 'flat'); my = hy0 + 10
    if m == 'flat': L.hline(hx0 + 4, hx0 + 7, my, shade(sk, .55))
    elif m == 'smirk': L.hline(hx0 + 4, hx0 + 7, my, shade(sk, .55)); L.set(hx0 + 8, my - 1, shade(sk, .55))
    elif m == 'grin': L.hline(hx0 + 3, hx0 + 8, my, '#f0f0f0'); L.set(hx0 + 7, my, '#e8b64a')
    elif m == 'cigar': L.hline(hx0 + 4, hx0 + 6, my, shade(sk, .55)); L.hline(hx0 + 7, hx0 + 12, my, '#6a3a1a'); L.set(hx0 + 13, my, '#ff7a1c'); L.set(hx0 + 13, my - 2, '#7a7a7a'); L.set(hx0 + 14, my - 4, '#5a5a5a')
    elif m == 'mask': L.rect(hx0, hy0 + 8, 12, 5, '#c8d0d8'); L.hline(hx0 + 1, hx0 + 10, hy0 + 10, '#9aa2aa')
    elif m == 'beard': L.rect(hx0, hy0 + 9, 12, 4, HAIR.get(d.get('hair_c', 'brown'), '#4a2a14')); L.hline(hx0 + 4, hx0 + 7, my, shade(sk, .55))
    elif m == 'mustache': L.hline(hx0 + 3, hx0 + 8, my - 1, HAIR.get(d.get('hair_c', 'grey'), '#9a9aa2'))
    # hair / hats
    hc = HAIR.get(d.get('hair_c', 'black'), d.get('hair_c', '#16121a'))
    hair = d.get('hair', 'short')
    if hair == 'short': L.rect(hx0 - 1, hy0 - 1, 14, 4, hc); L.rect(hx0 - 1, hy0 + 3, 2, 3, hc)
    elif hair == 'slick': L.rect(hx0 - 1, hy0 - 1, 14, 3, hc); L.hline(hx0, hx0 + 11, hy0 - 2, shade(hc, 1.4)); L.set(hx0 + 2, hy0 + 2, hc)
    elif hair == 'long': L.rect(hx0 - 1, hy0 - 1, 14, 4, hc); L.rect(hx0 - 2, hy0 + 2, 3, 13, hc); L.rect(hx0 + 11, hy0 + 2, 3, 13, hc)
    elif hair == 'mohawk': L.rect(hx0 + 4, hy0 - 5, 4, 6, hc); L.rect(hx0 + 5, hy0 - 6, 2, 1, shade(hc, 1.3))
    elif hair == 'bun': L.rect(hx0 - 1, hy0 - 1, 14, 4, hc); L.circle(cx, hy0 - 3, 3, hc)
    elif hair == 'messy':
        L.rect(hx0 - 1, hy0 - 1, 14, 4, hc)
        for x in range(hx0 - 1, hx0 + 13, 2): L.set(x, hy0 - 2, hc)
    elif hair == 'cap':
        c = d.get('hat_c', '#1c2a4a'); L.rect(hx0 - 1, hy0 - 2, 14, 5, c); L.rect(hx0 + 6, hy0 + 2, 10, 2, shade(c, .7)); L.rect(hx0 + 4, hy0 - 1, 4, 2, d.get('emblem', '#e8b64a'))
    elif hair == 'beanie':
        c = d.get('hat_c', '#8a1222'); L.rect(hx0 - 1, hy0 - 3, 14, 6, c); L.hline(hx0 - 1, hx0 + 12, hy0 + 2, shade(c, .7)); L.set(cx, hy0 - 4, shade(c, 1.4))
    elif hair == 'fedora':
        c = d.get('hat_c', '#2a2420'); L.rect(hx0 - 4, hy0 + 1, 20, 2, c); L.rect(hx0, hy0 - 4, 12, 6, c); L.hline(hx0, hx0 + 11, hy0, d.get('band', '#8a1222'))
    elif hair == 'tophat':
        c = d.get('hat_c', '#141418'); L.rect(hx0 - 3, hy0 + 1, 18, 2, c); L.rect(hx0 + 1, hy0 - 8, 10, 10, c); L.hline(hx0 + 1, hx0 + 10, hy0 - 1, d.get('band', '#e8b64a'))
    elif hair == 'helmet':
        c = d.get('hat_c', '#5a6a7a'); L.rect(hx0 - 1, hy0 - 2, 14, 7, c); L.rect(hx0 - 2, hy0 + 2, 2, 8, shade(c, .8)); L.rect(hx0 + 12, hy0 + 2, 2, 8, shade(c, .7)); L.hline(hx0, hx0 + 11, hy0 - 2, shade(c, 1.4))
        if d.get('emblem'): L.rect(hx0 + 4, hy0 - 1, 4, 3, d['emblem'])
    elif hair == 'hardhat':
        c = d.get('hat_c', '#ffb52e'); L.rect(hx0 - 2, hy0 + 1, 16, 2, c); L.rect(hx0, hy0 - 3, 12, 5, c); L.hline(hx0 + 1, hx0 + 10, hy0 - 3, shade(c, 1.3))
        if d.get('lamp'): L.rect(hx0 + 4, hy0 - 2, 4, 3, '#fff8c0')
    elif hair == 'hood':
        c = OUTFIT.get(d.get('oc', 'grey'), '#4a4e58'); L.rect(hx0 - 2, hy0 - 3, 16, 5, c); L.rect(hx0 - 2, hy0 + 2, 3, 12, c); L.rect(hx0 + 11, hy0 + 2, 3, 12, shade(c, .7))
    elif hair == 'bandana':
        c = d.get('hat_c', '#b3122e'); L.rect(hx0 - 1, hy0 - 1, 14, 3, c); L.rect(hx0 + 12, hy0 + 1, 3, 2, c)
    elif hair == 'crown':
        L.rect(hx0 - 1, hy0 - 1, 14, 3, hc)
        L.rect(hx0, hy0 - 4, 12, 3, '#e8b64a')
        for x in (hx0, hx0 + 4, hx0 + 8, hx0 + 11): L.set(x, hy0 - 5, '#ffe39a')
        L.set(hx0 + 6, hy0 - 3, '#ff3b5c')
    elif hair == 'welder':
        c = '#3a3a40'; L.rect(hx0 - 1, hy0 - 2, 14, 15, c); L.rect(hx0 + 1, hy0 + 4, 10, 3, '#0a0a0e'); L.hline(hx0 + 2, hx0 + 9, hy0 + 5, '#39ff7a')
    elif hair == 'wide':
        c = d.get('hat_c', '#5a3a1c'); L.rect(hx0 - 6, hy0 + 1, 24, 2, c); L.rect(hx0 + 1, hy0 - 3, 10, 5, c)
    elif hair == 'antenna':
        L.rect(hx0 - 1, hy0 - 1, 14, 3, hc); L.vline(hx0 + 2, hy0 - 6, hy0 - 1, '#9aa2aa'); L.set(hx0 + 2, hy0 - 7, '#ff3b5c')
    # accessories
    acc = d.get('acc', [])
    if isinstance(acc, str): acc = [acc]
    for a in acc:
        if a == 'chain':
            for i in range(-5, 6): L.set(cx + i, 31 + abs(i) // 2 + (2 if abs(i) < 2 else 0), '#e8b64a' if i % 2 else '#ffe39a')
        elif a == 'badge': L.rect(cx - 9, 35, 3, 3, '#e8b64a'); L.set(cx - 8, 36, '#ffe39a')
        elif a == 'earpiece': L.set(hx0 + 12, hy0 + 6, '#141418'); L.vline(hx0 + 12, hy0 + 7, hy0 + 11, '#5a5a5a')
        elif a == 'scar': L.line(hx0 + 2, hy0 + 3, hx0 + 4, hy0 + 9, '#a8341c')
        elif a == 'cross': L.rect(hx0 + 5, hy0 - 1, 2, 4, '#ff3b5c'); L.rect(hx0 + 4, hy0, 4, 2, '#ff3b5c')
        elif a == 'pin': L.set(cx + 7, 33, '#ff3bd0'); L.set(cx + 8, 33, '#3bf0ff')
        elif a == 'bowtie': L.rect(cx - 3, 29, 2, 2, '#8a1222'); L.rect(cx + 1, 29, 2, 2, '#8a1222'); L.set(cx - 1, 29, '#5a0a14'); L.set(cx, 29, '#5a0a14')
        elif a == 'rose': L.set(cx - 8, 32, '#ff3b5c'); L.set(cx - 7, 33, '#2a7a3a')
    L.outline()
    pr = d.get('prop')
    if pr: L.paste(prop(pr, d.get('pc')), 0, 0)
    return L


def prop(kind, pc=None):
    """hand + held object, drawn at lower-right of a bust centered at x=32"""
    L = Layer()
    hx, hy = 46, 36
    sk = '#d9a57a'
    if kind == 'pistol':
        L.rect(hx - 2, hy - 4, 9, 3, '#2a2a30'); L.rect(hx - 2, hy - 1, 3, 5, '#2a2a30'); L.hline(hx - 2, hx + 6, hy - 4, '#5a5a66'); L.set(hx + 6, hy - 3, '#ffb52e')
        L.rect(hx - 3, hy, 4, 4, sk)
    elif kind == 'rifle':
        L.line(hx - 14, hy + 6, hx + 8, hy - 8, '#2a2a30'); L.line(hx - 14, hy + 7, hx + 8, hy - 7, '#3a3a44'); L.rect(hx - 4, hy - 2, 4, 4, '#1a1a20'); L.set(hx + 8, hy - 8, '#ffb52e'); L.rect(hx - 6, hy + 1, 4, 4, sk)
    elif kind == 'baton':
        L.line(hx - 2, hy + 4, hx + 4, hy - 10, pc or '#2a2a30'); L.line(hx - 1, hy + 4, hx + 5, hy - 10, pc or '#3a3a44'); L.rect(hx - 3, hy + 1, 4, 4, sk)
    elif kind == 'briefcase':
        L.rect(hx - 4, hy - 2, 12, 9, pc or '#4a2a14'); L.hline(hx - 4, hx + 7, hy + 1, shade(pc or '#4a2a14', .6)); L.rect(hx - 1, hy - 4, 6, 2, '#2a1a0a'); L.set(hx + 1, hy + 1, '#e8b64a'); L.rect(hx - 1, hy - 5, 4, 2, sk)
    elif kind == 'clipboard':
        L.rect(hx - 4, hy - 8, 10, 13, '#8a5a2a'); L.rect(hx - 3, hy - 6, 8, 10, '#e8e8e0')
        for y in range(hy - 5, hy + 3, 2): L.hline(hx - 2, hx + 3, y, '#7a7a80')
        L.rect(hx - 1, hy - 9, 4, 2, '#9aa2aa'); L.rect(hx - 5, hy + 2, 4, 4, sk)
    elif kind == 'cash':
        for i in range(3): L.rect(hx - 4 + i, hy - 5 + i * 2, 11, 5, '#3a8a3a'); L.hline(hx - 4 + i, hx + 6 + i, hy - 5 + i * 2, '#8affb6')
        L.set(hx + 1, hy - 1, '#ffe39a'); L.rect(hx - 6, hy, 4, 4, sk)
    elif kind == 'dice':
        L.rect(hx - 3, hy - 6, 7, 7, '#f0f0f0'); L.set(hx - 1, hy - 4, '#ff3b5c'); L.set(hx + 1, hy - 2, '#ff3b5c')
        L.rect(hx + 3, hy - 3, 7, 7, '#f0f0f0'); L.set(hx + 5, hy - 1, '#141418'); L.set(hx + 7, hy + 1, '#141418'); L.set(hx + 6, hy, '#141418')
        L.rect(hx - 4, hy + 1, 5, 4, sk)
    elif kind == 'cards':
        for i, c in enumerate(['#f0f0f0', '#f0f0f0', '#f0f0f0']):
            L.rect(hx - 4 + i * 3, hy - 8 + i, 6, 9, c); L.set(hx - 3 + i * 3, hy - 7 + i, '#ff3b5c' if i % 2 else '#141418')
        L.rect(hx - 4, hy + 1, 5, 4, sk)
    elif kind == 'wrench':
        L.line(hx - 2, hy + 4, hx + 5, hy - 6, '#9aa2aa'); L.rect(hx + 3, hy - 9, 5, 4, '#9aa2aa'); L.set(hx + 5, hy - 8, None); L.rect(hx - 3, hy + 1, 4, 4, sk)
    elif kind == 'knife':
        L.line(hx, hy, hx + 6, hy - 8, '#d8dce0'); L.rect(hx - 2, hy, 3, 4, '#2a1a0a'); L.rect(hx - 3, hy + 2, 4, 3, sk)
    elif kind == 'magnifier':
        L.circle(hx + 2, hy - 6, 4, '#9aa2aa'); L.circle(hx + 2, hy - 6, 3, '#8fd3ff'); L.set(hx + 1, hy - 8, '#ffffff'); L.line(hx - 1, hy - 3, hx - 4, hy + 2, '#4a2a14'); L.rect(hx - 6, hy + 1, 4, 4, sk)
    elif kind == 'phone':
        L.rect(hx - 2, hy - 7, 6, 10, '#141418'); L.rect(hx - 1, hy - 6, 4, 7, pc or '#3bf0ff'); L.rect(hx - 3, hy + 1, 5, 4, sk)
    elif kind == 'tablet':
        L.rect(hx - 6, hy - 7, 12, 9, '#141418'); L.rect(hx - 5, hy - 6, 10, 7, pc or '#1c3a5a')
        L.line(hx - 4, hy - 1, hx - 1, hy - 4, '#39ff7a' if not pc else '#ff3b5c'); L.line(hx - 1, hy - 4, hx + 3, hy - 2, '#39ff7a' if not pc else '#ff3b5c')
        L.rect(hx - 6, hy + 1, 4, 4, sk)
    elif kind == 'syringe':
        L.line(hx - 3, hy + 3, hx + 6, hy - 6, '#d8dce0'); L.line(hx - 1, hy + 2, hx + 4, hy - 3, pc or '#39ff7a'); L.set(hx + 7, hy - 7, '#ffffff'); L.rect(hx - 5, hy + 1, 4, 4, sk)
    elif kind == 'drink':
        L.rect(hx - 2, hy - 6, 6, 8, '#8fd3ff'); L.rect(hx - 1, hy - 3, 4, 4, pc or '#ffb52e'); L.set(hx + 3, hy - 7, '#39ff7a'); L.rect(hx - 4, hy, 4, 4, sk)
    elif kind == 'mug':
        L.rect(hx - 2, hy - 5, 6, 7, '#e8e8ea'); L.rect(hx + 4, hy - 3, 2, 3, '#e8e8ea'); L.hline(hx - 2, hx + 3, hy - 5, '#4a2a14'); L.set(hx, hy - 7, '#9a9aa2'); L.set(hx + 1, hy - 9, '#6a6a72'); L.rect(hx - 4, hy, 4, 4, sk)
    elif kind == 'gavel':
        L.line(hx - 2, hy + 3, hx + 4, hy - 5, '#6a3a1a'); L.rect(hx + 1, hy - 9, 8, 4, '#8a5a2a'); L.hline(hx + 1, hx + 8, hy - 9, '#b07a3a'); L.rect(hx - 4, hy + 1, 4, 4, sk)
    elif kind == 'shield':
        L.rect(hx - 6, hy - 12, 13, 18, '#5a6a7a'); L.rect(hx - 5, hy - 11, 11, 16, '#8a9aaa'); L.rect(hx - 1, hy - 9, 3, 12, '#3bf0ff'); L.rect(hx - 4, hy - 4, 9, 3, '#3bf0ff')
    elif kind == 'pickaxe':
        L.line(hx - 3, hy + 4, hx + 4, hy - 8, '#6a3a1a'); L.line(hx - 2, hy - 9, hx + 9, hy - 5, '#9aa2aa'); L.line(hx - 2, hy - 8, hx + 9, hy - 4, '#6a6a72'); L.rect(hx - 4, hy + 1, 4, 4, sk)
    elif kind == 'box':
        L.rect(hx - 6, hy - 6, 12, 10, '#a8742a'); L.hline(hx - 6, hx + 5, hy - 2, '#6a4a1a'); L.vline(hx, hy - 6, hy + 3, '#6a4a1a'); L.rect(hx - 8, hy, 3, 4, sk)
    elif kind == 'hook':
        L.vline(hx + 2, hy - 12, hy - 2, '#9aa2aa'); L.line(hx + 2, hy - 2, hx + 5, hy + 1, '#9aa2aa'); L.line(hx + 5, hy + 1, hx + 6, hy - 2, '#9aa2aa'); L.rect(hx - 1, hy - 6, 4, 4, sk)
    elif kind == 'megaphone':
        L.trap(hx + 2, hy - 8, 3, 9, 9, '#ff3b5c'); L.rect(hx - 1, hy - 8, 6, 3, '#d8dce0'); L.rect(hx - 4, hy, 4, 4, sk)
    elif kind == 'laptop':
        L.rect(hx - 9, hy - 6, 14, 9, '#2a2a30'); L.rect(hx - 8, hy - 5, 12, 7, '#0a1a10')
        for y in range(hy - 4, hy + 1, 2): L.hline(hx - 7, hx - 7 + (y * 7 % 9), y, '#39ff7a')
        L.rect(hx - 10, hy + 3, 16, 2, '#3a3a44')
    elif kind == 'torch':
        L.line(hx - 2, hy + 3, hx + 4, hy - 5, '#5a5a66'); L.set(hx + 5, hy - 6, '#ffffff'); L.set(hx + 6, hy - 7, '#3bf0ff'); L.set(hx + 7, hy - 6, '#8fd3ff'); L.set(hx + 5, hy - 8, '#3bf0ff'); L.rect(hx - 4, hy + 1, 4, 4, sk)
    elif kind == 'launcher':
        L.rect(hx - 16, hy - 8, 24, 6, '#3a4a2a'); L.hline(hx - 16, hx + 7, hy - 8, '#5a6a3a'); L.rect(hx + 7, hy - 9, 3, 8, '#2a2a30'); L.rect(hx - 8, hy - 2, 4, 4, sk)
    elif kind == 'remote':
        L.rect(hx - 2, hy - 6, 7, 9, '#2a2a30'); L.set(hx, hy - 4, '#ff3b5c'); L.set(hx + 2, hy - 4, '#39ff7a'); L.vline(hx + 3, hy - 11, hy - 7, '#9aa2aa'); L.set(hx + 3, hy - 12, '#ff3b5c'); L.rect(hx - 3, hy + 1, 4, 4, sk)
    elif kind == 'medkit':
        L.rect(hx - 5, hy - 4, 11, 9, '#e8e8ea'); L.rect(hx - 1, hy - 3, 3, 7, '#ff3b5c'); L.rect(hx - 4, hy - 1, 9, 3, '#ff3b5c'); L.rect(hx - 7, hy + 1, 3, 4, sk)
    elif kind == 'chip':
        L.rect(hx - 2, hy - 7, 8, 7, '#1c4a2a'); L.rect(hx, hy - 5, 4, 3, '#39ff7a')
        for x in range(hx - 2, hx + 6, 2): L.set(x, hy - 8, '#e8b64a'); L.set(x, hy, '#e8b64a')
        L.rect(hx - 4, hy, 4, 4, sk)
    L.outline()
    return L


# ---------------------------------------------------------------- robots
def drone(d):
    L = Layer()
    c = d.get('c', '#7a6a9a'); eye = d.get('eye', '#ff3b5c'); cx, cy = d.get('x', 32), d.get('y', 22); r = d.get('r', 9)
    L.rect(cx - r - 8, cy - 2, r * 2 + 16, 2, shade(c, .6))
    for sx in (cx - r - 9, cx + r + 2):
        L.rect(sx, cy - 4, 8, 1, '#9aa2aa'); L.rect(sx + 3, cy - 3, 2, 2, '#3a3a44')
    L.circle(cx, cy, r, c, shade(c, .65), shade(c, 1.35))
    L.circle(cx, cy, r // 2 + 1, '#141418'); L.circle(cx, cy, max(1, r // 3), eye); L.set(cx - 1, cy - 1, '#ffffff')
    if d.get('guns'):
        L.rect(cx - r - 2, cy + 3, 4, 6, '#2a2a30'); L.rect(cx + r - 2, cy + 3, 4, 6, '#2a2a30'); L.set(cx - r - 1, cy + 9, '#ffb52e'); L.set(cx + r - 1, cy + 9, '#ffb52e')
    if d.get('coin'): L.circle(cx, cy + r + 4, 3, '#e8b64a', '#b8862a', '#ffe39a'); L.set(cx, cy + r + 4, '#8a6420')
    if d.get('rust'):
        for k in range(6): L.set(cx - r + 2 + k * 3, cy + (k % 3) - 2, '#8a4a1c')
    if d.get('shield'): L.rect(cx - 6, cy + r - 1, 12, 7, '#5a6a7a'); L.hline(cx - 6, cx + 5, cy + r + 2, '#3bf0ff')
    L.outline()
    return L


def swarm(d):
    L = Layer()
    import random
    R = random.Random(d.get('seed', 3))
    for k in range(d.get('n', 7)):
        x, y = R.randint(8, 56), R.randint(6, 36); r = R.randint(2, 4)
        L.hline(x - r - 2, x + r + 2, y - r - 1, '#9aa2aa')
        L.circle(x, y, r, d.get('c', '#6a5a8a'), shade(d.get('c', '#6a5a8a'), .6)); L.set(x, y, d.get('eye', '#ff3b5c'))
    L.outline()
    return L


def mech(d):
    L = Layer()
    c = d.get('c', '#5a4a7a'); cx = 32
    L.rect(cx - 16, 26, 32, 22, c); L.rect(cx - 16, 26, 4, 22, shade(c, 1.3)); L.rect(cx + 12, 26, 4, 22, shade(c, .6))
    L.rect(cx - 22, 24, 8, 10, shade(c, 1.15)); L.rect(cx + 14, 24, 8, 10, shade(c, .8))
    L.rect(cx - 7, 10, 14, 13, shade(c, 1.1)); L.rect(cx + 4, 10, 3, 13, shade(c, .7))
    L.rect(cx - 5, 15, 10, 3, '#0a0a0e'); L.hline(cx - 4, cx + 3, 16, d.get('eye', '#b77bff'))
    L.circle(cx, 36, 4, '#141418'); L.circle(cx, 36, 2, d.get('eye', '#b77bff'))
    L.rect(cx - 24, 34, 6, 12, shade(c, .9)); L.rect(cx + 18, 34, 6, 12, shade(c, .7))
    L.rect(cx + 19, 44, 8, 3, '#2a2a30')
    L.vline(cx - 5, 5, 10, '#9aa2aa'); L.set(cx - 5, 4, '#ff3b5c')
    L.outline()
    return L


def rat(d):
    L = Layer()
    c = '#6a6a7a'
    L.ellipse(32, 32, 14, 8, c, shade(c, .65), shade(c, 1.3))
    L.ellipse(46, 28, 6, 5, c, shade(c, .7))
    L.set(51, 30, '#ff8a9a'); L.set(48, 26, '#ff3b5c'); L.circle(43, 23, 2, '#9a8a9a')
    L.line(18, 32, 6, 26, '#3bf0ff'); L.line(6, 26, 4, 30, '#3bf0ff')
    for x in (24, 30, 38, 42): L.vline(x, 38, 41, '#3a3a44')
    for x in range(22, 42, 4): L.set(x, 26, '#39ff7a')
    L.outline()
    return L


def bot(d):
    L = Layer()
    c = d.get('c', '#7a6a9a')
    L.rect(22, 20, 20, 20, c); L.rect(22, 20, 3, 20, shade(c, 1.3)); L.rect(39, 20, 3, 20, shade(c, .6))
    L.rect(25, 10, 14, 10, shade(c, 1.1)); L.rect(27, 13, 10, 4, '#0a0a0e'); L.set(29, 14, '#39ff7a'); L.set(34, 14, '#39ff7a')
    L.rect(26, 40, 4, 6, '#3a3a44'); L.rect(34, 40, 4, 6, '#3a3a44')
    L.rect(42, 24, 8, 3, shade(c, .8)); L.paste(prop('wrench'), 2, -6)
    L.rect(14, 24, 8, 3, shade(c, .8)); L.rect(12, 22, 3, 7, '#9aa2aa')
    L.rect(29, 28, 6, 5, '#2a2a30'); L.set(31, 30, '#ffb52e')
    L.outline()
    return L


def overseer(d):
    L = Layer()
    for k, a in enumerate(range(0, 360, 30)):
        x1, y1 = 32 + math.cos(math.radians(a)) * 30, 22 + math.sin(math.radians(a)) * 20
        L.line(32, 22, x1, y1, '#2a1a3a' if k % 2 else '#3a2a5a')
    L.circle(32, 22, 13, '#3a2a5a', '#221838', '#6a4a9a')
    L.circle(32, 22, 9, '#e8e0f8'); L.circle(32, 22, 6, '#b77bff'); L.circle(32, 22, 3, '#141418'); L.set(30, 20, '#ffffff'); L.set(31, 20, '#ffffff')
    for a in range(0, 360, 45):
        L.set(32 + round(math.cos(math.radians(a)) * 15), 22 + round(math.sin(math.radians(a)) * 15), '#ff3b5c')
    L.outline()
    return L


def slotbot(d):
    L = Layer()
    L.rect(18, 8, 28, 36, '#8a1222'); L.rect(18, 8, 4, 36, '#b8263a'); L.rect(42, 8, 4, 36, '#5a0a16')
    L.rect(16, 4, 32, 5, '#e8b64a'); L.hline(16, 47, 4, '#ffe39a')
    for x in range(17, 47, 3): L.set(x, 6, '#ff3b5c' if x % 2 else '#ffe39a')
    L.rect(22, 14, 20, 10, '#141418')
    for i, ch in enumerate(['#e8b64a', '#e8b64a', '#e8b64a']):
        L.rect(23 + i * 6 + 1, 15, 5, 8, '#f0f0f0'); L.rect(24 + i * 6 + 1, 17, 3, 4, ch)
    L.rect(22, 28, 20, 3, '#141418'); L.rect(26, 34, 12, 6, '#e8b64a')
    L.rect(46, 14, 3, 14, '#9aa2aa'); L.circle(48, 12, 3, '#ff3b5c', '#a8102a', '#ff8a9a')
    L.outline()
    return L


def ghost(d):
    L = char(dict(outfit='coat', oc='black', hair='hood', eyes='glow', vc='#3bf0ff', mouth='mask', skin=5))
    for y in range(L.h):
        for x in range(L.w):
            c = L.px[y][x]
            if c and (x + y) % 3 == 0 and y > 30: L.px[y][x] = None
            elif c: L.px[y][x] = mix(c, '#3bf0ff', .18)
    return L


# ---------------------------------------------------------------- Gear items (on a pedestal)
def item(kind):
    L = Layer()
    if kind == 'plating':
        L.rect(20, 10, 24, 28, '#5a6a7a'); L.rect(20, 10, 24, 3, '#9aaaba'); L.rect(20, 10, 3, 28, '#8a9aaa'); L.rect(41, 10, 3, 28, '#3a4a5a')
        for y in (18, 26, 34): L.hline(22, 41, y, '#3a4a5a')
        for x, y in ((23, 14), (40, 14), (23, 35), (40, 35)): L.set(x, y, '#d8dce0')
        L.rect(28, 20, 8, 4, '#3bf0ff')
    elif kind == 'badge':
        L.circle(32, 22, 11, '#e8b64a', '#b8862a', '#ffe39a')
        for a in range(5):
            ang = math.radians(-90 + a * 72); L.line(32, 22, 32 + math.cos(ang) * 8, 22 + math.sin(ang) * 8, '#8a6420')
        L.circle(32, 22, 3, '#5fd3ff'); L.rect(28, 34, 8, 6, '#1c2a4a'); L.rect(30, 34, 4, 6, '#b3122e')
    elif kind == 'knuckles':
        L.rect(18, 18, 28, 8, '#b8862a'); L.hline(18, 45, 18, '#ffe39a')
        for x in (19, 26, 33, 40): L.rect(x, 20, 5, 4, '#2a1a0a'); L.rect(x, 20, 5, 1, '#8a6420')
        L.rect(22, 26, 20, 8, '#8a6420'); L.rect(22, 26, 20, 2, '#b8862a')
    elif kind == 'visor':
        L.rect(14, 18, 36, 9, '#2a2a30'); L.rect(16, 20, 32, 5, '#ff3b5c'); L.hline(16, 47, 20, '#ff8a9a')
        L.circle(40, 22, 2, '#ffffff'); L.line(36, 22, 44, 22, '#ffffff'); L.line(40, 18, 40, 26, '#ffffff')
        L.rect(10, 20, 4, 4, '#5a5a66'); L.rect(50, 20, 4, 4, '#5a5a66')
    elif kind == 'chip':
        L.rect(20, 12, 24, 24, '#1c3a2a'); L.rect(24, 16, 16, 16, '#0a1a10'); L.rect(27, 19, 10, 10, '#39ff7a'); L.rect(29, 21, 6, 6, '#b77bff')
        for k in range(20, 44, 3): L.vline(k, 8, 11, '#e8b64a'); L.vline(k, 37, 40, '#e8b64a')
        L.line(24, 16, 40, 32, '#2a5a3a')
    elif kind == 'implant':
        L.rect(26, 6, 12, 32, '#d8dce0'); L.rect(26, 6, 3, 32, '#ffffff'); L.rect(35, 6, 3, 32, '#9aa2aa')
        for y in range(10, 36, 5): L.rect(28, y, 8, 2, '#ffb52e')
        L.rect(24, 4, 16, 3, '#5a5a66'); L.rect(24, 37, 16, 3, '#5a5a66'); L.line(32, 40, 32, 44, '#9aa2aa')
    elif kind == 'card':
        L.rect(16, 12, 32, 22, '#e8e0c8'); L.rect(16, 12, 32, 5, '#ffb52e'); L.rect(19, 20, 8, 10, '#a8742a'); L.circle(23, 23, 2, '#f1c7a0')
        for y in (21, 24, 27): L.hline(30, 44, y, '#7a7066')
        L.rect(30, 30, 8, 2, '#b3122e')
    elif kind == 'exo':
        L.rect(26, 6, 12, 10, '#ffb52e'); L.rect(22, 16, 20, 14, '#ffb52e'); L.rect(22, 16, 20, 3, '#ffe39a')
        L.rect(14, 18, 8, 4, '#8a5a1a'); L.rect(42, 18, 8, 4, '#8a5a1a'); L.rect(10, 18, 4, 14, '#2a2a30'); L.rect(50, 18, 4, 14, '#2a2a30')
        L.rect(9, 32, 6, 3, '#9aa2aa'); L.rect(49, 32, 6, 3, '#9aa2aa')
        L.rect(24, 30, 5, 10, '#2a2a30'); L.rect(35, 30, 5, 10, '#2a2a30'); L.rect(22, 38, 9, 3, '#8a5a1a'); L.rect(33, 38, 9, 3, '#8a5a1a')
        L.rect(28, 9, 8, 3, '#0a0a0e')
    elif kind == 'truck':
        L.rect(8, 16, 34, 18, '#5a6a7a'); L.rect(8, 16, 34, 3, '#8a9aaa')
        for x in range(10, 41, 5): L.vline(x, 20, 32, '#3a4a5a')
        L.rect(42, 20, 14, 14, '#ffb52e'); L.rect(46, 22, 8, 5, '#1c3a5a'); L.rect(42, 20, 14, 2, '#ffe39a')
        for x in (14, 30, 48): L.circle(x, 35, 4, '#141418'); L.circle(x, 35, 2, '#5a5a66')
    elif kind == 'watch':
        L.rect(27, 4, 10, 36, '#b8862a'); L.hline(27, 36, 4, '#ffe39a')
        L.circle(32, 22, 9, '#e8b64a', '#b8862a', '#ffe39a'); L.circle(32, 22, 7, '#1c1408')
        L.line(32, 22, 32, 17, '#ffe39a'); L.line(32, 22, 36, 24, '#ffe39a'); L.set(32, 22, '#ff3b5c')
        L.set(40, 18, '#ffffff'); L.set(41, 17, '#ffffff')
    elif kind == 'ring':
        L.ellipse(32, 26, 12, 9, '#e8b64a', '#b8862a', '#ffe39a'); L.ellipse(32, 27, 8, 6, None)
        for y in range(21, 33):
            for x in range(24, 41):
                if ((x + .5 - 32) / 8) ** 2 + ((y + .5 - 27) / 6) ** 2 < 1: L.px[y][x] = None
        L.circle(32, 15, 6, '#39ff7a', '#1c8a4a', '#c8ffd9'); L.set(32, 15, '#141418'); L.hline(29, 35, 15, '#e8e8ea')
    elif kind == 'parts':
        L.circle(22, 26, 7, '#9aa2aa', '#5a5a66', '#d8dce0'); L.circle(22, 26, 3, '#141418')
        for a in range(0, 360, 45): L.set(22 + round(math.cos(math.radians(a)) * 8), 26 + round(math.sin(math.radians(a)) * 8), '#9aa2aa')
        L.rect(32, 30, 16, 5, '#5a6a7a'); L.rect(36, 16, 4, 14, '#8a5a1a'); L.circle(44, 18, 3, '#ffb52e'); L.line(30, 14, 34, 22, '#d8dce0')
    elif kind == 'syringe':
        L.line(14, 34, 46, 10, '#d8dce0'); L.line(15, 35, 47, 11, '#9aa2aa'); L.line(18, 30, 38, 15, '#ff3b5c'); L.line(19, 31, 39, 16, '#ff8a9a')
        L.line(46, 10, 52, 6, '#ffffff'); L.rect(10, 33, 6, 4, '#5a5a66'); L.rect(8, 35, 3, 6, '#5a5a66')
    elif kind == 'cloak':
        L.rect(24, 8, 16, 32, '#5a5a66'); L.circle(32, 22, 9, '#2a2a30'); L.circle(32, 22, 7, '#0a1a20')
        for a in range(0, 360, 30): L.set(32 + round(math.cos(math.radians(a)) * 5), 22 + round(math.sin(math.radians(a)) * 5), '#3bf0ff')
        for y in range(4, 44, 2):
            for x in range(8, 56, 5):
                if (x + y * 3) % 11 == 0 and L.get(x, y) is None: L.set(x, y, '#3bf0ff')
    elif kind == 'jetpack':
        L.rect(20, 10, 10, 24, '#9aa2aa'); L.rect(34, 10, 10, 24, '#9aa2aa'); L.rect(20, 10, 3, 24, '#d8dce0'); L.rect(34, 10, 3, 24, '#d8dce0')
        L.rect(28, 14, 8, 14, '#5a5a66'); L.circle(25, 9, 4, '#b3122e'); L.circle(39, 9, 4, '#b3122e')
        for x in (25, 39):
            L.rect(x - 2, 34, 5, 3, '#3a3a44'); L.vline(x, 37, 43, '#ff7a1c'); L.vline(x - 1, 37, 41, '#ffb52e'); L.vline(x + 1, 37, 40, '#ffe39a')
    L.outline()
    return L


# ---------------------------------------------------------------- Contract icons
def icon(kind):
    L = Layer()
    if kind == 'shield':
        for y in range(8, 40):
            w = 14 if y < 26 else max(0, 14 - (y - 26))
            L.hline(32 - w, 32 + w, y, '#5fd3ff' if y < 10 else '#1c6a9a')
            L.hline(32 - w, 32 - w + 2, y, '#5fd3ff')
        L.rect(30, 14, 4, 18, '#e8f8ff'); L.rect(24, 20, 16, 4, '#e8f8ff')
    elif kind == 'barrier':
        for i, x in enumerate(range(6, 58, 13)):
            L.rect(x, 20, 12, 6, '#e8b64a' if i % 2 == 0 else '#141418')
            for k in range(0, 12, 4): L.rect(x + k, 20, 2, 6, '#141418' if i % 2 == 0 else '#e8b64a')
        L.rect(10, 26, 3, 14, '#5a5a66'); L.rect(51, 26, 3, 14, '#5a5a66')
        L.circle(11, 17, 2, '#ff3b5c'); L.circle(52, 17, 2, '#ff3b5c')
    elif kind == 'siren':
        L.rect(20, 32, 24, 6, '#3a3a44'); L.ellipse(32, 24, 10, 10, '#ff3b5c', '#a8102a', '#ff8a9a'); L.rect(22, 24, 20, 8, '#ff3b5c'); L.rect(22, 24, 4, 8, '#ff8a9a')
        for a in (-60, -30, 0, 30, 60):
            r = math.radians(a - 90); L.line(32 + math.cos(r) * 14, 22 + math.sin(r) * 14, 32 + math.cos(r) * 20, 22 + math.sin(r) * 20, '#ffd36b')
    elif kind == 'map':
        L.rect(10, 8, 44, 32, '#1c2a3a')
        for x in range(10, 54, 6): L.vline(x, 8, 39, '#2a4a6a')
        for y in range(8, 40, 6): L.hline(10, 53, y, '#2a4a6a')
        L.rect(22, 14, 18, 14, '#5fd3ff'); L.rect(24, 16, 14, 10, '#1c2a3a'); L.rect(26, 18, 4, 4, '#ffd36b'); L.rect(32, 20, 4, 4, '#ffd36b')
        L.line(22, 14, 39, 27, '#ff3b5c'); L.line(39, 14, 22, 27, '#ff3b5c')
    elif kind == 'chartdown' or kind == 'chartup' or kind == 'pump':
        L.rect(8, 6, 48, 34, '#0a140e'); L.hline(8, 55, 39, '#2a5a3a'); L.vline(8, 6, 39, '#2a5a3a')
        for y in range(10, 39, 6): L.hline(9, 55, y, '#0f2016')
        pts = {'chartdown': [(10, 12), (20, 16), (28, 14), (36, 26), (44, 24), (54, 36)], 'chartup': [(10, 34), (20, 30), (28, 32), (36, 20), (44, 22), (54, 8)],
               'pump': [(10, 34), (18, 30), (26, 10), (32, 8), (40, 30), (54, 36)]}[kind]
        col = '#ff3b5c' if kind != 'chartup' else '#39ff7a'
        for (a, b), (c, d) in zip(pts, pts[1:]):
            L.line(a, b, c, d, col if kind != 'pump' or c <= 32 else '#ff3b5c'); L.line(a, b + 1, c, d + 1, shade(col, .6))
        if kind == 'pump':
            for (a, b), (c, d) in zip(pts[:4], pts[1:4]): L.line(a, b, c, d, '#39ff7a')
        tip = pts[-1]
        if kind == 'chartup': L.rect(tip[0] - 3, tip[1], 6, 2, '#39ff7a')
        else: L.rect(tip[0] - 3, tip[1] - 1, 6, 2, '#ff3b5c')
    elif kind == 'cashstack':
        for i in range(4):
            L.rect(14 + i * 2, 30 - i * 6, 30, 7, '#2a7a3a'); L.hline(14 + i * 2, 43 + i * 2, 30 - i * 6, '#8affb6'); L.circle(29 + i * 2, 33 - i * 6, 2, '#1c5a2a')
        L.rect(26, 8, 14, 6, '#e8e8ea'); L.hline(28, 37, 10, '#ff3b5c')
    elif kind == 'photo':
        L.rect(14, 8, 36, 30, '#e8e8ea'); L.rect(17, 11, 30, 22, '#3a3a44'); L.circle(32, 19, 5, '#9a9aa2'); L.trap(32, 25, 10, 18, 8, '#6a6a72')
        L.rect(17, 11, 30, 3, None)
        L.line(10, 6, 52, 40, '#ff3b5c'); L.line(11, 6, 53, 40, '#ff3b5c'); L.rect(36, 30, 12, 4, '#b3122e')
    elif kind == 'phone_red':
        L.rect(22, 6, 20, 34, '#141418'); L.rect(24, 9, 16, 26, '#3a0a14')
        L.rect(26, 14, 12, 4, '#ff3b5c'); L.rect(26, 22, 12, 2, '#ff8a9a'); L.rect(26, 26, 8, 2, '#ff8a9a')
        for a in (20, 44): L.line(a - 4, 10, a - 8, 6, '#ffd36b') if a == 20 else L.line(a + 4, 10, a + 8, 6, '#ffd36b')
    elif kind == 'bat':
        L.line(14, 38, 46, 8, '#8a5a2a'); L.line(15, 39, 47, 9, '#6a3a1a'); L.line(16, 38, 48, 10, '#b07a3a')
        L.rect(10, 38, 6, 4, '#3a2a1a')
        for p in ((46, 6), (50, 10), (44, 12)): L.set(*p, '#ffd36b')
    elif kind == 'vise':
        L.rect(6, 14, 10, 22, '#5a5a66'); L.rect(48, 14, 10, 22, '#5a5a66'); L.rect(16, 22, 32, 6, '#1c2a1a')
        L.line(18, 30, 30, 18, '#39ff7a'); L.line(30, 18, 34, 22, '#39ff7a'); L.line(34, 22, 46, 10, '#39ff7a')
        L.rect(4, 20, 3, 10, '#9aa2aa'); L.rect(57, 20, 3, 10, '#9aa2aa')
    elif kind == 'takeover':
        L.rect(20, 18, 24, 22, '#2a2a3a'); L.rect(26, 10, 12, 8, '#2a2a3a')
        for y in range(21, 38, 4):
            for x in range(23, 42, 5): L.rect(x, y, 2, 2, '#ffd36b')
        L.vline(32, 2, 10, '#9aa2aa'); L.rect(33, 2, 10, 6, '#ff3b5c'); L.rect(35, 4, 4, 2, '#141418')
    elif kind == 'progress':
        L.rect(8, 12, 48, 24, '#0a0a12'); L.rect(8, 12, 48, 4, '#2a2a3a'); L.set(10, 13, '#ff3b5c'); L.set(12, 13, '#ffd36b'); L.set(14, 13, '#39ff7a')
        L.rect(12, 24, 40, 6, '#1c1830'); L.rect(12, 24, 30, 6, '#b77bff'); L.hline(12, 41, 24, '#e0bfff')
        L.hline(12, 30, 19, '#5a5a7a'); L.hline(12, 22, 21, '#5a5a7a')
    elif kind == 'eye':
        L.ellipse(32, 24, 20, 10, '#e8e0f8'); L.circle(32, 24, 7, '#b77bff', '#6a2a9a', '#e0bfff'); L.circle(32, 24, 3, '#141418'); L.set(30, 22, '#ffffff')
        for x in range(12, 53, 6): L.set(x, 12, '#b77bff'); L.set(x + 3, 36, '#b77bff')
    elif kind == 'cpu':
        L.rect(20, 16, 24, 22, '#1c1830'); L.rect(24, 20, 16, 14, '#b77bff'); L.rect(27, 23, 10, 8, '#6a2a9a')
        for k in range(21, 44, 3): L.vline(k, 13, 15, '#e8b64a'); L.vline(k, 39, 41, '#e8b64a')
        for x, h in ((24, 8), (30, 12), (36, 9), (41, 6)):
            L.vline(x, 16 - h, 15, '#ff7a1c'); L.vline(x + 1, 16 - h + 3, 15, '#ffd36b')
    elif kind == 'disk':
        L.circle(32, 24, 16, '#9aa2aa', '#5a5a66', '#d8dce0'); L.circle(32, 24, 5, '#141418'); L.circle(32, 24, 2, '#9aa2aa')
        L.line(20, 14, 28, 22, '#e8f8ff'); L.rect(42, 4, 14, 10, '#b77bff'); L.line(44, 14, 36, 20, '#b77bff')
        L.set(46, 7, '#141418'); L.set(48, 7, '#141418'); L.hline(45, 51, 10, '#141418')
    elif kind == 'lightning':
        L.circle(32, 24, 18, '#1c1830')
        pts = [(36, 4), (24, 24), (32, 24), (26, 44), (42, 20), (34, 20), (40, 4)]
        for y in range(4, 45):
            for x in range(16, 48):
                if inside(x + .5, y + .5, pts): L.set(x, y, '#3bf0ff' if (x + y) % 5 else '#e8f8ff')
        for a in range(0, 360, 40): L.set(32 + round(math.cos(math.radians(a)) * 20), 24 + round(math.sin(math.radians(a)) * 20), '#3bf0ff')
    elif kind == 'crates':
        for x, y, c in ((10, 24, '#a8742a'), (26, 24, '#c88a3a'), (42, 24, '#a8742a'), (18, 10, '#c88a3a'), (34, 10, '#a8742a')):
            L.rect(x, y, 14, 14, c); L.hline(x, x + 13, y + 6, shade(c, .6)); L.vline(x + 6, y, y + 13, shade(c, .6)); L.hline(x, x + 13, y, shade(c, 1.3))
        L.rect(40, 4, 12, 5, '#39ff7a'); L.hline(42, 49, 6, '#141418')
    elif kind == 'links':
        for i, (x, y) in enumerate(((10, 26), (22, 18), (34, 26), (46, 18))):
            L.ellipse(x + 4, y + 4, 7, 5, '#e8b64a', '#b8862a', '#ffe39a'); L.ellipse(x + 4, y + 4, 4, 2, None)
            for yy in range(y + 2, y + 7):
                for xx in range(x, x + 9):
                    if ((xx + .5 - x - 4) / 4) ** 2 + ((yy + .5 - y - 4) / 2) ** 2 < 1: L.px[yy][xx] = None
    elif kind == 'strike':
        L.vline(22, 14, 44, '#8a5a2a'); L.vline(23, 14, 44, '#6a3a1a'); L.rect(8, 6, 42, 16, '#e8e8ea'); L.rect(10, 8, 38, 12, '#e8e8ea')
        for i, x in enumerate(range(12, 47, 6)): L.rect(x, 10, 4, 8, '#b3122e')
        L.hline(10, 47, 6, '#c8c8c8')
    elif kind == 'dice':
        L.rect(12, 14, 18, 18, '#f0f0f0'); L.rect(12, 14, 18, 3, '#ffffff'); L.rect(27, 14, 3, 18, '#c8c8c8')
        for p in ((16, 18), (25, 27), (20, 22)): L.rect(p[0], p[1], 2, 2, '#ff3b5c')
        L.rect(34, 18, 18, 18, '#f0f0f0'); L.rect(49, 18, 3, 18, '#c8c8c8')
        for p in ((37, 21), (46, 21), (37, 30), (46, 30), (41, 25), (37, 25)): L.rect(p[0], p[1], 2, 2, '#141418')
        L.rect(24, 36, 6, 3, '#39ff7a'); L.set(31, 6, '#ffd36b'); L.set(33, 8, '#ffd36b')
    elif kind == 'coin':
        L.circle(32, 22, 15, '#e8b64a', '#b8862a', '#ffe39a'); L.circle(32, 22, 11, '#d9a43a')
        L.rect(30, 13, 4, 18, '#8a6420'); L.rect(26, 15, 12, 3, '#8a6420'); L.rect(26, 21, 10, 3, '#8a6420'); L.rect(28, 27, 10, 3, '#8a6420')
        L.ellipse(32, 41, 12, 2, '#5a4a1a')
    elif kind == 'hush':
        L.rect(12, 16, 40, 22, '#e8dcc0'); L.line(12, 16, 32, 30, '#c8bca0'); L.line(52, 16, 32, 30, '#c8bca0')
        L.rect(18, 8, 26, 10, '#2a7a3a'); L.hline(18, 43, 8, '#8affb6'); L.circle(31, 13, 2, '#1c5a2a')
        L.circle(32, 30, 4, '#b3122e'); L.set(32, 30, '#ff8a9a')
    elif kind == 'magnifier':
        L.rect(10, 6, 28, 34, '#e8e8ea')
        for y in range(10, 38, 4): L.hline(13, 34, y, '#9a9aa2')
        L.circle(40, 22, 11, '#9aa2aa'); L.circle(40, 22, 9, '#8fd3ff')
        for y in range(14, 31):
            for x in range(31, 50):
                if (x - 40) ** 2 + (y - 22) ** 2 < 70 and y % 4 == 2: L.set(x, y, '#3a3a6a')
        L.line(47, 29, 56, 40, '#4a2a14'); L.line(48, 29, 57, 40, '#6a3a1a')
    elif kind == 'chips':
        for i, (x, y, c) in enumerate(((22, 32, '#b3122e'), (22, 27, '#141418'), (22, 22, '#2a7a3a'), (22, 17, '#b3122e'), (40, 32, '#1c4a8a'), (40, 27, '#e8b64a'), (40, 22, '#1c4a8a'))):
            L.ellipse(x, y, 9, 3, c, shade(c, .6), shade(c, 1.4))
            for k in (-6, 0, 6): L.set(x + k, y, '#f0f0f0')
        L.rect(26, 4, 12, 6, '#ffd36b'); L.hline(28, 35, 6, '#141418')
    elif kind == 'contract':
        L.rect(16, 6, 30, 36, '#e8e0c8'); L.rect(16, 6, 30, 2, '#ffffff')
        for y in range(12, 30, 3): L.hline(20, 41, y, '#9a9088')
        L.line(20, 35, 34, 33, '#1c4a8a'); L.line(34, 33, 30, 36, '#1c4a8a')
        L.line(38, 40, 50, 24, '#2a2a30'); L.line(39, 40, 51, 24, '#e8b64a'); L.set(37, 41, '#141418')
    elif kind == 'beacon':
        L.rect(28, 20, 8, 20, '#b3122e'); L.rect(28, 20, 2, 20, '#ff8a9a'); L.rect(26, 38, 12, 3, '#3a3a44')
        L.circle(32, 16, 4, '#ffd36b', '#ff7a1c', '#ffffff')
        for a in range(0, 360, 30): L.set(32 + round(math.cos(math.radians(a)) * 9), 16 + round(math.sin(math.radians(a)) * 9), '#ffd36b')
        L.line(12, 6, 52, 6, '#9aa2aa'); L.vline(20, 6, 14, '#9aa2aa'); L.vline(44, 6, 14, '#9aa2aa')
    elif kind == 'smoke':
        import random
        R = random.Random(7)
        for k in range(14):
            x, y, r = R.randint(12, 52), R.randint(10, 36), R.randint(4, 8)
            L.circle(x, y, r, R.choice(['#6a6a72', '#7a7a82', '#5a5a62']), '#4a4a52', '#9a9aa2')
        L.rect(26, 38, 12, 6, '#3a4a2a'); L.rect(30, 36, 4, 2, '#9aa2aa')
    elif kind == 'bomb':
        L.circle(30, 28, 12, '#2a2a30', '#141418', '#5a5a66'); L.rect(34, 12, 6, 6, '#5a5a66')
        L.line(39, 12, 46, 6, '#8a5a2a'); L.set(47, 5, '#ffd36b'); L.set(48, 4, '#ff7a1c'); L.set(46, 3, '#ffd36b'); L.set(49, 6, '#ff3b5c')
        L.rect(22, 26, 16, 4, '#ff3b5c'); L.hline(23, 36, 27, '#141418')
    elif kind == 'crosshair':
        L.circle(32, 24, 16, '#ff3b5c'); L.circle(32, 24, 14, None)
        for y in range(9, 40):
            for x in range(17, 48):
                if (x + .5 - 32) ** 2 + (y + .5 - 24) ** 2 < 14 ** 2: L.px[y][x] = None
        L.circle(32, 24, 7, '#ff3b5c'); L.circle(32, 24, 5, None)
        for y in range(19, 30):
            for x in range(27, 38):
                if (x + .5 - 32) ** 2 + (y + .5 - 24) ** 2 < 25: L.px[y][x] = None
        L.hline(12, 26, 24, '#ff3b5c'); L.hline(38, 52, 24, '#ff3b5c'); L.vline(32, 4, 18, '#ff3b5c'); L.vline(32, 30, 44, '#ff3b5c'); L.set(32, 24, '#ffffff')
    elif kind == 'bubble':
        L.rect(10, 8, 42, 24, '#e8e8ea'); L.rect(12, 6, 38, 2, '#e8e8ea'); L.rect(12, 32, 38, 2, '#e8e8ea')
        for y in range(34, 41): L.hline(18, 18 + (40 - y), y, '#e8e8ea')
        for i, x in enumerate(range(16, 46, 8)): L.rect(x, 18, 5, 5, ['#39ff7a', '#ff3b5c', '#39ff7a', '#ffd36b'][i])
        L.hline(16, 44, 13, '#9a9aa2'); L.hline(16, 38, 27, '#9a9aa2')
    elif kind == 'drop':
        L.ellipse(32, 12, 18, 9, '#e8e8ea', '#9a9aa2', '#ffffff'); L.rect(14, 12, 37, 9, None)
        for y in range(12, 22):
            for x in range(12, 53): L.px[y][x] = None
        for x in (16, 32, 48): L.line(x, 12, 32, 26, '#9aa2aa')
        L.rect(24, 26, 16, 14, '#3a4a2a'); L.hline(24, 39, 26, '#5a6a3a'); L.rect(30, 30, 4, 4, '#ff3b5c'); L.rect(29, 31, 6, 2, '#ff3b5c')
    elif kind == 'parachute':
        L.ellipse(32, 14, 22, 11, '#e8b64a', '#b8862a', '#ffe39a')
        for y in range(14, 26):
            for x in range(8, 57): L.px[y][x] = None
        for x in (14, 24, 40, 50): L.vline(x, 6, 13, '#8a6420')
        for x in (12, 32, 52): L.line(x, 13, 32, 30, '#c8c8c8')
        L.rect(26, 30, 12, 10, '#5a3a1c'); L.rect(30, 32, 4, 4, '#e8b64a'); L.rect(28, 28, 8, 2, '#3a2a1a')
    elif kind == 'fire':
        import random
        R = random.Random(11)
        for x in range(6, 58):
            h = 14 + int(10 * math.sin(x * .5)) + R.randint(0, 8)
            for y in range(44 - h, 44):
                t = (44 - y) / h
                L.set(x, y, '#ffe39a' if t < .25 else '#ffb52e' if t < .5 else '#ff7a1c' if t < .75 else '#b3122e')
        for k in range(10): L.set(R.randint(8, 56), R.randint(4, 16), '#ffb52e')
    L.outline()
    return L


def inside(x, y, pts):
    c = False
    for i in range(len(pts)):
        x1, y1 = pts[i]; x2, y2 = pts[i - 1]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1: c = not c
    return c


# ---------------------------------------------------------------- Properties and Titles
def building(kind):
    L = Layer()
    def windows(x0, y0, w, h, c, step=4):
        for y in range(y0, y0 + h, step):
            for x in range(x0, x0 + w, step): L.rect(x, y, 2, 2, c)
    if kind == 'tower':
        L.rect(22, 4, 20, 36, '#1c3a5a'); L.rect(22, 4, 4, 36, '#2a5a8a'); windows(27, 7, 13, 30, '#5fd3ff')
        L.rect(28, 0, 8, 4, '#5fd3ff'); L.rect(18, 34, 28, 6, '#0f2238')
    elif kind == 'booth':
        L.rect(18, 14, 28, 26, '#1c2a4a'); L.rect(14, 8, 36, 7, '#5fd3ff'); L.hline(14, 49, 8, '#e8f8ff')
        L.rect(22, 18, 20, 10, '#0a1420'); L.rect(24, 20, 16, 6, '#ffd36b'); L.rect(29, 30, 6, 10, '#0a1420')
        L.rect(20, 10, 4, 3, '#141418'); L.rect(26, 10, 4, 3, '#141418'); L.rect(32, 10, 4, 3, '#141418'); L.rect(38, 10, 4, 3, '#141418')
    elif kind == 'garage':
        L.rect(10, 16, 44, 24, '#3a2a2a'); L.rect(6, 12, 52, 5, '#8a1222'); L.rect(16, 22, 32, 18, '#5a5a66')
        for y in range(23, 40, 3): L.hline(16, 47, y, '#3a3a44')
        L.rect(8, 6, 20, 6, '#141418'); L.rect(9, 7, 18, 4, '#ff3b5c')
        L.circle(40, 36, 3, '#141418')
    elif kind == 'capsules':
        L.rect(8, 6, 48, 34, '#2a1c14')
        for row in range(4):
            for col in range(4):
                x, y = 10 + col * 11, 8 + row * 8
                L.rect(x, y, 10, 7, '#4a3020'); L.circle(x + 5, y + 3, 2, '#ffb52e' if (row + col) % 3 else '#3bf0ff')
        L.rect(26, 0, 12, 6, '#ffb52e'); L.hline(28, 35, 2, '#141418')
    elif kind == 'refinery':
        for x, h in ((10, 26), (20, 32), (44, 22)):
            L.rect(x, 40 - h, 7, h, '#5a4a3a'); L.rect(x, 40 - h, 7, 2, '#8a7a5a')
        L.rect(28, 22, 14, 18, '#3a3028'); L.circle(35, 20, 7, '#6a5a4a', '#4a3a2a', '#8a7a5a')
        L.vline(23, 0, 7, '#ff7a1c'); L.vline(24, 2, 7, '#ffe39a'); L.set(22, 2, '#ffb52e')
        L.line(17, 24, 28, 28, '#9aa2aa'); L.line(42, 30, 44, 26, '#9aa2aa')
    elif kind == 'slots':
        for i, x in enumerate((8, 24, 40)):
            L.rect(x, 12, 14, 28, '#8a1222'); L.rect(x, 10, 14, 3, '#e8b64a'); L.rect(x + 2, 16, 10, 8, '#141418')
            for k in range(3): L.set(x + 3 + k * 3, 20, ['#ffd36b', '#ffd36b', '#39ff7a' if i == 1 else '#ff3b5c'][k])
            L.rect(x + 4, 30, 6, 4, '#e8b64a')
        L.rect(6, 2, 52, 6, '#141418'); L.hline(8, 55, 4, '#ffd36b')
    elif kind == 'barracks':
        L.rect(8, 18, 48, 22, '#3a4a2a'); L.trap(32, 8, 20, 54, 10, '#2a3a1a')
        for x in range(12, 54, 8): L.rect(x, 24, 4, 5, '#ffd36b')
        L.rect(28, 30, 8, 10, '#1a2010'); L.vline(32, 0, 8, '#9aa2aa'); L.rect(33, 0, 8, 5, '#d8d8c8')
    elif kind == 'armory':
        L.rect(8, 10, 48, 30, '#2a2a30'); L.rect(8, 10, 48, 3, '#5a5a66')
        for x in range(12, 54, 6):
            L.vline(x, 16, 34, '#9aa2aa'); L.rect(x - 1, 14, 3, 3, '#5a5a66'); L.set(x, 35, '#ffb52e')
        L.rect(8, 36, 48, 4, '#141418')
    elif kind == 'safehouse':
        L.rect(14, 20, 36, 20, '#2a2420'); L.trap(32, 10, 2, 44, 11, '#1a1410')
        L.rect(20, 26, 6, 6, '#ffd36b'); L.rect(38, 26, 6, 6, '#1a1410'); L.rect(29, 30, 6, 10, '#5a4a3a'); L.set(33, 35, '#e8b64a')
        L.rect(44, 12, 4, 8, '#3a3028'); L.set(45, 10, '#7a7a7a')
    elif kind == 'throne':
        L.rect(20, 4, 24, 30, '#6a0a1a'); L.rect(20, 4, 24, 3, '#e8b64a'); L.rect(22, 8, 20, 20, '#8a1222')
        L.rect(14, 22, 8, 16, '#e8b64a'); L.rect(42, 22, 8, 16, '#e8b64a'); L.rect(20, 28, 24, 8, '#a8102a'); L.rect(20, 36, 24, 4, '#e8b64a')
        for x in (20, 26, 32, 38, 43): L.set(x, 2, '#ffe39a')
        L.circle(32, 14, 3, '#ffe39a')
    elif kind == 'ticker':
        L.rect(6, 8, 52, 30, '#0a0a12'); L.rect(6, 8, 52, 3, '#e8b64a')
        for i, (x, c, up) in enumerate(((10, '#39ff7a', 1), (22, '#ff3b5c', 0), (34, '#39ff7a', 1), (46, '#39ff7a', 1))):
            L.rect(x, 14, 9, 6, '#14141f'); L.rect(x + 1, 15, 3, 4, c)
            if up: L.set(x + 6, 15, c); L.rect(x + 5, 16, 3, 1, c)
            else: L.set(x + 6, 18, c); L.rect(x + 5, 17, 3, 1, c)
        for x in range(8, 56):
            L.set(x, 32 - int(6 * math.sin(x / 5) + x / 8), '#ffd36b')
    elif kind == 'certificate':
        L.rect(10, 8, 44, 30, '#e8dcb0'); L.rect(12, 10, 40, 26, '#d8c890'); L.rect(14, 12, 36, 22, '#e8dcb0')
        L.hline(20, 44, 16, '#6a5a3a'); L.hline(18, 46, 22, '#9a8a6a'); L.hline(18, 40, 25, '#9a8a6a')
        L.circle(42, 30, 5, '#b3122e', '#8a0a1a', '#ff8a9a'); L.line(40, 34, 38, 40, '#b3122e'); L.line(44, 34, 46, 40, '#b3122e')
    elif kind == 'podium':
        L.trap(32, 22, 24, 30, 18, '#5a3a1c', '#3a2410', '#8a5a2a'); L.rect(18, 18, 28, 5, '#8a5a2a')
        L.rect(27, 26, 10, 8, '#e8b64a'); L.circle(32, 30, 2, '#b3122e')
        L.vline(30, 6, 18, '#2a2a30'); L.rect(28, 3, 5, 4, '#3a3a44'); L.set(30, 4, '#9aa2aa')
        L.circle(16, 10, 3, '#5a5a66'); L.circle(48, 10, 3, '#5a5a66')
    L.outline()
    return L
