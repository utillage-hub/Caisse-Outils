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
      const autres = elements().filter(e => e !== drag.b); let cible = null;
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
