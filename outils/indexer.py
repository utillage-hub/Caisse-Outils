#!/usr/bin/env python3
"""Relève tout le texte de l'appli, écran par écran et onglet par onglet, pour la recherche.
   Résultat entre les repères INDEX de index.html : [fonction, onglet, titre, texte]. À relancer après tout changement de contenu.
   python3 outils/indexer.py"""
import json, os, re
from playwright.sync_api import sync_playwright
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); P = os.path.join(R, 'index.html')
SANS = {'notes', 'calc', 'fiches', 'lire', 'per'}   # contenu personnel, ou déjà indexé pièce par pièce
JS = r"""() => { const net=e=>{ const c=e.cloneNode(true); c.querySelectorAll('svg,script,style,button.r1b,.cvbar,.cvstage,.voir,.sgb,canvas,select,[hidden]').forEach(x=>x.remove()); c.querySelectorAll('td,th,li,p,b,small,button,h2,h3,span,div,i').forEach(x=>{ x.append(' '); x.prepend(' '); }); return c.textContent.replace(/\s+/g,' ').trim(); }, o=[];
  const pris=(t,x)=>{ t=t.replace(/\s+/g,' ').trim(); x=x.replace(/\s+/g,' ').trim(); if(t.length>1&&(x.length>12)) o.push([t.slice(0,90),x.slice(0,420)]); };
  document.querySelectorAll('#view section.card, #view details.sec').forEach(c=>{ if(!c.offsetParent) return; if(c.matches('details')) c.open=true;
    const h=c.matches('details')?c.querySelector('summary'):c.querySelector('h2'); const T=h?net(h):''; 
    const n=c.cloneNode(true); n.querySelectorAll('table,details,svg,canvas,.chips,.ccin,.seg,h2,.voir,.r1,.cvstage,.cvbar,select,.sgb,.mlist,.anat .chips').forEach(x=>x.remove()); pris(T||'', net(n));
    c.querySelectorAll('tbody tr').forEach(r=>{ if(r.closest('details,section')!==c) return; const d=[...r.children]; if(d.length<2) return; const a=net(d[0]); if(/^[\d\s.,–-]+$/.test(a)) return; pris(a+(T?' · '+T:''), d.slice(1).map(net).join(' · ')); }); });
  return o; }"""
s = open(P, encoding='utf-8').read(); a, b = '/* INDEX : début */\n', '/* INDEX : fin */'; i, j = s.index(a) + len(a), s.index(b)
with sync_playwright() as p:
    b_ = p.chromium.launch(executable_path='/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None, args=['--no-sandbox']); g = b_.new_page(viewport={'width': 1280, 'height': 900})
    g.route('**/*', lambda r: r.continue_() if r.request.url.startswith('file:') else r.abort()); g.goto('file://' + os.path.abspath(P)); g.wait_for_timeout(400); vus, L = set(), []
    for f in g.evaluate('FN.map(f=>f.id)'):
        if f in SANS: continue
        g.evaluate('i=>aller(i)', f); g.wait_for_timeout(60); T = g.evaluate("[...document.querySelectorAll('#view .subnav:not([hidden]) button:not([hidden])')].map(b=>b.textContent.trim())") or ['']
        for k, t in enumerate(T):
            if t: g.evaluate("k=>document.querySelectorAll('#view .subnav:not([hidden]) button:not([hidden])')[k].click()", k); g.wait_for_timeout(50)
            for ti, x in g.evaluate(JS):
                c = (ti, x[:60])
                if c not in vus: vus.add(c); L.append([f, t, ti, x])
    b_.close()
d = json.dumps(L, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/').replace('\u2028', ' ')
open(P, 'w', encoding='utf-8').write(s[:i] + 'const IDX_TEXTE=' + d + ';\n' + s[j:]); print(len(L), 'passages,', len(d) // 1024, 'Ko')
