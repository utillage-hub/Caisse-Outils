/* Socle d'interface 0.1.0. Fichier fabriqué : modifier src/ puis lancer outils/construire.py. */
(function (racine) {
  'use strict';
  /* Base : petits outils du socle. Rien ici ne dépend d'une application. Chrome 78 (Android 7). */
  const Socle = { VERSION: '0.1.0' };
  const styles = [];
  function poserStyles() {
    if (document.getElementById('socle-style')) return;
    const s = document.createElement('style'); s.id = 'socle-style'; s.textContent = styles.join('\n');
    (document.head || document.documentElement).appendChild(s);
  }
  /* Nombres : saisie à la française. Le point devient une virgule, une seconde virgule est ignorée,
     un nombre collé avec des séparateurs de milliers (1.234,56 ou 1 234,56) est compris. */
  function nettoyer(v) {
    v = String(v);
    if (!/[.,]/.test(v) || !/^[\d\s.,+\-−]*$/.test(v)) return v;
    const pt = v.indexOf('.') >= 0, vg = v.indexOf(',') >= 0;
    if (pt && vg) {
      if (/[.,]$/.test(v) && v.slice(0, -1).replace(/[^.,]/g, '').length === 1) return v.slice(0, -1).replace('.', ',');   // « 12,5 » puis « . »
      const i = Math.max(v.lastIndexOf('.'), v.lastIndexOf(','));
      return v.slice(0, i).replace(/[.,]/g, '') + ',' + v.slice(i + 1).replace(/[.,]/g, '');
    }
    if (/^\s*\d{1,3}([.,]\d{3}){2,}$/.test(v)) return v.replace(/[.,]/g, '');
    const i = v.search(/[.,]/);
    return v.slice(0, i) + ',' + v.slice(i + 1).replace(/[.,]/g, '');
  }
  let nombresActif = false;
  Socle.nombres = {
    nettoyer: nettoyer,
    /* Branche le nettoyage sur toutes les cases décimales de la page (une fois). */
    init() {
      if (nombresActif) return; nombresActif = true;
      document.addEventListener('input', e => {
        const t = e.target; if (!t || t.tagName !== 'INPUT') return;
        const mode = t.dataset.socleIm || t.getAttribute('inputmode');   // le clavier du socle met « none » pendant la saisie
        if (mode !== 'decimal') return;
        const n = nettoyer(t.value); if (n === t.value) return;
        let c = null; try { c = t.selectionEnd; } catch (_) { /* champ sans curseur */ }
        const fin = t.value.length - (c == null ? t.value.length : c); t.value = n;
        try { const q = Math.max(0, n.length - fin); t.setSelectionRange(q, q); } catch (_) { /* idem */ }
      }, true);
    }
  };
  /* Clavier numérique à l'écran. Double appui (ou double-clic) sur une case de nombre pour l'ouvrir.
     Ancré en bas ou flottant, toujours entier dans l'écran. Téléphone couché : deux rangées seulement. */
  styles.push(`
.sc{--sc-fond:var(--socle-carte,var(--card,#fff));--sc-trait:var(--socle-trait,var(--line,#d8d4cf));--sc-touche:var(--socle-champ,var(--field,#fff));--sc-texte:var(--socle-texte,var(--fg,#222));--sc-doux:var(--socle-doux,var(--muted,#666));--sc-accent:var(--socle-accent,var(--red,#c0392b));--sc-fn:var(--socle-fonction,var(--kfn,#f3dedb));--sc-fnt:var(--socle-fonction-texte,var(--kfn-fg,#7a1f17));
 position:fixed;z-index:65;right:12px;bottom:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));width:300px;max-width:calc(100vw - 16px);box-sizing:border-box;background:var(--sc-fond);color:var(--sc-texte);border:1px solid var(--sc-trait);border-radius:14px;box-shadow:0 14px 40px rgba(0,0,0,.3);padding:6px;touch-action:none;-webkit-user-select:none;user-select:none}
.sc[hidden]{display:none!important}
.sc.bas{left:0;right:0;bottom:0;width:auto;max-width:none;border-radius:14px 14px 0 0;padding:4px 8px 8px;padding:4px max(8px,env(safe-area-inset-right,0px)) calc(8px + env(safe-area-inset-bottom,0px)) max(8px,env(safe-area-inset-left,0px))}
.sc-tete{display:flex;align-items:center;cursor:grab;min-height:44px}
.sc.bas .sc-tete{cursor:default}
.sc-poignee{width:28px;height:4px;border-radius:2px;background:var(--sc-trait);margin:0 8px 0 4px;flex:none}
.sc.bas .sc-poignee{display:none}
.sc-nom{flex:1 1 auto;min-width:0;font:600 .9rem var(--body,sans-serif);color:var(--sc-doux);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:0 4px}
.sc-b{flex:none;min-width:44px;height:44px;margin-left:4px;border:1px solid transparent;background:none;color:var(--sc-texte);border-radius:10px;padding:0 10px;font:600 .85rem var(--body,sans-serif);cursor:pointer}
.sc-g{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));grid-gap:5px;gap:5px}
.sc-t{height:48px;min-width:0;border:1px solid var(--sc-trait);border-radius:8px;background:var(--sc-touche);color:var(--sc-texte);font:500 1.25rem var(--num,monospace);cursor:pointer;touch-action:manipulation;padding:0;white-space:nowrap;overflow:hidden}
.sc-t:active{filter:brightness(.9)}
.sc-t.ok{background:var(--sc-accent);border-color:var(--sc-accent);color:#fff;font:700 1rem var(--body,sans-serif)}
.sc-t.sv{background:var(--sc-fn);border-color:transparent;color:var(--sc-fnt);font:600 .8rem var(--body,sans-serif)}
.sc-t:focus,.sc-b:focus{outline:2px solid var(--sc-accent);outline-offset:1px}
.sc.couche .sc-g{grid-template-columns:repeat(8,minmax(0,1fr))}
.sc.couche .sc-t{height:44px}
.sc.couche .sc-tete{min-height:44px;margin-top:-2px}
input.sc-cible{outline:2px solid var(--hl2,var(--red,#c0392b))!important;outline-offset:-1px}`);

  const NOMS = { '⌫': 'Effacer un chiffre', 'C': 'Vider la case', '±': 'Changer le signe', ',': 'Virgule', 'Suivant': 'Case suivante', 'OK': 'Terminer' };
  const DEBOUT = ['7', '8', '9', '⌫', '4', '5', '6', 'C', '1', '2', '3', '±', '0', ',', 'Suivant', 'OK'];
  const COUCHE = ['1', '2', '3', '4', '5', '⌫', 'C', 'Suivant', '6', '7', '8', '9', '0', ',', '±', 'OK'];
  const K = { el: null, inp: null, bas: true, prevu: null, o: null };

  const estCase = n => !!(n && n.tagName === 'INPUT' && !n.disabled && !n.readOnly
    && /^(decimal|numeric|none)$/.test(n.dataset.socleIm || n.getAttribute('inputmode') || '')
    && (!K.o.zone || n.closest(K.o.zone)) && !(K.o.exclure && n.matches(K.o.exclure)));
  function nomDe(i) {
    let l = null;
    if (i.id) document.querySelectorAll('label[for]').forEach(x => { if (!l && x.htmlFor === i.id) l = x; });
    l = l || i.closest('label');
    return (l ? l.textContent : i.getAttribute('aria-label') || 'Saisie').replace(/\s+/g, ' ').trim();
  }
  const ouvert = () => !!(K.el && !K.el.hidden);
  const basse = () => innerHeight < 480 && innerWidth > innerHeight;

  function touches() {
    const l = basse() ? COUCHE : DEBOUT, g = K.el.querySelector('.sc-g'), cle = l.join('');
    if (g.dataset.l === cle) return;
    g.dataset.l = cle; g.textContent = '';
    l.forEach(x => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'sc-t' + (x === 'OK' ? ' ok' : x === 'Suivant' ? ' sv' : '');
      b.dataset.t = x; b.textContent = x; if (NOMS[x]) b.setAttribute('aria-label', NOMS[x]); g.appendChild(b);
    });
  }
  function construire() {
    if (K.el) return;
    poserStyles();
    const k = document.createElement('div'); k.className = 'sc'; k.hidden = true;
    k.setAttribute('role', 'group'); k.setAttribute('aria-label', 'Clavier numérique');
    k.innerHTML = '<div class="sc-tete"><span class="sc-poignee" aria-hidden="true"></span><span class="sc-nom"></span><button type="button" class="sc-b" data-a="bas"></button><button type="button" class="sc-b" data-a="fermer" aria-label="Fermer le clavier">✕</button></div><div class="sc-g"></div>';
    document.body.appendChild(k); K.el = k;
    k.addEventListener('mousedown', e => e.preventDefault());   // la case garde le curseur
    let rep = 0, suite = 0, repete = false, appui = false;
    const stop = () => { clearTimeout(rep); clearInterval(suite); rep = suite = 0; };
    k.addEventListener('pointerdown', e => {
      appui = true;
      const t = e.target.closest('.sc-t'); if (!t) return;
      if (K.o.vibrer) K.o.vibrer(t.dataset.t === 'OK' ? 'ok' : 'key');
      repete = false;
      if (t.dataset.t === '⌫') { stop(); rep = setTimeout(() => { repete = true; suite = setInterval(() => taper('⌫'), 70); }, 420); }   // maintenir : efface en continu
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => k.addEventListener(n, stop));
    addEventListener('blur', stop);
    k.addEventListener('contextmenu', e => e.preventDefault());
    k.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      // Le double appui qui ouvre le clavier finit parfois sur une touche apparue sous le doigt : ce clic-là
      // n'a pas commencé sur le clavier, on l'ignore (detail 0 = touche Entrée d'un vrai clavier).
      if (!appui && e.detail !== 0) return;
      appui = false;
      if (b.dataset.a === 'fermer') return fermer();
      if (b.dataset.a === 'bas') return ancrer(!K.bas);
      if (repete) { repete = false; return; }
      taper(b.dataset.t);
    });
    // se déplace par sa barre
    const h = k.querySelector('.sc-tete'); let d = null;
    h.addEventListener('pointerdown', e => { if (e.target.closest('button') || K.bas) return; const r = k.getBoundingClientRect(); d = { x: e.clientX - r.left, y: e.clientY - r.top }; try { h.setPointerCapture(e.pointerId); } catch (_) { /* pointeur perdu */ } });
    h.addEventListener('pointermove', e => { if (d) { K.prevu = { x: e.clientX - d.x, y: e.clientY - d.y }; poser(K.prevu); } });
    const fin = () => { if (!d) return; d = null; const r = k.getBoundingClientRect(); K.prevu = { x: r.left, y: r.top }; K.o.ecrire('kpPos', JSON.stringify({ l: r.left + 'px', t: r.top + 'px' })); };
    h.addEventListener('pointerup', fin); h.addEventListener('pointercancel', fin);
  }
  function taper(v) {
    const i = K.inp; if (!i || !i.isConnected) return fermer();
    if (v === 'OK') return fermer();
    if (v === 'Suivant') {
      const l = Array.prototype.filter.call(document.querySelectorAll(K.o.zone ? K.o.zone + ' input' : 'input'), n => estCase(n) && n.offsetParent);
      const n = l[(l.indexOf(i) + 1) % l.length]; if (n) ouvrir(n); return;
    }
    let s = i.selectionStart == null ? i.value.length : i.selectionStart; const f = i.selectionEnd == null ? s : i.selectionEnd;
    if (v === '⌫') { if (s === f && s > 0) s--; if (s === f) return; i.setRangeText('', s, f, 'end'); }
    else if (v === 'C') i.value = '';
    else if (v === '±') i.value = /^[-−]/.test(i.value) ? i.value.slice(1) : '-' + i.value;
    else i.setRangeText(v, s, f, 'end');
    i.dispatchEvent(new Event('input', { bubbles: true }));
    if (document.activeElement !== i) i.focus({ preventScroll: true });
  }
  // Ramené dans l'écran à chaque fois : une place retenue sur un grand écran le rendait invisible sur un petit.
  function poser(p) {
    const k = K.el, W = innerWidth, H = innerHeight;
    const x = Math.max(4, Math.min(W - k.offsetWidth - 4, p.x)), y = Math.max(4, Math.min(H - k.offsetHeight - 4, p.y));
    k.style.left = x + 'px'; k.style.top = y + 'px'; k.style.right = k.style.bottom = 'auto';
  }
  function placer() {
    const k = K.el; touches();
    k.classList.toggle('couche', basse());
    k.style.left = k.style.top = k.style.right = k.style.bottom = '';
    k.classList.remove('bas');
    const tropGrand = k.offsetWidth > innerWidth - 8 || k.offsetHeight > innerHeight * .8, bas = K.bas || tropGrand || basse();
    k.classList.toggle('bas', bas);
    const b = k.querySelector('[data-a="bas"]'); b.textContent = K.bas ? 'Détacher' : 'En bas'; b.hidden = tropGrand || basse();
    b.setAttribute('aria-label', K.bas ? 'Détacher le clavier' : 'Ancrer le clavier en bas');
    if (!bas && K.prevu) poser(K.prevu);
    // place à réserver sous la page : même flottant, sur un écran étroit, il recouvre presque toute la largeur
    const h = !ouvert() ? 0 : bas ? k.offsetHeight : innerWidth < 600 ? Math.max(0, Math.round(innerHeight - k.getBoundingClientRect().top)) : 0;
    document.documentElement.style.setProperty('--socle-clavier', h + 'px');
    if (K.o.surHauteur) K.o.surHauteur(h);
  }
  function montrer() {   // la case doit rester visible au-dessus du clavier
    const i = K.inp; if (!i) return;
    const r = i.getBoundingClientRect(), c = K.el.getBoundingClientRect();
    if (r.bottom > c.top - 8 && r.top < c.bottom && r.right > c.left && r.left < c.right) {
      const doux = !matchMedia('(prefers-reduced-motion: reduce)').matches;
      scrollBy({ top: r.bottom - c.top + 24, behavior: doux ? 'smooth' : 'auto' });
    }
  }
  function lacher(i) {
    if (i.dataset.socleIm != null) { if (i.dataset.socleIm) i.setAttribute('inputmode', i.dataset.socleIm); else i.removeAttribute('inputmode'); delete i.dataset.socleIm; }
    i.classList.remove('sc-cible');
  }
  function ouvrir(i) {
    construire();
    if (K.inp && K.inp !== i) lacher(K.inp);
    K.inp = i; if (i.dataset.socleIm == null) i.dataset.socleIm = i.getAttribute('inputmode') || '';
    i.setAttribute('inputmode', 'none'); i.blur(); i.focus({ preventScroll: true });   // le clavier d'Android ne s'ouvre pas
    try { i.setSelectionRange(i.value.length, i.value.length); } catch (_) { /* champ sans curseur */ }
    i.classList.add('sc-cible');
    K.el.querySelector('.sc-nom').textContent = nomDe(i);
    K.el.hidden = false; placer(); montrer();
  }
  function fermer() {
    if (!ouvert()) return false;
    const i = K.inp; K.inp = null; K.el.hidden = true;
    if (i) { lacher(i); i.blur(); }
    placer(); return true;
  }
  function ancrer(oui) { K.bas = !!oui; K.o.ecrire('kpDock', K.bas ? '1' : '0'); if (K.el) placer(); }
  function bascule(i) { if (K.o.avantBascule) K.o.avantBascule(); if (ouvert() && K.inp === i) fermer(); else ouvrir(i); }

  Socle.clavier = {
    /* o : { zone, exclure, lire(cle), ecrire(cle, valeur), vibrer(genre), avantBascule(), surHauteur(px) } — tout est facultatif. */
    init(o) {
      if (K.o) return; o = o || {};
      const mem = {};
      K.o = { zone: o.zone || '', exclure: o.exclure || '', lire: o.lire || (c => mem[c]), ecrire: o.ecrire || ((c, v) => { mem[c] = v; }), vibrer: o.vibrer, avantBascule: o.avantBascule, surHauteur: o.surHauteur };
      const d = K.o.lire('kpDock'); K.bas = d == null || d === '' ? innerWidth <= 600 : d === '1';
      try { const p = JSON.parse(K.o.lire('kpPos') || 'null'); if (p && isFinite(parseFloat(p.l)) && isFinite(parseFloat(p.t))) K.prevu = { x: parseFloat(p.l), y: parseFloat(p.t) }; } catch (_) { /* place illisible : celle par défaut */ }
      let der = { t: 0, n: null, fait: 0 };
      document.addEventListener('pointerup', e => {
        const n = e.target; if (!estCase(n)) { der = { t: 0, n: null, fait: der.fait }; return; }
        const t = Date.now();
        if (der.n === n && t - der.t < 380) { e.preventDefault(); bascule(n); der = { t: 0, n: null, fait: t }; } else der = { t, n, fait: der.fait };
      });
      document.addEventListener('dblclick', e => { if (estCase(e.target) && Date.now() - der.fait > 500) bascule(e.target); });
      document.addEventListener('focusin', e => { if (ouvert() && e.target !== K.inp && estCase(e.target)) ouvrir(e.target); });
      const re = () => { if (ouvert()) placer(); };
      addEventListener('resize', re); addEventListener('orientationchange', re);
    },
    ouvrir: i => { if (K.o && estCase(i)) ouvrir(i); },
    fermer: fermer, ouvert: ouvert, ancre: () => K.bas, ancrer: ancrer
  };
  racine.Socle = Socle;
})(window);
