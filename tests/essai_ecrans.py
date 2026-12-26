#!/usr/bin/env python3
"""Audit de toutes les fonctions de la Caisse, avec une fausse appli Android.
   Débordements, textes coupés, cibles de moins de 44 px dans la coque, tiroirs, retour, recherche, déplacement.
   Usage : python3 tests/essai_ecrans.py [320x640 360x740 ...]
   Facultatif, pour des rendus fidèles : /tmp/essais/three.min.js et /tmp/essais/fonts.css."""
import os, sys
from playwright.sync_api import sync_playwright
U = 'file://' + os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'index.html'))
def ouvre(p,w=390,h=780,outil=None,touch=True,url=U,pont=False,polices=False):
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None,args=['--use-gl=swiftshader','--no-sandbox'])
    c=b.new_context(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch,device_scale_factor=2 if touch else 1)
    pg=c.new_page(); err=[]
    pg.on('pageerror',lambda e:err.append(str(e)))
    def r(route):
        u=route.request.url
        if u.startswith('file:'): route.continue_()
        elif 'fonts.googleapis' in u and polices: route.fulfill(path='/tmp/essais/fonts.css',content_type='text/css')
        elif 'three' in u and os.path.exists('/tmp/essais/three.min.js'): route.fulfill(path='/tmp/essais/three.min.js',content_type='application/javascript')
        else: route.abort()
    if pont: pg.add_init_script("window.NB={vibrer(){},couleurBandeau(){},listen(){},keepAwake(){},ftpDemarrer(){return '{}'},ftpArreter(){},ftpAjouter(){},ftpOuvrir(){},ftpPartager(){},ftpSupprimer(){},ftpEtat(){return JSON.stringify({actif:!!window.__actif,adresses:['192.168.1.20','fe80::a00:27ff:fe4e:66a1'],port:2121,portWeb:8080,dossier:'/storage/emulated/0/Android/data/fr.utillage.caisseoutils/files/Partage',fichiers:[{nom:'Plan_implantation_chantier_Marcoussis_version_definitive_2026-12-18.pdf',taille:2345678,date:1766000000000}],journal:['22:31 connexion de 192.168.1.35 : ouverture de /storage/emulated/0/Android/data/fr.utillage'],recus:2,envoyes:3,prive:true})}};")
    pg.route('**/*',r)
    pg.goto(url); pg.wait_for_timeout(500)
    if outil: pg.evaluate("i=>show(i)",outil); pg.wait_for_timeout(300)
    pg.err=err
    return b,pg

MES="""()=>{const W=innerWidth,o=[];const vis=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0};
const cl=e=>{let a=e.parentElement;while(a&&a!==document.body){const s=getComputedStyle(a);if(s.overflowX!=='visible')return a;a=a.parentElement}return null};
const nm=e=>e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+'.'+String(e.className&&e.className.baseVal!==undefined?e.className.baseVal:e.className).split(' ').slice(0,2).join('.');
if(document.documentElement.scrollWidth>W)o.push('PAGE '+document.documentElement.scrollWidth);
document.querySelectorAll('#view .card, #view section').forEach(c=>{if(!vis(c))return;const C=c.getBoundingClientRect();if(C.right>W+1)o.push('CARTE '+nm(c)+' '+Math.round(C.right));
 c.querySelectorAll('*').forEach(e=>{if(e.closest('svg')&&e.tagName!=='svg')return;if(!vis(e))return;const k=cl(e);if(k&&c.contains(k))return;const r=e.getBoundingClientRect();if(r.right>C.right+1.5&&getComputedStyle(e).position!=='absolute')o.push('SORT '+nm(e)+' +'+Math.round(r.right-C.right))})});
document.querySelectorAll('#view svg').forEach(s=>{if(!vis(s)||getComputedStyle(s).overflow==='visible'&&0)return;const S=s.getBoundingClientRect();s.querySelectorAll('text').forEach(t=>{const r=t.getBoundingClientRect();if(!r.width)return;const d=Math.max(S.left-r.left,r.right-S.right,S.top-r.top,r.bottom-S.bottom);if(d>1.5)o.push('TEXTE-DESSIN '+nm(s)+' « '+t.textContent.slice(0,26)+' » '+Math.round(d))})});
document.querySelectorAll('#view button,#view td,#view th,#view h2,#view h3,#view p,#view span,#view b').forEach(e=>{if(!vis(e)||e.closest('svg'))return;const s=getComputedStyle(e);if(s.overflowX==='visible'&&s.display!=='inline'&&e.scrollWidth>e.clientWidth+2&&e.clientWidth)o.push('COUPE '+nm(e)+' « '+e.textContent.trim().slice(0,24)+' » '+(e.scrollWidth-e.clientWidth))});
return [...new Set(o)].slice(0,12)}"""

