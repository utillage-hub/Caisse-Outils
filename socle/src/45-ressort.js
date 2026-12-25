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
