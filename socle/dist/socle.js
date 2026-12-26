/* Socle d'interface 0.5.1. Fichier fabriqué : modifier src/ puis lancer outils/construire.py. */
(function (racine) {
  'use strict';
  /* Base : petits outils du socle. Rien ici ne dépend d'une application. Chrome 78 (Android 7). */
  const Socle = { VERSION: '0.5.1' };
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
  /* Appui long pour déplacer : onglets, tuiles, éléments de liste. On appuie, ça vibre, on glisse, on lâche ;
     l'ordre est enregistré. Le tactile est géré à part du pointeur : sur les anciens Android, le tactile passé
     par « pointer » est annulé par le défilement avant que l'appui long n'aboutisse.
     Socle.deplacable(conteneur, { attribut, cle, sens: 'ligne' | 'grille', delai, vibrer, fin })
       attribut : attribut qui identifie chaque élément déplaçable (sa valeur est enregistrée)
       cle      : clé localStorage où ranger l'ordre (facultatif) ; fin(ordre) est appelé de toute façon
       sens     : 'ligne' (une rangée qui défile de côté) ou 'grille' (plusieurs lignes)
     Socle.ordre(cle, liste, idDe) : remet une liste dans l'ordre enregistré, les nouveaux à la fin. */
  styles.push(`.socle-glisse{opacity:.85;transform:scale(1.06);box-shadow:0 8px 22px rgba(0,0,0,.25);position:relative;z-index:5}`);
  function lireOrdre(cle) { try { return (localStorage.getItem(cle) || '').split(',').filter(Boolean); } catch (e) { return []; } }
  Socle.ordre = function (cle, liste, idDe) {
    const m = lireOrdre(cle), id = idDe || (x => Array.isArray(x) ? x[0] : x);
    return liste.slice().sort((a, b) => { const ia = m.indexOf(String(id(a))), ib = m.indexOf(String(id(b))); return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib); });
  };
  Socle.deplacable = function (zone, o) {
    o = o || {}; if (!zone) return { detruire: function () {} };
    poserStyles();
    const attr = o.attribut || 'data-id', ligne = o.sens === 'ligne', delai = o.delai || 450;
    const classe = o.classe || 'dragging', classeZone = o.classeZone || 'reorder';
    let lp = null, drag = null, skip = false, idDoigt = null, styleAvant = null;
    const elements = () => [].slice.call(zone.querySelectorAll('[' + attr + ']'));
    const vibrer = () => { try { if (o.vibrer) o.vibrer(); else if (Socle.vibrer) Socle.vibrer('long'); } catch (e) {} };
    function annule() { if (lp) { clearTimeout(lp.t); lp = null; } }
    function debut(b, x, y, pid) {
      annule();
      lp = { b: b, x: x, y: y, t: setTimeout(function () {
        lp = null; drag = { b: b }; b.classList.add(classe, 'socle-glisse'); zone.classList.add(classeZone);
        if (ligne) { styleAvant = [zone.style.touchAction, zone.style.overflowX]; zone.style.touchAction = 'none'; zone.style.overflowX = 'hidden'; }
        // capturer seulement une fois le déplacement commencé : dès l'appui, un bouton placé dans l'élément perdrait son clic
        if (pid !== undefined) { try { b.setPointerCapture(pid); } catch (e) {} }
        vibrer();
      }, delai) };
    }
    function bouge(x, y) {
      if (lp && Math.hypot(x - lp.x, y - lp.y) > (ligne ? 10 : 12)) annule();
      if (!drag) return true;
      const autres = elements().filter(e => e !== drag.b && e.getClientRects().length); let cible = null;
      for (let i = 0; i < autres.length; i++) {
        const r = autres[i].getBoundingClientRect();
        if (ligne ? x < r.left + r.width / 2 : (y < r.top || (y <= r.bottom && x < r.left + r.width / 2))) { cible = autres[i]; break; }
      }
      if (cible) { if (drag.b.nextElementSibling !== cible) cible.parentNode.insertBefore(drag.b, cible); }
      else { const der = autres[autres.length - 1]; if (der && der.nextElementSibling !== drag.b) der.parentNode.insertBefore(drag.b, der.nextElementSibling); }
      if (ligne) { const R = zone.getBoundingClientRect(); if (x < R.left + 36) zone.scrollLeft -= 10; else if (x > R.right - 36) zone.scrollLeft += 10; }
      else if (o.defiler !== false) { if (y < 60) scrollBy(0, -12); else if (y > innerHeight - 60) scrollBy(0, 12); }
      return false;
    }
    function fin() {
      annule();
      if (styleAvant) { zone.style.touchAction = styleAvant[0]; zone.style.overflowX = styleAvant[1]; styleAvant = null; }
      if (!drag) return;
      drag.b.classList.remove(classe, 'socle-glisse'); zone.classList.remove(classeZone);
      skip = true; setTimeout(function () { skip = false; }, 400);
      const ordre = elements().map(e => e.getAttribute(attr));
      if (o.cle) { try { localStorage.setItem(o.cle, ordre.join(',')); } catch (e) {} }
      drag = null; if (o.fin) o.fin(ordre);
    }
    const ici = e => { const b = e.target && e.target.closest ? e.target.closest('[' + attr + ']') : null; return b && zone.contains(b) ? b : null; };
    const L = [];
    const ecoute = (t, f, opt) => { zone.addEventListener(t, f, opt); L.push([t, f, opt]); };
    ecoute('pointerdown', function (e) { if (e.pointerType === 'touch' || e.button > 0) return; const b = ici(e); if (!b) return; debut(b, e.clientX, e.clientY, e.pointerId); });
    ecoute('pointermove', function (e) { if (e.pointerType === 'touch') return; if (!bouge(e.clientX, e.clientY)) e.preventDefault(); });
    ecoute('pointerup', function (e) { if (e.pointerType !== 'touch') fin(); });
    ecoute('pointercancel', function (e) { if (e.pointerType !== 'touch') fin(); });
    ecoute('touchstart', function (e) {
      if (e.touches.length > 1) { fin(); return; }
      const t = e.changedTouches[0], b = t.target && t.target.closest ? t.target.closest('[' + attr + ']') : null;
      if (!b || !zone.contains(b)) return; idDoigt = t.identifier; debut(b, t.clientX, t.clientY);
    }, { passive: true });
    ecoute('touchmove', function (e) {
      const t = [].slice.call(e.changedTouches).filter(x => x.identifier === idDoigt)[0];
      if (t && !bouge(t.clientX, t.clientY)) e.preventDefault();
    }, { passive: false });
    const finTactile = function (e) { if ([].slice.call(e.changedTouches).some(x => x.identifier === idDoigt)) { idDoigt = null; fin(); } };
    ecoute('touchend', finTactile); ecoute('touchcancel', finTactile);
    ecoute('click', function (e) { if (skip) { e.stopPropagation(); e.preventDefault(); skip = false; } }, true);
    ecoute('contextmenu', function (e) { if (ici(e)) e.preventDefault(); });
    return { detruire: function () { annule(); L.forEach(a => zone.removeEventListener(a[0], a[1], a[2])); } };
  };
  /* Ressort commun, repris de la « Note de design interactive » (25/12/2026) : une impulsion, un petit
     dépassement, le calme. Si les animations sont réduites sur l'appareil, l'état change sans bouger.
     const r = Socle.ressort(raideur, amortissement, (x, v) => { … }, depart);
     r.aller(cible, impulsion, raideur2, amortissement2) ; r.poser(x) */
  const calme = window.matchMedia ? matchMedia('(prefers-reduced-motion:reduce)') : { matches: false };
  Socle.calme = () => calme.matches;
  Socle.ressort = function (k, c, dessine, x) {
    x = x || 0; let v = 0, but = x, avant = 0, raf = 0;
    const pas = t => {
      const dt = Math.max(0, Math.min((t - avant) / 1000, .032)) / 4; avant = t;
      for (let i = 0; i < 4; i++) { v += (k * (but - x) - c * v) * dt; x += v * dt; }
      const fini = Math.abs(v) < .05 && Math.abs(but - x) < .05;
      if (fini) { x = but; v = 0; }
      raf = fini ? 0 : requestAnimationFrame(pas); dessine(x, v);
    };
    dessine(x, 0);
    return {
      aller(cible, elan, k2, c2) {
        but = cible; if (k2) k = k2; if (c2) c = c2;
        if (calme.matches) { x = but; v = 0; dessine(x, 0); return; }
        v += elan || 0; if (!raf) { avant = performance.now(); raf = requestAnimationFrame(pas); }
      },
      poser(cible) { x = but = cible; v = 0; dessine(x, 0); }
    };
  };
  /* Retour tactile. La WebView d'Android n'implémente pas navigator.vibrate (seul Chrome le fait) : dans un APK,
     l'appli donne un pont qui a une méthode vibrer('ms,pause,ms…').
     Socle.vibrer('court' | 'ok' | 'long') ; Socle.vibrer.regler({ ms, pont }) ; Socle.vibrer.dispo() ; Socle.vibrer.tester() */
  const VIB = { ms: 7, pont: null };
  const pontVib = () => { const P = typeof VIB.pont === 'function' ? VIB.pont() : VIB.pont; return P && typeof P.vibrer === 'function' ? P : null; };
  const lancer = motif => {
    const P = pontVib();
    if (P) { try { P.vibrer(motif.join(',')); return true; } catch (e) {} }
    if (navigator.vibrate) { try { navigator.vibrate(motif.length === 1 ? motif[0] : motif); return true; } catch (e) {} }
    return false;
  };
  Socle.vibrer = function (genre) {
    const m = VIB.ms; if (!m) return false;
    return lancer(genre === 'long' ? [m * 2, 40, m * 2, 40, m * 2] : genre === 'ok' ? [m, 30, m] : [m]);
  };
  Socle.vibrer.regler = function (o) { if (o && 'ms' in o) VIB.ms = Math.max(0, Math.min(150, +o.ms || 0)); if (o && 'pont' in o) VIB.pont = o.pont; return Object.assign({}, VIB); };
  Socle.vibrer.dispo = function () { const P = pontVib(); if (P) { try { return typeof P.peutVibrer === 'function' ? !!P.peutVibrer() : true; } catch (e) { return true; } } return !!navigator.vibrate; };
  Socle.vibrer.tester = function () { return lancer([160]); };
  Socle.vibrer.NIVEAUX = [[0, 'Désactivé'], [4, 'Très léger'], [7, 'Léger'], [12, 'Moyen'], [20, 'Fort'], [35, 'Très fort'], [60, 'Maximum']];
  /* Thème : clair, sombre ou comme le téléphone, et couleur principale. La palette tirée de la couleur garde
     des textes lisibles même avec une couleur très claire ou très sombre.
     Socle.theme.mode('auto' | 'light' | 'dark') ; Socle.theme.sombre(mode) ;
     Socle.theme.palette(couleur, sombre, carte) → variables CSS ; Socle.theme.appliquer({ mode, couleur, carte })
     Socle.couleur : rgb(hex), hex([r,g,b]), melange(a, b, t), luminance(hex), texteSur(hex) */
  const C = {};
  C.rgb = h => { h = String(h || '').replace('#', '').trim(); if (h.length === 3) h = h.split('').map(x => x + x).join(''); const n = parseInt(h, 16); return isNaN(n) || h.length !== 6 ? null : [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  C.hex = a => '#' + a.map(v => { const s = Math.round(Math.max(0, Math.min(255, v))).toString(16); return s.length < 2 ? '0' + s : s; }).join('');
  C.melange = (a, b, t) => { const x = C.rgb(a), y = C.rgb(b); return C.hex(x.map((v, i) => v + (y[i] - v) * t)); };
  C.luminance = h => { const c = C.rgb(h).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
  C.texteSur = h => C.luminance(h) > .42 ? '#141414' : '#ffffff';
  Socle.couleur = C;
  const T = {};
  T.sombre = mode => mode === 'dark' || (mode !== 'light' && !!(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches));
  T.mode = mode => { const R = document.documentElement; if (!mode || mode === 'auto') R.removeAttribute('data-theme'); else R.setAttribute('data-theme', mode); };
  T.palette = function (a, sombre, carte) {
    a = C.rgb(a) ? (String(a)[0] === '#' ? a : '#' + a) : '#d9423a'; carte = carte || (sombre ? '#221e1d' : '#ffffff');
    const surA = C.texteSur(a);
    const v = { '--red': sombre ? C.melange(a, '#000000', .08) : a, '--on-red': surA, '--on-red-dim': surA === '#ffffff' ? 'rgba(255,255,255,.74)' : 'rgba(0,0,0,.62)',
      '--calc': sombre ? C.melange(a, carte, .8) : C.melange(a, '#ffffff', .9), '--calc-fg': sombre ? C.melange(a, '#ffffff', .45) : C.melange(a, '#000000', .22),
      '--tri': sombre ? C.melange(a, carte, .78) : C.melange(a, '#ffffff', .86), '--hl': sombre ? C.melange(a, '#000000', .25) : C.melange(a, '#ffffff', .55), '--box': a };
    if (!sombre && C.luminance(a) > .45) v['--calc-fg'] = C.melange(a, '#000000', .55);
    if (sombre && C.luminance(a) < .03) { v['--red'] = C.melange(a, '#ffffff', .35); v['--calc-fg'] = C.melange(a, '#ffffff', .7); }
    v['--socle-accent'] = v['--red'];
    return v;
  };
  T.appliquer = function (o) {
    o = o || {}; T.mode(o.mode);
    const v = T.palette(o.couleur, T.sombre(o.mode), o.carte), R = document.documentElement;
    Object.keys(v).forEach(k => R.style.setProperty(k, v[k]));
    return v;
  };
  Socle.theme = T;
  racine.Socle = Socle;
})(window);
