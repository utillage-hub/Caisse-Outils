#!/usr/bin/env python3
"""Essais du clavier sur la page de démonstration, de 320 x 480 à 1280 x 800. Usage : python3 socle/tests/essai_clavier.py"""
import os, shutil, sys
from playwright.sync_api import sync_playwright
PAGE = 'file://' + os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'demo', 'index.html'))
ko = 0
def ok(c, m):
    global ko
    if not c: ko += 1; print('ÉCHEC', m)
MESURE = """()=>{const k=document.querySelector('.sc'); if(!k||k.hidden) return null; const r=k.getBoundingClientRect(),i=document.activeElement.getBoundingClientRect(),
 b=[...k.querySelectorAll('button')].filter(x=>x.offsetParent).map(x=>x.getBoundingClientRect());
 return {r:[r.left,r.top,r.right,r.bottom],haut:Math.min(...b.map(x=>x.height)),cas:document.activeElement.id,im:document.activeElement.getAttribute('inputmode'),
 visible:(i.bottom<=r.top+1||i.right<=r.left||i.left>=r.right||i.top>=r.bottom)&&i.top>=0,nom:k.querySelector('.sc-nom').textContent}}"""
with sync_playwright() as p:
    nav = p.chromium.launch(executable_path=shutil.which('google-chrome') or None)
    for w, h in [(320, 480), (320, 568), (360, 740), (740, 340), (568, 320), (1280, 800)]:
        for loin in (False, True):   # loin : place retenue sur un grand écran
            tact = w < 1000; c = nav.new_context(viewport={'width': w, 'height': h}, has_touch=tact, is_mobile=tact); g = c.new_page(); err = []
            g.on('pageerror', lambda e: err.append(str(e)))
            if loin: g.add_init_script("localStorage.setItem('kpPos',JSON.stringify({l:'980px',t:'720px'}));localStorage.setItem('kpDock','0')")
            g.goto(PAGE); nom = f'{w}x{h} {"flottant" if loin else "normal"}'
            for cas, titre in (('b', 'Largeur (mm)'), ('d', 'Quantité, tout en bas')):
                e = g.locator('#' + cas); e.scroll_into_view_if_needed(); q = e.bounding_box(); x, y = q['x'] + 15, q['y'] + q['height'] / 2
                if tact: g.touchscreen.tap(x, y); g.touchscreen.tap(x, y)
                else: g.mouse.dblclick(x, y)
                g.wait_for_timeout(700); m = g.evaluate(MESURE); ok(m, nom + ' ouvert')
                if not m: continue
                ok(m['r'][0] >= 0 and m['r'][1] >= 0 and m['r'][2] <= w and m['r'][3] <= h, f'{nom} dans l\'écran {m}')
                ok(m['haut'] >= 44 and m['im'] == 'none' and m['cas'] == cas and m['nom'] == titre, f'{nom} {m}'); ok(m['visible'], f'{nom} case {cas} cachée {m}')
                if cas == 'd': break
                t = lambda k: (g.locator(f'.sc-t[data-t="{k}"]').tap if tact else g.locator(f'.sc-t[data-t="{k}"]').click)()
                for k in '12,5,7': t(k)
                v = lambda i: g.evaluate("i=>document.getElementById(i).value", i)
                ok(v('b') == '12,57', nom + ' virgule ' + v('b')); t('±'); ok(v('b') == '-12,57', 'signe'); t('⌫'); ok(v('b') == '-12,5', 'effacer')
                b = g.locator('.sc-t[data-t="⌫"]').bounding_box(); g.mouse.move(b['x'] + 9, b['y'] + 9); g.mouse.down(); g.wait_for_timeout(1000); g.mouse.up(); g.wait_for_timeout(60)
                ok(v('b') == '', nom + ' maintenir ⌫ : ' + v('b')); t('Suivant'); ok(g.evaluate('document.activeElement.id') == 'c' and g.evaluate("document.querySelector('.sc-nom').textContent") == 'Épaisseur (mm)', 'suivant')
                t('Suivant'); ok(g.evaluate('document.activeElement.id') == 'd', 'saute la case de texte'); t('OK')
                ok(not g.evaluate('Socle.clavier.ouvert()') and g.evaluate("b.getAttribute('inputmode')") == 'decimal', 'fermé'); g.evaluate("scrollTo(0,0)")
            ok(g.evaluate('Socle.clavier.fermer()') is True and g.evaluate('Socle.clavier.fermer()') is False, 'Retour'); ok(not err, err); c.close()
    g = nav.new_page(); g.goto(PAGE)
    for a, b in {'1.234,56': '1234,56', '1,234.56': '1234,56', '1.234.567': '1234567', '12,5.': '12,5', '12,,5': '12,5', '3.5': '3,5', '-2.5': '-2,5', 'abc.d': 'abc.d', '7': '7'}.items():
        r = g.evaluate('v=>Socle.nombres.nettoyer(v)', a); ok(r == b, f'nombre {a} -> {r}')
    nav.close()
print('clavier :', f'{ko} échec(s)' if ko else 'tout est bon'); sys.exit(bool(ko))
