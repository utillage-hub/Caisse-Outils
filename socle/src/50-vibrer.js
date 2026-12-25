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
  Socle.vibrer.regler = function (o) { if (o && 'ms' in o) VIB.ms = Math.max(0, Math.min(60, +o.ms || 0)); if (o && 'pont' in o) VIB.pont = o.pont; return Object.assign({}, VIB); };
  Socle.vibrer.dispo = function () { const P = pontVib(); if (P) { try { return typeof P.peutVibrer === 'function' ? !!P.peutVibrer() : true; } catch (e) { return true; } } return !!navigator.vibrate; };
  Socle.vibrer.tester = function () { return lancer([160]); };
  Socle.vibrer.NIVEAUX = [[0, 'Désactivé'], [4, 'Très léger'], [7, 'Léger'], [12, 'Moyen'], [20, 'Fort'], [35, 'Très fort']];
