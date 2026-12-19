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
