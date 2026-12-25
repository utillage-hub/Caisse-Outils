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
