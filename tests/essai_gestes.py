"""Ce qui a été demandé le 26/12 : revenir au même endroit, tout déplacer, favoris, calculatrice, pourcentage, lecture. Vrai toucher simulé."""
import os, sys, json
from playwright.sync_api import sync_playwright
U = 'file://' + os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'index.html')); ko = []
def v(c, t): print('  ok  ' if c else '  ÉCHEC', t); c or ko.append(t)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None, args=['--no-sandbox', '--use-gl=swiftshader'])
    c = b.new_context(viewport={'width': 360, 'height': 740}, has_touch=True, is_mobile=True, accept_downloads=True); g = c.new_page(); err = []; g.on('pageerror', lambda e: err.append(str(e)))
    g.route('**/*', lambda r: r.continue_() if r.request.url.startswith(('file:', 'blob:', 'data:')) else r.abort())
    g.add_init_script("window.VIB=[];window.NB={vibrer(m){VIB.push(m)},couleurBandeau(){},keepAwake(){},share(a,t){window.PARTAGE=t}}"); g.goto(U); g.wait_for_timeout(500); g.add_style_tag(content='[data-outil-debogage]{display:none!important}')
    cdp = c.new_cdp_session(g); E = g.evaluate; W = g.wait_for_timeout
    def centre(s): return E("s=>{const r=document.querySelector(s).getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2,r.width]}", s)
    def T(t, x=0, y=0): cdp.send('Input.dispatchTouchEvent', {'type': t, 'touchPoints': [] if t == 'touchEnd' else [{'x': x, 'y': y}]})
    def glisse(de, vers, tenir=620):
        a = centre(de); z = centre(vers); T('touchStart', a[0], a[1]); W(tenir); [(T('touchMove', a[0] + (min(352, z[0] + z[2] * .3) - a[0]) * k / 8, a[1] + (z[1] - a[1]) * k / 8), W(25)) for k in range(1, 9)]; T('touchEnd'); W(500)
    L = lambda s, a: E("([s,a])=>[...document.querySelectorAll(s)].filter(x=>x.offsetParent).map(x=>x.dataset[a])", [s, a])
    print('Revenir au même endroit')
    E("show('accueil')"); W(300); E("document.querySelector('[data-tir=bureau] .facade').click()"); W(900); y = E('scrollY'); E("document.querySelector('.ouvert [data-fn=codes]').click()"); W(400); E("document.getElementById('hRet').click()"); W(800)
    r = E("(()=>{const r=document.querySelector('.tiroir.ouvert').getBoundingClientRect();return [r.top,r.bottom,innerHeight,document.querySelector('.tiroir.ouvert').dataset.tir]})()"); v(y > 0 and abs(E('scrollY') - y) < 30 and r[3] == 'bureau' and r[0] < r[2] - 120, f'accueil : le tiroir ouvert est toujours sous les yeux (hauteur {y} puis {E("scrollY")})')
    E("aller('perc')"); W(500); E("[...document.querySelectorAll('.subnav button')].find(x=>/foret/.test(x.textContent)).click()"); W(700); E("scrollTo(0,520)"); W(200); E("document.querySelector('.voir button').click()"); W(400); E("coqRetour()"); W(900)
    v(E("document.querySelector('.subnav [aria-selected=true]').textContent") == 'Les forets' and abs(E('scrollY') - 520) < 5, f'fonction : même onglet, même hauteur ({E("scrollY")})')
    E("aller('vdim')"); W(400); E("document.querySelector('.vis-ch').scrollLeft=300;scrollTo(0,700)"); W(200); E("aller('tva')"); W(200); E("coqRetour()"); W(800); v(abs(E('scrollY') - 700) < 5 and E("document.querySelector('.vis-ch').scrollLeft") > 200, 'visserie : hauteur et rangée défilée retrouvées')
    print('Déplacer par appui long')
    for nom, js, de, vers, s, a in [('onglets', "aller('perc')", '.subnav button:nth-of-type(1)', '.subnav button:nth-of-type(2)', '.subnav button', 't'), ('onglets des bennes', "aller('ben')", '.subnav button:nth-of-type(1)', '.subnav button[data-rg=reg]', '.subnav button', 'rg'), ('liens au-dessus de la barre', "aller('perc')", '.voir button:nth-of-type(1)', '.voir button:nth-of-type(3)', '.voir button', 'fn'), ('barre du bas', "aller('tva')", '#bas button:nth-of-type(2)', '#bas button:nth-of-type(4)', '#bas button', 'n'),
        ('réglages', "menuOpen('main')", '.mitem:nth-of-type(1)', '.mitem:nth-of-type(4)', '.mitem', 'mi'), ('menu du titre', "menuClose();aller('vcls');coqFeuille(true)", '#feuille .case:nth-of-type(1)', '#feuille .case:nth-of-type(3)', '#feuille .case', 'fn'), ('partager', "coqFeuille(false);coqPartage()", '#partage button:nth-of-type(1)', '#partage button:nth-of-type(3)', '#partage button', 'fn'), ('familles de matières', "{const x=document.getElementById('partage');if(x)x.remove()};aller('nuances')", '#mFam button:nth-of-type(1)', '#mFam button:nth-of-type(2)', '#mFam button', 'rg')]:
        E('()=>{' + js + '}'); W(3500 if 'ben' in js else 700); av = L(s, a); glisse(de, vers, 1500 if 'ben' in js else 620); ap = L(s, a); E('()=>{' + js.replace('coqPartage()', '{const x=document.getElementById("partage");if(x)x.remove();coqPartage()}') + '}'); W(500); re = L(s, a); v(av != ap and sorted(av) == sorted(ap) and re == ap, f'{nom} : {av[:3]} → {ap[:3]}, gardé')
    E("{const x=document.getElementById('partage');if(x)x.remove()}"); E("menuOpen('rang')"); g.click('[data-act=order]'); W(200); E('menuClose()'); v(not E("Object.keys(localStorage).some(k=>k.indexOf('rg-')===0)") and L('#bas button', 'n')[0] == 'accueil', 'réglages › Rangement remet tout à sa place')
    print('Favoris'); E("menuOpen('fav')"); W(100); g.click('[data-act=favMode]'); [g.click(f'[data-fav={k}]') for k in ('pct', 'ben', 'ft')]; E("menuClose();show('accueil')"); W(300); v(L('.main4 .ep', 'fn') == ['pct', 'ben', 'ft'] and not E("!!document.querySelector('.serv')"), "l'accueil ne montre que les favoris")
    g.click('.favseg [data-v=reste]'); W(300); v('pct' not in E("[...document.querySelectorAll('.serv .case')].map(x=>x.dataset.fn)") and E("document.querySelectorAll('.serv .case').length") > 30, '« Le reste » montre toutes les autres')
    g2 = c.new_page(); g2.route('**/*', lambda r: r.continue_() if r.request.url.startswith('file:') else r.abort()); g.close(); g2.goto(U); v(g2.evaluate("START.tool") == 'accueil', "l'appli s'ouvre sur les favoris"); g2.evaluate("store('favMode','');store('epingles','')"); g2.close()
    g = c.new_page(); g.on('pageerror', lambda e: err.append(str(e))); g.add_init_script("window.VIB=[];window.NB={vibrer(m){VIB.push(m)},couleurBandeau(){},keepAwake(){},share(a,t){window.PARTAGE=t}}"); g.goto(U); g.add_style_tag(content='[data-outil-debogage]{display:none!important}'); E = g.evaluate; W = g.wait_for_timeout
    print('Calculatrice'); E("store('calcHist','[]');store('calcFmt','');aller('calc')"); W(300)
    tape = lambda t: [E("v=>{const b=[...document.querySelectorAll('#cKeys .k')].find(x=>x.dataset.v===v);b.dispatchEvent(new MouseEvent('click',{bubbles:true,detail:0}))}", x) for x in t]
    tape(['1', '1', '÷', '6']); W(100); pv = E("document.getElementById('cPrev').textContent"); tape(['#eq']); W(100); h = lambda: E("document.querySelector('.hrow.res:last-child').innerText.replace(/\\s+/g,' ')"); a = h(); g.click('#cFmt'); W(100); bb = h(); g.click('#cFmt'); W(100); cc = h(); g.click('#cFmt'); W(100); d = h()
    print('      ', pv, '|', a, '|', bb, '|', cc, '|', d); v(a.startswith('≈ 1,83') and bb.startswith('11 6') and '1,83' in cc and '11 6' in cc and d == a, 'une touche : décimales → fraction → les deux → décimales')
    tape(['1', '÷', '2']); g.click('#cFmt'); W(100); v('1/2' in E("document.getElementById('cPrev').textContent"), '0,5 se montre aussi en fraction'); t = E("[getComputedStyle(document.querySelector('.hrow.res:last-child')).fontSize,getComputedStyle(document.querySelector('.hrow.ex')).fontSize,getComputedStyle(document.getElementById('cPrev')).color,getComputedStyle(document.getElementById('cIn')).color]"); v(float(t[0][:-2]) > 1.6 * float(t[1][:-2]) and t[2] != t[3], f'résultat plus grand ({t[0]} contre {t[1]}), couleur à part en direct')
    print('Pourcentage'); E("aller('pct')"); W(200); val = lambda: E("['cA','cP','cD','cF'].map(k=>document.getElementById(k).value)"); a = val(); E("document.querySelector('#cD').parentElement.querySelector('.clr').click()"); W(100); x = val(); v(a == ['120', '25', '30', '90'] and x == ['120', '25', '', '90'], f'effacer l\'écart garde le pourcentage : {x}'); g.fill('#cD', '60'); W(100); x = val(); v(x == ['120', '50', '60', '60'], f'taper un écart recalcule : {x}'); E("document.querySelector('#cD').parentElement.querySelector('.clr').click()"); W(100); x = val(); v(x == ['120', '25', '', '90'], f'l\'effacer rend le 25 % tapé au départ : {x}')
    print('Lire un code'); E("aller('lire')"); W(500); v(E("document.querySelector('.cq-gros').getBoundingClientRect().height") > 200 and E("document.querySelector('[data-cam]').hidden"), "gros bouton, l'appareil photo ne s'ouvre pas seul")
    E("CODES_VUE.lu('WIFI:T:WPA;S:Atelier;P:motdepasse;;','QR code')"); W(200); v(E("[...document.querySelectorAll('.cq-res button')].map(x=>x.textContent).join('|')") == 'Copier le mot de passe|Copier|Partager|Enregistrer en texte|Reproduire ce code|Modifier', 'actions proposées après lecture'); E("document.querySelector('[data-lg]').click()"); v(E('window.PARTAGE') == 'WIFI:T:WPA;S:Atelier;P:motdepasse;;', 'partager le texte')
    with g.expect_download() as x: g.click('[data-lt]')
    v(open(x.value.path()).read() == 'WIFI:T:WPA;S:Atelier;P:motdepasse;;', 'enregistrer en fichier texte'); g.click('[data-lm]'); W(300); v(E("document.querySelector('[data-k=s]').value+'/'+document.querySelector('[data-k=p]').value") == 'Atelier/motdepasse', 'modifier : le formulaire Wi-Fi est rempli')
    print('Enregistrer un code'); fic = {}
    g.click('[data-enr]')
    for f in ('png', 'jpeg', 'webp', 'bmp', 'svg', 'pdf', 'dxf'):
        with g.expect_download() as x: g.click(f'[data-s={f}]')
        fic[f] = open(x.value.path(), 'rb').read(); W(150)
    import cv2, numpy as np, zxingcpp; W0 = 'WIFI:T:WPA;S:Atelier;P:motdepasse;;'
    for f in ('png', 'jpeg', 'webp', 'bmp'): r = zxingcpp.read_barcodes(cv2.imdecode(np.frombuffer(fic[f], np.uint8), 1)); v(bool(r) and r[0].text == W0, f'{f.upper()} relu ({len(fic[f]) // 1024} Ko)')
    v(fic['pdf'][:5] == b'%PDF-' and b'<svg' in fic['svg'][:10] and b'AC1009' in fic['dxf'][:200], 'SVG, PDF et DXF écrits'); g.click('[data-poc]'); W(300)
    with g.expect_download() as x: g.click('[data-s=dxf]')
    v(b'DECOUPE' in open(x.value.path(), 'rb').read() and x.value.suggested_filename.startswith('pochoir-') and 'ponts' in E("document.querySelector('.cq-fiche').textContent"), 'pochoir en DXF : ' + E("document.querySelector('.cq-fiche').textContent"))
    E("CODES_VUE.ouvrir('texte',{},'ean13')"); W(200); v('magasin' in E("document.querySelector('.cq-quoi').textContent") and '12 ou 13 chiffres' in E("document.querySelector('.cq-vue').textContent"), 'EAN-13 expliqué'); E("aller('tva')"); W(100); E('coqRetour()'); W(200)
    print('Notes'); cdp = c.new_cdp_session(g)
    E("store('notes','[]');store('sec_ale','cc');aller('ale')"); W(600); g.click('.ccsub [data-s=alec]')
    def note(t, lieu=0): g.click('#hNo'); g.fill('#noTxt', t); g.select_option('#noLieu', index=lieu); g.click('[data-nq=garder]'); W(250)
    note('Barre de 32, une très longue note pour vérifier que la page ne s\'élargit pas quand le texte dépasse'); note('Seconde note')
    v(E('innerWidth') == 360 and E("document.documentElement.scrollWidth") == 360 and E("document.querySelector('#hNo b').textContent") == '2' and E("!!document.querySelector('.nobande')"), 'la note se voit sur place, sans élargir la page')
    E("aller('notes')"); W(300); g.click('.nol >> nth=1'); g.click('[data-nq=aller]'); W(700); v(E("[COQ.f.id,document.querySelector('.ccsub .on').textContent].join()") == 'ale,Au choc', 'la note ramène au bon endroit')
    E("aller('notes')"); W(300); E('scrollTo(0,200)'); W(200); av = L('.nol', 'no'); glisse('.noz:nth-of-type(2)', '.nogr h3'); ap = L('.nol', 'no'); g.reload(); W(500); E("aller('notes')"); W(400); re = L('.nol', 'no'); v(av[::-1] == ap == re, 'appui long : ordre des notes gardé après redémarrage')
    g.click('.nol >> nth=0'); g.click('[data-nq=suppr]'); v(E('NOTES.liste().length') == 2, 'supprimer demande confirmation'); g.click('[data-nq=suppr]'); W(200); v(E('NOTES.liste().length') == 1, 'puis supprime'); E("store('notes','[]')"); g.reload(); W(500)
    print('Recherche')
    def ch(q): return E("q=>{chercher(true);const i=document.getElementById('q');i.value=q;i.dispatchEvent(new Event('input',{bubbles:true}));const r=[...document.querySelectorAll('.sgt')].map(x=>x.textContent);chercher(false);return r}", q)
    for q, veut in [('cémentation', 'Cémentation'), ('cimentation', 'Cémentation'), ('acier', 'Aciers'), ('taraudage', 'Taraudage'), ('alésage', 'Alésage'), ('fer', 'Fe · Fer'), ('tva', 'TVA'), ('wifi', 'Wi-Fi'), ('316l', 'AISI 316L'), ('transfert', 'Transfert de fichiers')]:
        r = ch(q); v(r[:1] == [veut], f'« {q} » donne d\'abord {r[:1]}')
    r = ch('acier'); v(any('émentation' in x for x in r) and 'émentation' not in r[0], 'acier : les aciers d\'abord, la cémentation ensuite')
    print('Vibration'); E("menuOpen('vib')"); W(100); E("VIB.length=0"); g.click('[data-hp="35"]'); v(E("VIB[0]") == '35' and E("store('haptic')") == '35', 'durée réglable, essayée au toucher'); v(not err, 'aucune erreur ' + str(err[:3])); b.close()
print('Défauts :', ko); sys.exit(1 if ko else 0)
