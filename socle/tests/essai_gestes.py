#!/usr/bin/env python3
"""Essais de l'appui long pour déplacer, du thème et du vibreur. Usage : python3 tests/essai_gestes.py"""
import os, shutil
from playwright.sync_api import sync_playwright
PAGE = 'file://' + os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'demo', 'gestes.html'))
ko = 0
def ok(c, m):
    global ko
    if not c: ko += 1; print('ÉCHEC', m)
def glisse(g, cdp, de, vers, attente=600):
    a = g.locator(de).bounding_box(); b = g.locator(vers).bounding_box()
    x0, y0 = a['x'] + a['width'] / 2, a['y'] + a['height'] / 2; x1, y1 = b['x'] + 4, b['y'] + b['height'] / 2
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x0, 'y': y0}]}); g.wait_for_timeout(attente)
    for i in range(1, 13): cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x0 + (x1 - x0) * i / 12, 'y': y0 + (y1 - y0) * i / 12}]}); g.wait_for_timeout(16)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); g.wait_for_timeout(200)
with sync_playwright() as p:
    nav = p.chromium.launch(executable_path=shutil.which('google-chrome') or None)
    for w, h in [(320, 640), (390, 844)]:
        c = nav.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True); g = c.new_page(); err = []
        g.on('pageerror', lambda e: err.append(str(e)))
        g.add_init_script("window.__vib=[];navigator.vibrate=m=>{window.__vib.push(m);return true}")
        g.goto(PAGE); cdp = c.new_cdp_session(g); nom = f'{w}x{h}'
        ordre = lambda s, a: g.evaluate(f"[...document.querySelectorAll('{s} [{a}]')].map(e=>e.getAttribute('{a}'))")
        glisse(g, cdp, '[data-o=Visserie]', '[data-o=Calcul]')
        ok(ordre('#rangee', 'data-o')[0] == 'Visserie', f'{nom} : onglet déplacé en tête {ordre("#rangee","data-o")}')
        ok(len(g.evaluate('window.__vib')) >= 1, f'{nom} : vibration au début du déplacement')
        glisse(g, cdp, '[data-o=Bennes]', '[data-o=Usinage]', attente=120)
        ok(ordre('#rangee', 'data-o').index('Bennes') == 4, f'{nom} : un glissé sans appui long ne déplace rien {ordre("#rangee","data-o")}')
        glisse(g, cdp, '[data-t=Outils]', '[data-t=Perçage]')
        ok(ordre('#grille', 'data-t')[0] == 'Outils', f'{nom} : tuile déplacée en tête {ordre("#grille","data-t")}')
        g.reload(); g.wait_for_timeout(200)
        ok(ordre('#rangee', 'data-o')[0] == 'Visserie' and ordre('#grille', 'data-t')[0] == 'Outils', f'{nom} : ordre retenu après rechargement')
        clics = g.evaluate("()=>{let n=0;document.querySelector('[data-o=Calcul]').addEventListener('click',()=>n++);document.querySelector('[data-o=Calcul]').click();return n}")
        ok(clics == 1, f'{nom} : un toucher simple reste un clic')
        g.click('[data-m=dark]'); ok(g.evaluate("document.documentElement.dataset.theme") == 'dark', f'{nom} : thème sombre')
        g.click('[data-c="#f5d000"]'); txt = g.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--on-red').trim()")
        ok(txt == '#141414', f'{nom} : texte sombre sur une couleur claire ({txt})')
        g.click('[data-m=auto]'); ok(g.evaluate("!document.documentElement.hasAttribute('data-theme')"), f'{nom} : thème automatique')
        g.click('#vl'); ok(g.evaluate('window.__vib.slice(-1)[0].length') == 5, f'{nom} : vibration longue en trois impulsions')
        ok(not err, f'{nom} : aucune erreur JavaScript {err[:2]}')
        c.close()
print('gestes : tout est bon' if not ko else f'gestes : {ko} échec(s)')