COQUE = """()=>{const o=[];document.querySelectorAll('header button,#bas button,#cote button,.serv button,.ep,.chbtn,.voir button,#feuille button,#view .subnav button').forEach(e=>{const r=e.getBoundingClientRect(),c=getComputedStyle(e);if(!r.width||c.visibility==='hidden')return;if(r.height<43||r.width<43)o.push('CIBLE '+(e.id||e.textContent.trim().slice(0,20))+' '+Math.round(r.width)+'x'+Math.round(r.height));
 e.querySelectorAll('b,span').forEach(t=>{if(t.scrollWidth>t.clientWidth+1&&getComputedStyle(t).display!=='inline')o.push('COUPÉ '+t.textContent)})});if(document.documentElement.scrollWidth>innerWidth)o.push('PAGE '+document.documentElement.scrollWidth);return [...new Set(o)].slice(0,10)}"""
ko = 0
def ok(c, m):
    global ko
    if not c: ko += 1; print('ÉCHEC', m)
def toucher(g, x0, y0, x1, y1, att=600):
    c = g.context.new_cdp_session(g); T = lambda k, x, y: c.send('Input.dispatchTouchEvent', {'type': k, 'touchPoints': [] if k == 'touchEnd' else [{'x': x, 'y': y}]})
    T('touchStart', x0, y0); g.wait_for_timeout(att)
    for i in range(1, 13): T('touchMove', x0 + (x1 - x0) * i / 12, y0 + (y1 - y0) * i / 12); g.wait_for_timeout(16)
    T('touchEnd', 0, 0); g.wait_for_timeout(250)
def milieu(g, s): r = g.locator(s).first.bounding_box(); return r['x'] + r['width'] / 2, r['y'] + r['height'] / 2
if __name__ == '__main__':
    tailles = [tuple(map(int, a.split('x'))) for a in sys.argv[1:]] or [(320, 640), (360, 740), (390, 844), (740, 360), (1280, 800)]
    vus = 0
    with sync_playwright() as p:
        for w, h in tailles:
            b, g = ouvre(p, w=w, h=h, pont=True, polices=True, touch=w < 1000); T = f'{w}x{h}'
            ids = g.evaluate('FN.map(f=>f.id)'); r = g.evaluate(COQUE); ok(not r, f'{T} accueil {r}')
            for i in ids:
                g.evaluate('i=>aller(i)', i); g.wait_for_timeout(260); ok(g.evaluate('COQ.f&&COQ.f.id') == i, f'{T} {i} : la coque affiche {g.evaluate("COQ.f&&COQ.f.id")}')
                n = g.evaluate("document.querySelectorAll('#view .subnav:not([hidden]) button:not([hidden])').length")
                for k in range(max(1, n)):
                    if n: g.evaluate("k=>document.querySelectorAll('#view .subnav:not([hidden]) button:not([hidden])')[k].click()", k)
                    g.evaluate("document.querySelectorAll('#view details').forEach(d=>d.open=true)"); g.wait_for_timeout(160); vus += 1
                    r = g.evaluate(MES) + g.evaluate(COQUE); ok(not r, f'{T} {i}/{k} {r}')
            # retour jusqu'à l'accueil, puis la main est rendue à Android
            g.evaluate("()=>{show('accueil');aller('tar');aller('filet');aller('trigo')}")
            suite = [g.evaluate("()=>[CaisseOutils.retour(),COQ.f&&COQ.f.id]") for _ in range(4)]
            ok(suite == [[True, 'filet'], [True, 'tar'], [True, None], [False, None]], f'{T} retour {suite}')
            # ouverture sur la calculatrice, d'où Retour rend la main ; TVA : le montant courant arrive en HT
            g.evaluate("()=>{COQ.f=null;COQ.hist=[];store('vuA','');ouvrirDebut(startOutil())}"); ok(g.evaluate("[COQ.f.id,CaisseOutils.retour()]") == ['calc', False], f'{T} ouverture sur la calculatrice')
            for k in '250': g.click(f'#cKeys [data-v="{k}"]')
            g.click('#cTva'); g.wait_for_timeout(150); v = g.evaluate("[COQ.f.id,tvH.value,tvV.value,tvC.value,!!document.getElementById('tvT')]")
            ok(v[:1] + [str(x).replace(',00', '') for x in v[1:4]] + v[4:] == ['tva', '250', '50', '300', False], f'{T} TVA {v}')
            g.fill('#tvH', '80'); g.evaluate("()=>{aller('calc');aller('tva')}"); ok(g.input_value('#tvH') == '80', f'{T} TVA : le montant tapé reste {g.input_value("#tvH")}')
            # recherche : la fonction arrive en premier, une seule fois
            for q, but in (('taraudage', 'Taraudage'), ('tva', 'TVA'), ('cle', 'Dimensions et clés'), ('couple', 'Couples de serrage'), ('nas', 'Sauvegarde NAS'), ('foisonnement', 'Masses volumiques et foisonnement'), ('bijou', 'Or, diamant, pierres')):
                g.evaluate('chercher(true)'); g.fill('#q', q); g.wait_for_timeout(60); L = g.evaluate("[...document.querySelectorAll('.sgt')].map(x=>x.textContent)")
                ok(L and L[0] == but and L.count(but) == 1, f'{T} recherche « {q} » {L[:4]}'); g.evaluate('chercher(false)')
            if w < 700:
                g.evaluate("()=>{COQ.f=null;COQ.ouvert='';show('accueil');document.querySelector('[data-tir=calcul]').scrollIntoView({block:'center'})}"); g.wait_for_timeout(200)
                x0, y0 = milieu(g, '[data-tir=visserie] .facade'); x1, y1 = milieu(g, '[data-tir=calcul] .facade'); toucher(g, x0, y0, x1 - 90, y1 - 6)
                ok(g.evaluate("document.querySelector('.tiroir').dataset.tir") == 'visserie', f'{T} tiroir déplacé par appui long')
                g.evaluate("show('accueil')"); ok(g.evaluate("document.querySelector('.tiroir').dataset.tir") == 'visserie', f'{T} ordre des tiroirs retenu')
                if g.evaluate("document.querySelector('.tiroir').classList.contains('ouvert')") is False: g.click('[data-tir=visserie] .facade'); g.wait_for_timeout(500)
                g.evaluate("document.querySelector('[data-tir=visserie]').scrollIntoView({block:'center'})"); g.wait_for_timeout(200)
                x0, y0 = milieu(g, '.serv [data-fn=vcpl]'); x1, y1 = milieu(g, '.serv [data-fn=vinfo]'); toucher(g, x0, y0, x1 - 20, y1)
                ok(g.evaluate("document.querySelector('[data-tir=visserie] .case').dataset.fn") == 'vcpl' and g.evaluate("document.querySelector('.tiroir').dataset.tir") == 'visserie', f'{T} outil déplacé dans son tiroir')
                g.evaluate("aller('grue')"); g.click('#hEp'); g.evaluate("show('accueil')"); ok(g.locator('.ep[data-fn=grue]').count() == 1, f'{T} épingle ajoutée')
            ok(not g.err, f'{T} erreurs JavaScript {g.err[:3]}'); b.close()
    print(f'{vus} écrans vus,', 'tout est bon' if not ko else f'{ko} défaut(s)')
